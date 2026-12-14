const fs = require("fs");
const path = require("path");
const root = path.resolve(__dirname, "..");
const src = path.join(root, "data", "questions.json");
const destDir = path.join(root, "public", "data");
fs.mkdirSync(destDir, { recursive: true });
fs.copyFileSync(src, path.join(destDir, "questions.json"));
console.log("Copied data/questions.json to public/data/questions.json");
