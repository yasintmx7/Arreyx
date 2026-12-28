# Stock providers

The Stocks page uses verified Robinhood issuer deployments and prices. LI.FI provides the embedded trading form. Uniswap and Relay provide same-chain native-coin quote previews. Their quotes are not yet executable within ArreyX.

Configure private server environment variables in Vercel and redeploy

- `LIFI_API_KEY` for the LI.FI proxy
- `UNISWAP_API_KEY` for the Uniswap Trading API
- `RELAY_API_KEY` for Relay, with Tokenized stocks enabled in the Relay App dashboard
- `STOCKS_ALLOWED_COUNTRIES` as a comma-separated list of ISO country codes approved for this product. An empty list blocks stock quotes. Determine the list from applicable issuer rules and your compliance obligations.

Uniswap checks wallet permissions before quoting. Relay and LI.FI may decline quotes for their own reasons. A country allowlist alone does not establish issuer eligibility. The owner must configure applicable issuer controls before enabling execution. No private keys belong in public environment variables.
