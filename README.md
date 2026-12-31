# ArreyX

A self-custodial trading and asset-management interface. ArreyX combines LI.FI swaps and bridges, CoW Protocol limit and TWAP orders, Uniswap V3 pool creation and concentrated liquidity, verified ERC-4626 savings vaults, GeckoTerminal pool discovery, GoPlus token checks, allowance revocation, and transaction receipts.

## Run

Requires Node 20.9+ and npm.

```sh
npm ci
npm run dev
```

Open the local address printed by Next.js. The main routes are `/swap`, `/bridge`, `/pools`, `/orders`, `/liquidity`, `/safety`, and `/activity`. Vercel redirects the older `/app` path to `/swap`. The build is a static export.

## Documentation

Documentation lives at `/docs`, with sidebar navigation, searchable guides, page outlines, and light/dark themes. Provider connectivity checks live under Resources at `/docs/status`, outside the trading workspace. Vercel redirects the older `/status` address to `/docs/status`. All documentation routes are included in the static export.

## Wallet balances

Click the connected wallet in any app header to open the shared, read-only wallet drawer. It reads five indexed EVM networks (Ethereum, Base, Arbitrum, OP Mainnet and Gnosis) or Solana native/SPL balances when a Solana wallet is connected. USD values are estimates from the provider; unpriced assets and failed reads are explicitly marked. The drawer does not sign transactions. On pages using an embedded provider, use that provider's own connection controls for trading.

## Verify

```sh
npm run typecheck
npm run lint
npm test
npm run build
```

## Data and transaction boundaries

The interface offers Ethereum, Arbitrum, Base, BNB Chain, OP Mainnet, Polygon, Avalanche, Gnosis, Scroll, Linea, Solana, Unichain, Sonic, zkSync, Mantle, Blast and Berachain. LI.FI's live chain and token catalog determines what is available for a given pair. Routes and output amounts require a current provider response; nothing is fabricated when a provider is unavailable. A compatible wallet for the selected ecosystem is required to show balances and sign a transaction. The application never collects seed phrases or private keys.

Pools shows current GeckoTerminal data and internal details. Liquidity reads Uniswap V3 token and pool contracts on Ethereum or Base, supports full and custom tick-aligned ranges, and builds pool creation, mint, increase, decrease and collect calls to the official position manager. It simulates calls and checks the account and network before requesting a wallet transaction. Approvals use the required exact token amounts when additional allowance is needed. Creating a pool requires an initial price; entering an incorrect price can expose deposits to immediate arbitrage.

Safety requests live GoPlus fields and can inspect and revoke an exact ERC-20 token/spender allowance. Activity combines LI.FI route history with browser-saved receipts for direct vault, liquidity, order cancellation and approval transactions. Orders offers native CoW Protocol fixed-sell limit orders on Ethereum, Base and Arbitrum, with typed-data signatures, deterministic order UIDs, live account order history, optional partial fills, and on-chain cancellation. TWAP remains the official embedded CoW interface. Native limits accept ERC-20 tokens and standard injected EOA wallets; use the official interface for smart accounts and advanced orders. A signed order is not a filled trade.

Public RPCs are used unless dedicated `NEXT_PUBLIC_RPC_*` endpoints are configured. WalletConnect support is enabled by `NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID`. Apply origin restrictions and quotas at the RPC provider. Always review token contracts, network, recipient, approvals, minimum received, pool price, and wallet transaction details before signing.

Sources: [LI.FI Widget](https://docs.li.fi/widget/overview), [CoW Swap Widget](https://www.npmjs.com/package/@cowprotocol/widget-react), [Uniswap V3 SDK](https://docs.uniswap.org/sdk/v3/overview), [GeckoTerminal API](https://apiguide.geckoterminal.com/), [GoPlus](https://docs.gopluslabs.io/), and [Blockscout API](https://docs.blockscout.com/devs/apis/rest).

### Direct Earn vaults and optional directory setup

Direct Earn supports the verified Ethereum sUSDS, spUSDC and spUSDT ERC-4626 vaults. Live on-chain reads provide APY, asset totals, share conversion, wallet position and available withdrawal capacity. Deposits, withdrawals and share redemptions use the connected wallet, exact necessary allowances, fresh previews and pre-send simulation. Withdrawals are limited by the vault's current instant liquidity; larger asynchronous withdrawal requests are not integrated. Standard ERC-4626 calls do not enforce a minimum output, so returns may change before mining.

The Earn directory is a server-side integration. Configure a valid, Earn-enabled `LIFI_API_KEY` in **each** hosting project's server environment (Vercel and Cloudflare Pages separately). Do not expose the key in a browser variable or commit it. `LIFI_EARN_APY_UNIT` must be set to the provider-confirmed unit; leave it unset if the unit is unknown. Verify `GET /api/earn?chainId=1` on that deployment. An HTTP 401/403 means provider authentication needs attention, and a 503 can indicate missing configuration.

A successful directory request does not imply a deposit is executable. The optional cross-chain funding route is restricted to the verified Ethereum sUSDS contract and requires a transactional, unflagged provider record with the matching vault LP token. Flagged or ineligible vaults remain discovery-only. No yield, TVL, or route is invented on failure.

Native protocol regression tests use isolated wallet and RPC fixtures; no mainnet transactions are broadcast by the tests.
