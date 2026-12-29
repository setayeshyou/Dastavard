const { DatabaseSync } = require("node:sqlite");
const fs = require("node:fs");
const test = process.argv.includes("--test");
fs.mkdirSync(".local", { recursive: true });
if (!fs.existsSync(".env"))
  fs.writeFileSync(
    ".env",
    fs
      .readFileSync(".env.example", "utf8")
      .replace(
        "AUTH_SECRET=",
        "AUTH_SECRET=" + require("node:crypto").randomBytes(32).toString("hex"),
      ),
  );
const db = new DatabaseSync(
  "prisma/" + (test ? "demo-test" : "market") + ".db",
);
if (test) {
  const source = new DatabaseSync("prisma/market.db", { readOnly: true });
  for (const { name, sql } of source
    .prepare("SELECT name,sql FROM sqlite_master WHERE type=?")
    .all("table")) {
    if (["Market", "Challenge"].includes(name))
      db.exec(sql.replace("CREATE TABLE", "CREATE TABLE IF NOT EXISTS"));
  }
  source.close();
}
db.close();
