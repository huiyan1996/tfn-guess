const { execFile } = require("child_process");
const { promisify } = require("util");
const path = require("path");
const fs = require("fs");
const run = promisify(execFile);
const root = path.resolve(__dirname, "..");
const repoName = process.argv[2] || path.basename(root);
const visibility = process.argv[3] || "--private";

(async () => {
  if (!["--private", "--public"].includes(visibility)) {
    console.error("Usage: npm run github:create -- <repository-name> [--private|--public]");
    process.exit(1);
  }
  try {
    await run("gh", ["auth", "status"], { cwd: root, windowsHide: true });
  } catch {
    console.error("GitHub CLI is not authenticated. Run: gh auth login");
    process.exit(1);
  }
  if (!fs.existsSync(path.join(root, ".git"))) {
    await run("git", ["init", "-b", "main"], { cwd: root, windowsHide: true });
  }
  try {
    await run("git", ["add", "."], { cwd: root, windowsHide: true });
    await run("git", ["commit", "-m", "Initial Photo Guess Quiz project"], { cwd: root, windowsHide: true });
  } catch (e) {
    if (!(e.stderr || "").includes("nothing to commit")) throw e;
  }
  console.log(`Creating ${visibility === "--public" ? "public" : "private"} GitHub repository: ${repoName}`);
  const result = await run("gh", ["repo", "create", repoName, visibility, "--source", ".", "--remote", "origin", "--push"], {
    cwd: root, windowsHide: true, timeout: 120000
  });
  console.log(result.stdout || "Repository created and initial push completed.");
})().catch(e => {
  console.error(e.stderr || e.message);
  process.exit(1);
});
