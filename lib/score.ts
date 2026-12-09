/**
 * Execution quality of one swap against the pool's own minute candle (CoinGecko onchain OHLCV).
 * Positive costBps = the trader got a worse price than the minute close. The candle's high/low give the
 * honest uncertainty band: inside one minute we cannot know the exact tick, so we report the range, not a point claim.
 */
import type { Candle } from "./coingecko.ts";
import type { Swap } from "./swap.ts";

export interface Score { side: "buy" | "sell"; fill: number; ref: number; costBps: number; bandBps: [number, number]; inRange: boolean; notionalQuote: number; costQuote: number; candleT: number; closed: boolean; outlier: boolean }

export const OUTLIER_BPS = 500;

export function scoreSwap(s: Swap, base: string, quote: string, candles: Candle[]): Score | null {
  let side: "buy" | "sell", baseAmt: number, quoteAmt: number;
  if (s.bought.mint === base && s.sold.mint === quote) { side = "buy"; baseAmt = s.bought.amount; quoteAmt = s.sold.amount; }
  else if (s.sold.mint === base && s.bought.mint === quote) { side = "sell"; baseAmt = s.sold.amount; quoteAmt = s.bought.amount; }
  else return null; // routed through a different pair; not scored against this pool
  const c = [...candles].reverse().find((k) => k.t <= s.ts) ?? candles[candles.length - 1];
  if (!c || baseAmt <= 0) return null;
  const fill = quoteAmt / baseAmt; // quote per base
  const bps = (ref: number) => (side === "buy" ? (fill - ref) / ref : (ref - fill) / ref) * 1e4;
  const b1 = bps(c.l), b2 = bps(c.h);
  return {
    side, fill, ref: c.c, costBps: bps(c.c), bandBps: [Math.min(b1, b2), Math.max(b1, b2)],
    inRange: fill >= c.l && fill <= c.h, notionalQuote: quoteAmt, costQuote: (bps(c.c) / 1e4) * quoteAmt, candleT: c.t, closed: c.t + 60 <= Math.floor(Date.now() / 1000),
    // |cost| over 500 bps vs the pool's own minute means the wallet's net legs are not one clean fill on this pool
    // (multi-hop route, dust, rent noise). Flagged and excluded from totals instead of reported as a fake cost.
    outlier: Math.abs(bps(c.c)) > OUTLIER_BPS,
  };
}
