/** Turn a jsonParsed Solana transaction into the owner's net swap legs (what left the wallet, what arrived). */
export const WSOL = "So11111111111111111111111111111111111111112";

export interface Swap { signature: string; owner: string; ts: number; slot: number; sold: { mint: string; amount: number }; bought: { mint: string; amount: number }; feeSol: number }

const pk = (k: any) => (typeof k === "string" ? k : k.pubkey);

export function ownerDeltas(tx: any, owner: string): Map<string, number> {
  const d = new Map<string, number>();
  if (!tx?.meta || tx.meta.err) return d;
  const add = (mint: string, v: number) => d.set(mint, (d.get(mint) ?? 0) + v);
  for (const b of tx.meta.preTokenBalances ?? []) if (b.owner === owner) add(b.mint, -Number(b.uiTokenAmount.uiAmountString ?? b.uiTokenAmount.uiAmount ?? 0));
  for (const b of tx.meta.postTokenBalances ?? []) if (b.owner === owner) add(b.mint, Number(b.uiTokenAmount.uiAmountString ?? b.uiTokenAmount.uiAmount ?? 0));
  const keys: string[] = tx.transaction.message.accountKeys.map(pk);
  const i = keys.indexOf(owner);
  if (i >= 0) {
    let lam = tx.meta.postBalances[i] - tx.meta.preBalances[i];
    if (i === 0) lam += tx.meta.fee; // fee payer: network fee is not part of the swap price
    add(WSOL, lam / 1e9); // native SOL folded into wSOL; ATA rent (~0.002 SOL) can leak in, flagged by caller
  }
  for (const [m, v] of d) if (Math.abs(v) < 1e-12) d.delete(m);
  return d;
}

export function swapFromTx(signature: string, tx: any, owner: string): Swap | null {
  const d = ownerDeltas(tx, owner);
  const neg = [...d].filter(([, v]) => v < 0).sort((a, b) => a[1] - b[1]);
  const pos = [...d].filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  if (!neg.length || !pos.length) return null;
  return {
    signature, owner, ts: tx.blockTime ?? 0, slot: tx.slot,
    sold: { mint: neg[0][0], amount: -neg[0][1] }, bought: { mint: pos[0][0], amount: pos[0][1] }, feeSol: (tx.meta.fee ?? 0) / 1e9,
  };
}
