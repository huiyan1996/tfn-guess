const express = require("express");
const multer = require("multer");
const fs = require("fs");
const path = require("path");
const { execFile } = require("child_process");
const { promisify } = require("util");

const app = express();
const PORT = Number(process.env.PORT || 3030);
const HOST = "127.0.0.1"; // Local-only by design: the admin API is not exposed to your network.
const ROOT = __dirname;
const PUBLIC = path.join(ROOT, "public");
const IMAGE_DIR = path.join(PUBLIC, "images");
const DATA_DIR = path.join(ROOT, "data");
const DATA_FILE = path.join(DATA_DIR, "questions.json");
const execFileAsync = promisify(execFile);

for (const dir of [IMAGE_DIR, DATA_DIR]) fs.mkdirSync(dir, { recursive: true });
if (!fs.existsSync(DATA_FILE)) fs.writeFileSync(DATA_FILE, JSON.stringify({ questions: [] }, null, 2));
const STATIC_DATA_DIR = path.join(PUBLIC, "data");
fs.mkdirSync(STATIC_DATA_DIR, { recursive: true });
if (!fs.existsSync(path.join(STATIC_DATA_DIR, "questions.json"))) {
  fs.copyFileSync(DATA_FILE, path.join(STATIC_DATA_DIR, "questions.json"));
}

app.use(express.static(PUBLIC));
app.use(express.json({ limit: "1mb" }));

const allowedMime = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, IMAGE_DIR),
  filename: (_req, file, cb) => {
    const extByMime = { "image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp", "image/gif": ".gif" };
    const ext = extByMime[file.mimetype];
    const base = path.basename(file.originalname, path.extname(file.originalname))
      .normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
      .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "photo";
    cb(null, `${base}-${Date.now()}-${Math.random().toString(36).slice(2,7)}${ext}`);
  }
});
const upload = multer({
  storage,
  limits: { files: 40, fileSize: 12 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => allowedMime.has(file.mimetype) ? cb(null, true) : cb(new Error("Only JPG, PNG, WEBP and GIF images are supported."))
});

function readBank() {
  try {
    const parsed = JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
    if (!parsed || !Array.isArray(parsed.questions)) throw new Error("Invalid question bank format.");
    return parsed;
  } catch (err) {
    throw new Error(`Could not read data/questions.json: ${err.message}`);
  }
}
function writeBank(bank) {
  const tmp = DATA_FILE + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(bank, null, 2) + "\n", "utf8");
  fs.renameSync(tmp, DATA_FILE);
  fs.mkdirSync(STATIC_DATA_DIR, { recursive: true });
  fs.copyFileSync(DATA_FILE, path.join(STATIC_DATA_DIR, "questions.json"));
}
function safeText(v, max=160) { return String(v || "").trim().slice(0, max); }
function git(args) {
  return execFileAsync("git", args, { cwd: ROOT, timeout: 120000, windowsHide: true, maxBuffer: 2 * 1024 * 1024 });
}

app.get("/api/questions", (_req, res) => {
  try { res.json(readBank()); }
  catch (e) { res.status(500).json({ error: e.message }); }
});

app.post("/api/questions", upload.array("photos", 40), (req, res) => {
  const files = req.files || [];
  const created = [];
  try {
    const entries = JSON.parse(req.body.entries || "[]");
    if (!Array.isArray(entries) || entries.length !== files.length) {
      throw new Error("Each selected photo needs one matching name entry.");
    }
    const bank = readBank();
    files.forEach((file, i) => {
      const entry = entries[i] || {};
      const name = safeText(entry.name, 100);
      if (!name) throw new Error(`Please enter a name for photo ${i + 1}.`);
      const aliases = safeText(entry.aliases, 300);
      const hint = safeText(entry.hint, 240);
      const id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2,8)}`;
      const relativeImage = `./images/${file.filename}`;
      const question = { id, name, aliases, hint, image: relativeImage, points: 10 };
      bank.questions.push(question);
      created.push(question);
    });
    writeBank(bank);
    res.status(201).json({ added: created.length, questions: created, total: bank.questions.length });
  } catch (e) {
    // Remove newly uploaded files if the matching metadata was invalid.
    files.forEach(f => { try { fs.unlinkSync(f.path); } catch {} });
    res.status(400).json({ error: e.message });
  }
});

app.delete("/api/questions/:id", (req, res) => {
  try {
    const bank = readBank();
    const index = bank.questions.findIndex(q => q.id === req.params.id);
    if (index < 0) return res.status(404).json({ error: "Question not found." });
    const [removed] = bank.questions.splice(index, 1);
    const imagePath = path.resolve(PUBLIC, "." + removed.image);
    if (imagePath.startsWith(IMAGE_DIR + path.sep) && fs.existsSync(imagePath)) fs.unlinkSync(imagePath);
    writeBank(bank);
    res.json({ ok: true, total: bank.questions.length });
  } catch (e) { res.status(500).json({ error: e.message }); }
});


app.put("/api/questions/:id", upload.single("photo"), (req, res) => {
  try {
    const bank = readBank();
    const q = bank.questions.find(item => item.id === req.params.id);
    if (!q) {
      if (req.file) { try { fs.unlinkSync(req.file.path); } catch {} }
      return res.status(404).json({ error: "Question not found." });
    }
    const name = safeText(req.body.name, 100);
    if (!name) {
      if (req.file) { try { fs.unlinkSync(req.file.path); } catch {} }
      return res.status(400).json({ error: "Person name is required." });
    }
    q.name = name;
    q.aliases = safeText(req.body.aliases, 300);
    q.hint = safeText(req.body.hint, 240);
    if (req.file) {
      const oldImage = q.image;
      q.image = `./images/${req.file.filename}`;
      const oldPath = path.resolve(PUBLIC, oldImage || "");
      if (oldPath.startsWith(IMAGE_DIR + path.sep) && fs.existsSync(oldPath)) {
        try { fs.unlinkSync(oldPath); } catch {}
      }
    }
    writeBank(bank);
    res.json({ ok: true, question: q });
  } catch (e) {
    if (req.file) { try { fs.unlinkSync(req.file.path); } catch {} }
    res.status(400).json({ error: e.message });
  }
});

app.post("/api/questions/delete-many", async (req, res) => {
  try {
    const ids = Array.isArray(req.body.ids) ? req.body.ids.map(String) : [];
    if (!ids.length) return res.status(400).json({ error: "Select at least one question." });
    const bank = readBank();
    const removed = bank.questions.filter(q => ids.includes(q.id));
    bank.questions = bank.questions.filter(q => !ids.includes(q.id));
    for (const q of removed) {
      const imagePath = path.resolve(PUBLIC, q.image || "");
      if (imagePath.startsWith(IMAGE_DIR + path.sep) && fs.existsSync(imagePath)) {
        try { fs.unlinkSync(imagePath); } catch {}
      }
    }
    writeBank(bank);
    res.json({ ok: true, deleted: removed.length, total: bank.questions.length });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get("/api/changes", async (_req, res) => {
  try {
    const result = await git(["status", "--short"]);
    const lines = result.stdout.split(/\\r?\\n/).filter(Boolean);
    res.json({ ready: true, count: lines.length, files: lines });
  } catch (e) {
    res.json({ ready: false, count: 0, files: [], error: "Git repository is not initialized yet." });
  }
});

app.post("/api/push", async (req, res) => {
  try {
    const message = safeText(req.body && req.body.message, 120) || "Update quiz question bank";
    const status = await git(["status", "--porcelain"]);
    if (!status.stdout.trim()) return res.json({ ok: true, message: "No changes to push. Your GitHub repository is already up to date." });
    await git(["add", "data/questions.json", "public/images", "public/data/questions.json"]);
    try { await git(["commit", "-m", message]); }
    catch (e) {
      // Git returns non-zero if there is nothing staged to commit.
      const staged = await git(["diff", "--cached", "--quiet"]).catch(() => ({ code: 1 }));
      if (staged.code === 0) return res.json({ ok: true, message: "No staged changes to commit." });
      throw e;
    }
    const pushed = await git(["push", "-u", "origin", "HEAD"]);
    res.json({ ok: true, message: "Committed and pushed successfully.", details: pushed.stdout.trim() });
  } catch (e) {
    const detail = (e.stderr || e.message || "").trim();
    res.status(500).json({
      error: "GitHub push failed.",
      detail: detail || "Check that this folder is a Git repository, origin is configured, and GitHub authentication is set up."
    });
  }
});

app.get("/api/status", async (_req, res) => {
  try {
    const [branch, remote, status] = await Promise.all([
      git(["branch", "--show-current"]),
      git(["remote", "get-url", "origin"]),
      git(["status", "--porcelain"])
    ]);
    res.json({ gitReady: true, branch: branch.stdout.trim(), remote: remote.stdout.trim(), dirty: !!status.stdout.trim() });
  } catch {
    res.json({ gitReady: false, branch: "", remote: "", dirty: false });
  }
});

app.use((err, _req, res, _next) => {
  res.status(400).json({ error: err.message || "Request failed." });
});

app.listen(PORT, HOST, () => {
  console.log(`Photo Guess Quiz Admin running at http://${HOST}:${PORT}`);
  console.log("Local-only admin server. Keep this terminal open while using the admin page.");
});
