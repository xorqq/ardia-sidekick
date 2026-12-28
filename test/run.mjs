// node test/run.mjs            every test that needs nothing but Node (this is `npm test`)
// node test/run.mjs flow care  only those
// node test/run.mjs --live     with your own signed-in Claude Code and a real Chrome (set CHROME to its program). It uses a little of your plan.
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createServer } from "node:http";
import { homedir, tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const wanted = process.argv.slice(2);
const live = wanted.includes("--live");
const only = wanted.filter((word) => !word.startsWith("--"));
const FREE = ["care", "review", "flow", "names", "restart", "drive", "providers", "look", "branch", "md", "draw", "select", "size", "fixes", "private", "storage", "optimize", "skills", "folder", "weigh", "spare", "openai", "standin"];
const LIVE = {
  page: [""],
  act: ["suite", "feed", "hands", "allow", "deny", "trap", "secret", "see", "switch", "left", "go", "video"],
  chat: ["page", "highlight", "tabs", "stop", "lost", "web", "safe", "names", "usage", "column", "branch", "skills"],
};

const esbuild = [join(here, "../node_modules/.bin/esbuild"), join(homedir(), ".config/ardia/plugins/cli/libexec/esbuild")].find(existsSync);
if (!esbuild) throw new Error("Run `npm install` first.");
const room = mkdtempSync(join(tmpdir(), "sidekick-"));

function start(program, args, env = {}) {
  return new Promise((done) => {
    let out = "";
    const child = spawn(program, args, { env: { ...process.env, ...env }, stdio: ["ignore", "pipe", "pipe"] });
    const late = setTimeout(() => child.kill("SIGKILL"), 95_000);
    for (const stream of [child.stdout, child.stderr]) stream.on("data", (data) => (out += data));
    child.on("close", (code) => (clearTimeout(late), done({ code, out })));
  });
}

async function build(name, folder = here) {
  const hosts = ["process", "tabs", "storage", "fs", "clipboard", "shortcuts", "chrome", "cdp", "theme"].map((part) => `--alias:ardia/${part}=${join(here, "host.ts")}`);
  hosts.push(`--alias:ardia/net=${join(here, "net.ts")}`, `--alias:ardia/secrets=${join(here, "secrets.ts")}`);
  const file = join(room, `${name}.mjs`);
  const { code, out } = await start(esbuild, [
    join(folder, `${name}.test.ts`), "--bundle", "--platform=node", "--format=esm", "--jsx=automatic", "--jsx-import-source=ardia/ui", "--log-level=error", `--outfile=${file}`,
    ...hosts, `--alias:ardia/browser=${join(here, "browser.ts")}`, `--alias:ardia/widgets=${join(here, "wshim.ts")}`, `--alias:ardia/ui/jsx-runtime=${join(here, "uishim.ts")}`,
  ]);
  if (code) throw new Error(`${name} couldn't be built:\n${out}`);
  return file;
}

let bad = 0;
async function test(name, file, group, env, flags = []) {
  const title = group ? `${name} ${group}` : name;
  const cwd = join(room, title.replace(" ", "-"));
  mkdirSync(cwd, { recursive: true });
  const { code, out } = await start(process.execPath, [...flags, file, ...(group ? [group] : [])], { CHAT_CWD: cwd, TT: room, SCHEMAS: join(here, "schemas"), RT: join(here, "ardia-ui-runtime.js"), ...env });
  const lines = out.split("\n");
  const failed = lines.filter((line) => line.startsWith("FAIL"));
  if (code || failed.length) bad++;
  console.log(`${code || failed.length ? "✗" : "✓"} ${title}: ${lines.filter((line) => line.startsWith("pass")).length || "all"} passed${failed.length ? `, ${failed.length} failed` : ""}`);
  if (code || failed.length) console.log((failed.length ? failed.join("\n") : out.slice(-1500)).slice(0, 3000));
}

if (live) {
  const chrome = process.env.CHROME;
  if (!chrome || !existsSync(chrome)) throw new Error("Set CHROME to a Chrome or chrome-headless-shell program.");
  const pages = createServer((ask, answer) => {
    const file = join(here, "live/pages", new URL(ask.url, "http://localhost").pathname.replace(/[^a-z0-9.]/gi, ""));
    answer.writeHead(existsSync(file) && file.endsWith(".html") ? 200 : 404, { "content-type": "text/html" });
    answer.end(file.endsWith(".html") && existsSync(file) ? readFileSync(file) : "");
  }).listen(8791, "127.0.0.1");
  const jobs = Object.entries(LIVE).filter(([name]) => !only.length || only.includes(name));
  const part = only.filter((word) => !(word in LIVE)); // like `--live chat branch`
  // One kind after the other: all at once they get in each other's way and time out.
  for (const [name, groups] of jobs) {
    const file = await build(name, join(here, "live"));
    await Promise.all(groups.filter((group) => !part.length || part.includes(group)).map((group) => test(name, file, group, { HS: chrome })));
  }
  pages.close();
} else {
  // Ardia runs plugins without a compiler, so these do too. Only the one with a real server can't.
  await Promise.all(FREE.filter((name) => !only.length || only.includes(name)).map(async (name) => test(name, await build(name), "", {}, name === "standin" ? [] : ["--jitless"])));
}
rmSync(room, { recursive: true, force: true });
console.log(bad ? `${bad} of them didn't pass` : "All passed");
process.exit(bad ? 1 : 0);
