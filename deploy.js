// Deploy the same code to one store or all of them, each with its own owner in the security rules.
//   node deploy.js <project id | all> [--dry]
const fs = require("fs");
const { execSync } = require("child_process");
process.chdir(__dirname);

const STORES = new Function(fs.readFileSync("config.js", "utf8") + "\nreturn STORES;")();
const target = process.argv[2];
const dry = process.argv.includes("--dry");
const ids = target === "all" ? Object.keys(STORES) : [target];
if (!ids.every((id) => STORES[id])) {
  console.error("Usage: node deploy.js <project id | all> [--dry]\nStores: " + Object.keys(STORES).join(", "));
  process.exit(1);
}

const template = fs.readFileSync("firestore.rules", "utf8");
const ownerLine = /request\.auth\.token\.email == '[^']*'/;
const base = JSON.parse(fs.readFileSync("firebase.json", "utf8"));

for (const id of ids) {
  const email = String(STORES[id].ownerEmail || "").toLowerCase();
  if (!/^[^'\s\\]+@[^'\s\\]+$/.test(email)) throw new Error(id + ": missing or invalid ownerEmail in config.js");
  if (STORES[id].firebase.projectId !== id) throw new Error(id + ": firebase.projectId does not match");
  if (!ownerLine.test(template)) throw new Error("Owner line not found in firestore.rules");

  // Temporary files (dot files are never uploaded to hosting).
  fs.writeFileSync(".deploy.rules", template.replace(ownerLine, () => `request.auth.token.email == '${email}'`));
  fs.writeFileSync(".deploy.firebase.json", JSON.stringify({ ...base, firestore: { ...base.firestore, rules: ".deploy.rules" } }, null, 2));
  const cmd = `firebase deploy --config .deploy.firebase.json --project ${id} --only firestore:rules,hosting`;
  console.log(`\n== ${id} (owner: ${email})\n${cmd}`);
  if (!dry) execSync(cmd, { stdio: "inherit" });
}
if (!dry) { fs.unlinkSync(".deploy.rules"); fs.unlinkSync(".deploy.firebase.json"); }
