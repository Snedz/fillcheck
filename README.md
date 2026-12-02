# Fillcheck (working name): what did your Solana swaps really cost?

Long Tail hackathon (CoinGecko API x Superteam, Solana), **Trading & Financial Markets** track. PRIVATE until Snowden says yes.

Paste a Solana wallet. Fillcheck re-reads each swap from chain (public RPC, read-only), compares the fill with the
pool's own minute candle from CoinGecko onchain OHLCV, and totals the hidden cost in bps and dollars, with the
minute's high/low shown as an honest uncertainty band (we never claim tick precision we don't have).

Data by Coingecko API.

## Run (no key needed for the dry pull)
    node scripts/dry-pull.ts [poolAddress] [n]   # default: Orca SOL/USDC, 6 recent trades
    npm test
Node 24+ (runs .ts directly). With the hackathon Analyst key: `cp .env.example .env`, set COINGECKO_API_KEY,
`node --env-file=.env scripts/dry-pull.ts`. Without a key it uses GeckoTerminal's public API (CoinGecko's keyless onchain API).

## What is built (round 0, Dec 1)
- lib/coingecko.ts: Pro/public client, minute OHLCV, pool info, pool trades. Key from env only.
- lib/rpc.ts: read-only JSON-RPC (reused from twoleg-solana lib/solana.ts), v0/v1 txs.
- lib/swap.ts: owner net token + native SOL deltas -> swap (fee excluded).
- lib/score.ts: cost bps vs minute close + high/low band, notional and $ cost.
- Verified live against Orca SOL/USDC on Dec 1 ~10:30 PM ET (real txs, real candles).

## Known gaps (next build rounds)
- Trades in the still-open minute compare to a candle whose close == last trade; must use the closed candle / wait 60s.
- Multi-hop routes: score wallet end-to-end in USD using per-token minute prices (onchain token OHLCV), not only the pool leg.
- Wallet mode: getSignaturesForAddress(wallet) -> swaps -> report; Analyst `/onchain/wallets/{addr}/trades|pnl` if available.
- "Best pool at that minute" comparison (route cost), MEV/sandwich flag, web UI + Vercel deploy, 3-min demo.
