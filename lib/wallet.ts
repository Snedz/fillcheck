/** Wallet mode: recent signatures -> swaps -> each scored against the top pool's minute candle. Read-only. */
import { getSigs, getTx } from "./rpc.ts";
import { swapFromTx, WSOL, type Swap } from "./swap.ts";
import { minuteCandles, topPoolFor } from "./coingecko.ts";
import { scoreSwap, type Score } from "./score.ts";

export const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
export const USDT = "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB";
const QUOTES = [USDC, USDT, WSOL];

/** Pick (base, quote) for a swap: the quote-like leg is the quote; if both are quote-like (SOL<->USDC) base = SOL. */
export function pairOf(s: Swap): { base: string; quote: string } | null {
  const a = s.sold.mint, b = s.bought.mint;
  if (a === WSOL && (b === USDC || b === USDT)) return { base: WSOL, quote: b };
  if (b === WSOL && (a === USDC || a === USDT)) return { base: WSOL, quote: a };
  const qa = QUOTES.includes(a), qb = QUOTES.includes(b);
  if (qa && !qb) return { base: b, quote: a };
  if (qb && !qa) return { base: a, quote: b };
  return null; // token<->token: no single quote leg, not scored
}

export interface Row { sig: string; ts: number; pool?: string; quote?: string; score?: Score; note?: string }

export async function checkWallet(owner: string, limit = 20): Promise<Row[]> {
  const sigs: any[] = await getSigs(owner, limit);
  const rows: Row[] = [];
  for (const g of sigs) {
    if (g.err) continue;
    try {
      const tx = await getTx(g.signature);
      const s = tx && swapFromTx(g.signature, tx, owner);
      if (!s) continue;
      const pr = pairOf(s);
      if (!pr) { rows.push({ sig: g.signature, ts: s.ts, note: "token-to-token or transfer; not scored" }); continue; }
      const pool = await topPoolFor(pr.base, pr.quote);
      if (!pool) { rows.push({ sig: g.signature, ts: s.ts, note: "no CoinGecko pool for pair" }); continue; }
      const candles = await minuteCandles(pool.address, s.ts + 120, 4);
      // pool base may be the quote mint; scoreSwap needs the pool's own base/quote orientation
      const score = scoreSwap(s, pool.base, pool.quote, candles);
      rows.push(score ? { sig: g.signature, ts: s.ts, pool: pool.name, quote: pool.quote, score } : { sig: g.signature, ts: s.ts, note: "no candle" });
    } catch (e) { rows.push({ sig: g.signature, ts: 0, note: (e as Error).message }); }
  }
  return rows;
}

export function summarize(rows: Row[]) {
  const sc = rows.filter((r) => r.score && !r.score.outlier).map((r) => r.score!);
  const usd = sc.reduce((a, s) => a + s.costQuote, 0), notional = sc.reduce((a, s) => a + s.notionalQuote, 0);
  return { scored: sc.length, skipped: rows.length - sc.length, // not swaps, unpriceable, or flagged outliers
    outliers: rows.filter((r) => r.score?.outlier).length, totalCostUsd: rows.filter((r) => r.score && !r.score.outlier && (r.quote === USDC || r.quote === USDT)).reduce((a, r) => a + r.score!.costQuote, 0), weightedBps: notional ? (usd / notional) * 1e4 : 0, inBandPct: sc.length ? (sc.filter((s) => s.inRange).length / sc.length) * 100 : 0 };
}
