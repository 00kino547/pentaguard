const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === ".git" || entry.name === "logs" || entry.name === "data") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (entry.name.endsWith(".js")) out.push(full);
  }
  return out;
}

for (const file of walk(process.cwd())) {
  execFileSync(process.execPath, ["--check", file], { stdio: "inherit" });
}

console.log(`OK: ${walk(process.cwd()).length} archivos JS`);
