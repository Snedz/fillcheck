import { test } from "node:test";
import assert from "node:assert/strict";
import { swapFromTx, WSOL } from "../lib/swap.ts";
import { scoreSwap } from "../lib/score.ts";
const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
const O = "Owner1111111111111111111111111111111111111";
const tx = { slot: 1, blockTime: 1000, transaction: { message: { accountKeys: [O, "x"] } },
  meta: { err: null, fee: 5000, preBalances: [2_000_005_000, 0], postBalances: [1_000_000_000, 0],
    preTokenBalances: [{ owner: O, mint: USDC, uiTokenAmount: { uiAmountString: "10" } }],
    postTokenBalances: [{ owner: O, mint: USDC, uiTokenAmount: { uiAmountString: "81.5" } }] } };
test("sell 1 SOL for 71.5 USDC, fee excluded", () => {
  const s = swapFromTx("sig", tx, O)!;
  assert.equal(s.sold.mint, WSOL); assert.ok(Math.abs(s.sold.amount - 1) < 1e-9); assert.equal(s.bought.amount, 71.5);
  const sc = scoreSwap(s, WSOL, USDC, [{ t: 960, o: 72, h: 72.2, l: 71.4, c: 72, v: 1 }])!;
  assert.equal(sc.side, "sell"); assert.ok(Math.abs(sc.costBps - 69.44) < 0.1); assert.ok(sc.inRange);
});
test("failed tx yields no swap", () => { assert.equal(swapFromTx("s", { ...tx, meta: { ...tx.meta, err: {} } }, O), null); });
