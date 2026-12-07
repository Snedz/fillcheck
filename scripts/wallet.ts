/** Usage: node scripts/wallet.ts <walletAddress> [n]. Read-only; no signing, no keys. */
import { ATTRIBUTION, source } from "../lib/coingecko.ts";
import { checkWallet, summarize } from "../lib/wallet.ts";
const w = process.argv[2]; if (!w) { console.error("usage: wallet.ts <address> [n]"); process.exit(1); }
console.log(`source: ${source().mode} | ${ATTRIBUTION}`);
const rows = await checkWallet(w, Number(process.argv[3] ?? 20));
console.table(rows.map((r) => r.score ? { tx: r.sig.slice(0, 10), pool: r.pool, side: r.score.side, fill: r.score.fill.toFixed(4), ref: r.score.ref.toFixed(4), costBps: r.score.costBps.toFixed(1), band: r.score.bandBps.map((x) => x.toFixed(1)).join(".."), closed: r.score.closed } : { tx: r.sig.slice(0, 10), note: r.note }));
console.log(summarize(rows));
