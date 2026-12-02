/** Read-only Solana JSON-RPC over public endpoints (reused from twoleg-solana lib/solana.ts). No key, no wallet, no signing. */
export const RPC_ENDPOINTS = (process.env.SOLANA_RPC_URL ? [process.env.SOLANA_RPC_URL] : []).concat([
  "https://api.mainnet-beta.solana.com", "https://solana-rpc.publicnode.com",
]);
type Fetcher = typeof fetch;
let fetcher: Fetcher = (...a) => fetch(...a);
export function __setFetch(f: Fetcher | null) { fetcher = f ?? ((...a) => fetch(...a)); }

async function once(ep: string, method: string, params: unknown[]) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 8000);
  try {
    const r = await fetcher(ep, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }), signal: ctl.signal });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const j: any = await r.json(); if (j.error) throw new Error(j.error.message ?? "rpc error"); return j.result;
  } finally { clearTimeout(t); }
}
export async function rpc(method: string, params: unknown[]): Promise<any> {
  let last = "";
  for (const ep of RPC_ENDPOINTS) { try { return await once(ep, method, params); } catch (e) { last = `${new URL(ep).host}: ${(e as Error).message}`; } }
  throw new Error(`Solana RPC unavailable (${last})`);
}
export const getTx = (sig: string) => rpc("getTransaction", [sig, { encoding: "jsonParsed", maxSupportedTransactionVersion: 1, commitment: "confirmed" }]);
export const getSigs = (addr: string, limit = 50) => rpc("getSignaturesForAddress", [addr, { limit, commitment: "confirmed" }]);
