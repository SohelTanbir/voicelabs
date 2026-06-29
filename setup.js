const { execSync, spawnSync } = require("child_process");
const os = require("os");
const path = require("path");

const platform = os.platform();

console.log(`Platform: ${platform}`);

if (platform === "win32") {
  // Windows — run PowerShell script
  const ps1 = path.join(__dirname, "engine", "download.ps1");
  const result = spawnSync(
    "powershell",
    ["-ExecutionPolicy", "Bypass", "-File", ps1],
    { stdio: "inherit" }
  );
  if (result.status !== 0) process.exit(result.status ?? 1);
} else {
  // macOS / Linux — run bash script
  const sh = path.join(__dirname, "engine", "download.sh");
  execSync(`bash "${sh}"`, { stdio: "inherit" });
}

// Install frontend deps
console.log("\nInstalling frontend dependencies...");
execSync("npm install", {
  cwd: path.join(__dirname, "frontend"),
  stdio: "inherit",
});

console.log("\nAll done! Run: npm run dev");
