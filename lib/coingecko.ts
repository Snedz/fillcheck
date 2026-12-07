/**
 * CoinGecko onchain data client.
 * - With COINGECKO_API_KEY set: CoinGecko Pro API (hackathon Analyst key), header x-cg-pro-api-key.
 * - Without a key: GeckoTerminal public API (CoinGecko's keyless onchain API, ~30 req/min). Same JSON:API shapes.
 * The key is read from the environment only, never logged, never sent to a browser.
 */
export const ATTRIBUTION = "Data by Coingecko API";

type Fetcher = typeof fetch;
let fetcher: Fetcher = (...a) => fetch(...a);
export function __setFetch(f: Fetcher | null) { fetcher = f ?? ((...a) => fetch(...a)); }

export function source(): { mode: "pro" | "public"; base: string } {
  return process.env.COINGECKO_API_KEY
    ? { mode: "pro", base: "https://pro-api.coingecko.com/api/v3/onchain" }
    : { mode: "public", base: "https://api.geckoterminal.com/api/v2" };
}

export async function cg<T = any>(path: string, query: Record<string, string | number> = {}): Promise<T> {
  const { base } = source();
  const qs = new URLSearchParams(Object.entries(query).map(([k, v]) => [k, String(v)])).toString();
  const headers: Record<string, string> = { accept: "application/json" };
  if (process.env.COINGECKO_API_KEY) headers["x-cg-pro-api-key"] = process.env.COINGECKO_API_KEY;
  for (let attempt = 0; attempt < 3; attempt++) {
    const r = await fetcher(`${base}${path}${qs ? "?" + qs : ""}`, { headers });
    if (r.status === 429) { await new Promise((s) => setTimeout(s, 2500 * (attempt + 1))); continue; }
    if (!r.ok) throw new Error(`CoinGecko ${r.status} on ${path}`);
    return (await r.json()) as T;
  }
  throw new Error(`CoinGecko rate-limited on ${path}`);
}

export interface Candle { t: number; o: number; h: number; l: number; c: number; v: number }

/** Minute candles for a Solana pool, base token priced in quote-token units. */
export async function minuteCandles(pool: string, beforeTs: number, limit = 5): Promise<Candle[]> {
  const j = await cg(`/networks/solana/pools/${pool}/ohlcv/minute`, {
    aggregate: 1, before_timestamp: beforeTs, limit, currency: "token", token: "base",
  });
  const list: number[][] = j?.data?.attributes?.ohlcv_list ?? [];
  return list.map(([t, o, h, l, c, v]) => ({ t, o, h, l, c, v })).sort((a, b) => a.t - b.t);
}

export interface PoolInfo { address: string; name: string; dex: string; base: string; quote: string; reserveUsd: number }

export async function poolInfo(pool: string): Promise<PoolInfo> {
  const j = await cg(`/networks/solana/pools/${pool}`);
  const d = j.data;
  const strip = (id: string) => id.replace(/^solana_/, "");
  return {
    address: pool,
    name: d.attributes.name,
    dex: d.relationships?.dex?.data?.id ?? "?",
    base: strip(d.relationships.base_token.data.id),
    quote: strip(d.relationships.quote_token.data.id),
    reserveUsd: Number(d.attributes.reserve_in_usd),
  };
}

export interface PoolTrade { tx: string; from: string; ts: string; kind: string; fromToken: string; toToken: string; fromAmount: number; toAmount: number; volumeUsd: number }

export async function recentTrades(pool: string): Promise<PoolTrade[]> {
  const j = await cg(`/networks/solana/pools/${pool}/trades`);
  return (j.data ?? []).map((t: any) => ({
    tx: t.attributes.tx_hash, from: t.attributes.tx_from_address, ts: t.attributes.block_timestamp, kind: t.attributes.kind,
    fromToken: t.attributes.from_token_address, toToken: t.attributes.to_token_address,
    fromAmount: Number(t.attributes.from_token_amount), toAmount: Number(t.attributes.to_token_amount), volumeUsd: Number(t.attributes.volume_in_usd),
  }));
}

/** Highest-liquidity Solana pool that pairs `mint` against a quote mint (USDC/USDT/wSOL), for wallet-mode scoring. */
export async function topPoolFor(mint: string, quote: string): Promise<PoolInfo | null> {
  const j = await cg(`/networks/solana/tokens/${mint}/pools`, { page: 1 });
  for (const d of j?.data ?? []) {
    const strip = (id: string) => id.replace(/^solana_/, "");
    const b = strip(d.relationships.base_token.data.id), q = strip(d.relationships.quote_token.data.id);
    if ((b === mint && q === quote) || (q === mint && b === quote)) {
      return { address: d.attributes.address, name: d.attributes.name, dex: d.relationships?.dex?.data?.id ?? "?", base: b, quote: q, reserveUsd: Number(d.attributes.reserve_in_usd) };
    }
  }
  return null;
}
