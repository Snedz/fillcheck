import { test } from "node:test";
import assert from "node:assert/strict";
import { pairOf, summarize, USDC } from "../lib/wallet.ts";
import { WSOL } from "../lib/swap.ts";
const mk = (a: string, b: string) => ({ signature: "s", owner: "o", ts: 1, slot: 1, feeSol: 0, sold: { mint: a, amount: 1 }, bought: { mint: b, amount: 1 } });
test("SOL/USDC pair base is SOL", () => { assert.deepEqual(pairOf(mk(USDC, WSOL)), { base: WSOL, quote: USDC }); });
test("token for USDC: token is base", () => { assert.deepEqual(pairOf(mk("TOK", USDC)), { base: "TOK", quote: USDC }); });
test("token to token not scored", () => { assert.equal(pairOf(mk("A", "B")), null); });
test("summary of empty", () => { assert.equal(summarize([]).scored, 0); });
