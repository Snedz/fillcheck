/** Fillcheck web server: node server.ts  (Node 24+, no dependencies). Read-only. */
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { ATTRIBUTION, source } from "./lib/coingecko.ts";
import { checkWallet, summarize } from "./lib/wallet.ts";

const html = readFileSync(new URL("./web/index.html", import.meta.url));
const B58 = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
const cache = new Map<string, { at: number; body: string }>();

createServer(async (req, res) => {
  const u = new URL(req.url ?? "/", "http://x");
  if (u.pathname === "/api/check") {
    const w = u.searchParams.get("wallet") ?? "";
    const send = (c: number, o: unknown) => { res.writeHead(c, { "content-type": "application/json" }); res.end(typeof o === "string" ? o : JSON.stringify(o)); };
    if (!B58.test(w)) return send(400, { error: "not a Solana address" });
    const hit = cache.get(w); if (hit && Date.now() - hit.at < 60_000) return send(200, hit.body);
    try {
      const rows = await checkWallet(w, Math.min(Number(u.searchParams.get("n") ?? 20), 40));
      const body = JSON.stringify({ source: `${source().mode} | ${ATTRIBUTION}`, summary: summarize(rows), rows });
      cache.set(w, { at: Date.now(), body }); return send(200, body);
    } catch (e) { return send(502, { error: (e as Error).message }); }
  }
  res.writeHead(200, { "content-type": "text/html; charset=utf-8" }); res.end(html);
}).listen(Number(process.env.PORT ?? 3000), () => console.log(`Fillcheck on http://localhost:${process.env.PORT ?? 3000}  | ${ATTRIBUTION}`));
