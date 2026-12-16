# Investments API

A small HTTP API that lets a trusted assistant (for example Claude in an "Investing"
project) record stock, ETF, bond and crypto trades in Profito for one user.

## Setup

1. Apply the migration `20261216100000_personal_api_tokens.sql`.
2. Deploy the function: `supabase functions deploy investments-api` (it uses `verify_jwt = false`
   from `supabase/config.toml`, because it checks its own token).
3. In Profito: **Settings → Connect an assistant → Create access key**. Copy the address and key.
   The key is shown once; only its SHA-256 hash is stored. Revoke it on the same screen.

## Calls

`POST {SUPABASE_URL}/functions/v1/investments-api` with `Authorization: Bearer pft_...`
and a JSON body:

| action | fields |
| --- | --- |
| `list` | – |
| `buy` | `symbol`, `quantity`, `price`, `type` (`stock` / `etf` / `bond` / `crypto`, needed for a new holding), optional `currency` (default USD), `fee`, `date`, `custodian`, `name`, `crypto_class` (`bitcoin` / `stable` / `altcoin`), `notes`, `ref` |
| `sell` | `symbol`, `quantity`, `price`, optional `currency`, `fee`, `date`, `custodian`, `notes`, `ref` |
| `price` | `symbol`, `price`, optional `custodian`, `date` |

A holding is matched by `symbol` + `custodian` (exchange or bank). Each trade is written
atomically: holding quantity and average price, asset cost basis, a valuation at the trade
price, and an `invest_buy` / `invest_sell` row in `transactions` (`source = imported`).
`ref` is an optional uuid; the same `ref` is never recorded twice, so a call is safe to retry.

```bash
curl -X POST "$URL" -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"action":"buy","symbol":"BTC","type":"crypto","crypto_class":"bitcoin","quantity":0.01,"price":95000,"custodian":"WhiteBIT"}'
```
