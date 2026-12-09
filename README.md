# Fillcheck: what did your Solana swaps really cost?

**Long Tail hackathon (CoinGecko API x Superteam), Trading & Financial Markets track.**

Paste any Solana wallet. Fillcheck re-reads each swap from the chain (public RPC, read-only), compares the fill with the
pool's own **minute candle from CoinGecko onchain OHLCV**, and totals the hidden execution cost in basis points and dollars.
The minute's high/low is shown as an honest uncertainty band: inside one minute the exact price is unknowable, so we report a
range, not a point claim. Swaps whose net legs do not look like one clean fill on the pool (multi-hop routes, dust, rent noise,
over 500 bps off) are flagged as outliers and excluded from totals instead of being reported as a fake cost.

Data by [CoinGecko API](https://www.coingecko.com/en/api).

![landing](docs/img/landing.png)
![result](docs/img/result.png)

## Run it
Needs Node 24+ (runs `.ts` directly, zero dependencies).

    git clone https://github.com/Snedz/fillcheck && cd fillcheck
    cp .env.example .env            # optional: set COINGECKO_API_KEY (hackathon Analyst key)
    node --env-file=.env server.ts  # web UI on http://localhost:3000
    node --env-file=.env scripts/wallet.ts <walletAddress> 20   # CLI report
    node scripts/dry-pull.ts        # score the latest trades of Orca SOL/USDC
    npm test

With no key it uses GeckoTerminal's public API (CoinGecko's keyless onchain API, same JSON:API shapes, ~30 req/min).
With `COINGECKO_API_KEY` it calls the CoinGecko Pro API (`x-cg-pro-api-key`). The key is read from the environment only and is never logged or sent to the browser.

## How CoinGecko API is used
CoinGecko onchain data is the product, not decoration. For every swap we find the highest-liquidity pool that pairs the traded token
with USDC/USDT/SOL (`/onchain/networks/solana/tokens/{mint}/pools`), then pull that pool's 1-minute OHLCV
(`/onchain/networks/solana/pools/{pool}/ohlcv/minute`) around the block time and score the wallet's fill against the minute close,
with high/low as the band. Pool metadata and recent pool trades (`/pools/{pool}`, `/pools/{pool}/trades`) power the dry-pull demo.
CoinGecko's attribution ("Data by Coingecko API") is shown on every screen that shows data.

## How Solana is used
- Onchain reads over JSON-RPC (`getSignaturesForAddress`, `getTransaction` with `jsonParsed`, v0/v1 transactions): the wallet's real swaps,
  reconstructed from pre/post token balances and native SOL deltas (network fee excluded from the price).
- Optional "Use Phantom address" button connects a Solana wallet to read the public address only. Nothing is signed and no transaction is ever built or sent.
- Every row links to the transaction on Solscan so any number can be checked.

## What was built from 1 Dec
Everything in this repo was written from Dec 1, 2026. The read-only Solana RPC helper (`lib/rpc.ts`) is adapted from the author's earlier
private reconciliation demo; the swap parser, scorer, CoinGecko client, wallet mode, outlier guard, server and UI are new.

## Layout
- `lib/coingecko.ts` Pro/public client, minute OHLCV, pool info, pool trades, top pool for a token.
- `lib/rpc.ts` read-only JSON-RPC with endpoint fallback.
- `lib/swap.ts` owner net token + SOL deltas to a swap.
- `lib/score.ts` cost in bps vs minute close, high/low band, outlier guard.
- `lib/wallet.ts` wallet mode and summary. `server.ts` + `web/index.html` the UI. `tests/` unit tests (`npm test`).

## Honest limits
- One-minute candles: cost is an estimate with a band, not tick-exact. Swaps in a still-open minute are marked `*`.
- Token-to-token swaps with no quote leg are listed but not scored. Multi-hop routes are scored only when the wallet's net legs map to one pool pair.
- Public RPC and keyless CoinGecko endpoints are rate-limited; set `SOLANA_RPC_URL` and `COINGECKO_API_KEY` for heavier use.
