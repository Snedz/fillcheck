import { test } from "node:test";
import assert from "node:assert/strict";
import { pairOf, summarize, USDC } from "../lib/wallet.ts";
import { WSOL } from "../lib/swap.ts";
const mk = (a: string, b: string) => ({ signature: "s", owner: "o", ts: 1, slot: 1, feeSol: 0, sold: { mint: a, amount: 1 }, bought: { mint: b, amount: 1 } });
test("SOL/USDC pair base is SOL", () => { assert.deepEqual(pairOf(mk(USDC, WSOL)), { base: WSOL, quote: USDC }); });
test("token for USDC: token is base", () => { assert.deepEqual(pairOf(mk("TOK", USDC)), { base: "TOK", quote: USDC }); });
test("token to token not scored", () => { assert.equal(pairOf(mk("A", "B")), null); });
test("summary of empty", () => { assert.equal(summarize([]).scored, 0); });
import { scoreSwap } from "../lib/score.ts";
test("outlier (route mismatch) is flagged and excluded from totals", () => {
  const candle = { t: 0, o: 60, h: 60.1, l: 59.9, c: 60, v: 1 };
  const bad = scoreSwap({ signature: "s", owner: "o", ts: 10, slot: 1, feeSol: 0, sold: { mint: "B", amount: 0.01 }, bought: { mint: "Q", amount: 1.13 } }, "B", "Q", [candle])!;
  const ok = scoreSwap({ signature: "s", owner: "o", ts: 10, slot: 1, feeSol: 0, sold: { mint: "Q", amount: 60.05 }, bought: { mint: "B", amount: 1 } }, "B", "Q", [candle])!;
  assert.equal(bad.outlier, true); assert.equal(ok.outlier, false);
  const sum = summarize([{ sig: "a", ts: 1, score: bad }, { sig: "b", ts: 1, score: ok }]);
  assert.equal(sum.scored, 1); assert.equal(sum.outliers, 1);
});
