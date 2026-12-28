// The stand-in server that is there to try Custom API by hand (test/server.mjs), asked over a real connection.
// It has a test of its own because Node 22 can't even load its web server without its compiler, which the other tests turn off.
import { serve } from "./server.mjs";
const G = globalThis as any;
let bad = 0;
const ok = (n: string, v: boolean, x: unknown = "") => {
  if (!v) bad++;
  console.log(v ? "pass" : "FAIL", n, v ? "" : JSON.stringify(x)?.slice(0, 900));
};
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

G.__fetch = async (url: string, init: any) => {
  const got = await fetch(url, { method: init.method, headers: init.headers, body: init.body });
  const chunks: string[] = [];
  const text = new TextDecoder();
  for await (const part of got.body as any) chunks.push(text.decode(part, { stream: true }));
  return { status: got.status, headers: Object.fromEntries(got.headers), ...(init.stream ? { chunks } : { body: chunks.join("") }) };
};
const { listModels } = await import("../src/endpoint.ts");
const { openaiLink } = await import("../src/openai.ts");
const server = await serve(0, "right");
const baseUrl = `http://127.0.0.1:${server.port}/v1`;
ok("it wants its key", (await listModels(baseUrl, "wrong")).refused && (await listModels(baseUrl, "right")).models.length > 5);

async function visit(model: string, picture: string | null = null) {
  const got: any[] = [];
  const link = openaiLink({ session: "", model, effort: "", folder: "/tmp", private: false }, { baseUrl, apiKey: "right" });
  link.start((all) => {
    got.push(...all);
    for (const event of all) if (event.kind === "call") setTimeout(() => link.result(event.call, { content: [{ type: "text", text: "Ferry times" }] }), 1);
  });
  link.send("hello", picture);
  const t = Date.now();
  while (!got.some((event) => event.kind === "done" || event.kind === "error") && Date.now() - t < 4000) await wait(5);
  link.stop();
  return got.map((event) => (event.kind === "text" || event.kind === "error" ? event.text : event.kind === "call" ? `[${event.call.name}]` : "")).join("");
}
const does = async (model: string, right: RegExp, picture: string | null = null) => {
  const said = await visit(model, picture);
  ok(model, right.test(said), said);
};
await does("talker", /This is talker/);
await does("reader", /\[read_page\].*Ferry times/s);
await does("two-tools-at-once", /\[look\]\[read_page\]/);
await does("text-only", /without a picture/, "abc");
await does("no-tools", /without tools/);
await does("cut-off", /Cut off/);
await does("broken-arguments", /^(?!.*\[close_tabs\]).*couldn't be read/s);
await does("rate-limited", /Rate limit/);

server.close();
console.log(bad ? `${bad} FAILED` : "all passed");
process.exit(bad ? 1 : 0);
