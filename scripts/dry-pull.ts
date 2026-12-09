/** Dry pull: real recent swaps from a Solana pool, re-read from chain, scored against CoinGecko minute candles. Read-only. */
import { ATTRIBUTION, minuteCandles, poolInfo, recentTrades, source } from "../lib/coingecko.ts";
import { getTx } from "../lib/rpc.ts";
import { swapFromTx } from "../lib/swap.ts";
import { scoreSwap } from "../lib/score.ts";

const pool = process.argv[2] ?? "Czfq3xZZDmsdGdUyrNLtRhGc47cXcZtLG4crryfu44zE"; // Orca SOL/USDC
const n = Number(process.argv[3] ?? 6);
const src = source();
console.log(`source: ${src.mode} (${src.base})  |  ${ATTRIBUTION}`);
const info = await poolInfo(pool);
console.log(`pool: ${info.name} on ${info.dex}, reserve $${Math.round(info.reserveUsd).toLocaleString()}`);
const trades = (await recentTrades(pool)).slice(0, n);
const rows: any[] = [];
for (const t of trades) {
  try {
    const tx = await getTx(t.tx);
    const owner = tx && swapFromTx(t.tx, tx, t.from);
    // Wallet-level net swap if it is a direct base<->quote trade; otherwise score this pool's leg (CoinGecko trade record)
    const leg = { signature: t.tx, owner: t.from, ts: Math.floor(Date.parse(t.ts) / 1000), slot: 0, feeSol: 0,
      sold: { mint: t.fromToken, amount: t.fromAmount }, bought: { mint: t.toToken, amount: t.toAmount } };
    const direct = owner && ((owner.sold.mint === info.base && owner.bought.mint === info.quote) || (owner.sold.mint === info.quote && owner.bought.mint === info.base));
    const s = direct ? owner! : leg;
    const candles = await minuteCandles(pool, s.ts + 60, 3);
    const sc = scoreSwap(s, info.base, info.quote, candles);
    rows.push(sc ? { tx: t.tx.slice(0, 10), level: direct ? "wallet" : "pool-leg", side: sc.side, fill: sc.fill.toFixed(4), minuteClose: sc.ref.toFixed(4), costBps: sc.costBps.toFixed(1) + (sc.outlier ? " (outlier, excluded)" : ""), band: sc.bandBps.map((x) => x.toFixed(1)).join("..") , notional: sc.notionalQuote.toFixed(2), cost: sc.costQuote.toFixed(4) } : { tx: t.tx.slice(0, 10), note: "different pair route" });
  } catch (e) { rows.push({ tx: t.tx.slice(0, 10), note: (e as Error).message }); }
}
console.table(rows);
