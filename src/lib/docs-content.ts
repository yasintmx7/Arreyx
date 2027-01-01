export type DocsSection = {
  id: string;
  title: string;
  paragraphs?: string[];
  steps?: string[];
  bullets?: string[];
  note?: string;
  table?: { headers: string[]; rows: string[][] };
  cards?: { href: string; title: string; description: string }[];
};

export type DocsPage = {
  slug: string;
  title: string;
  group: 'Get started' | 'Trading' | 'Your assets' | 'Resources';
  description: string;
  intro?: string;
  note?: string;
  sections: DocsSection[];
};

export const docsPages: DocsPage[] = [
  {
    slug: '', title: 'ArreyX', group: 'Get started',
    description: 'Trade and manage onchain assets. Keep control.',
    intro: 'ArreyX brings swaps, bridges, orders, liquidity, and wallet tools into one interface. Compare live routes and review your assets while your wallet stays in control of every transaction.',
    note: 'ArreyX never asks for a recovery phrase or private key. Review the network, token contracts, recipient, and amounts in your wallet before signing.',
    sections: [
      { id: 'what-you-can-do', title: 'What you can do', table: { headers: ['Tool', 'Use it to'], rows: [
        ['Swap', 'Exchange assets on the same network with routes from LI.FI.'],
        ['Bridge', 'Move supported assets between networks.'],
        ['Orders', 'Place limit and time-weighted orders through CoW Protocol.'],
        ['Liquidity', 'Discover pools, add liquidity and manage supported LP and NFT positions.'],
        ['Earn', 'Deposit, withdraw and redeem shares in verified Ethereum savings vaults.'],
        ['Safety', 'Review token risk signals and exact allowances.'],
      ] } },
      { id: 'start-here', title: 'Start here', cards: [
        { href: '/docs/quickstart', title: 'Quickstart', description: 'Connect a wallet and prepare your first route.' },
        { href: '/docs/how-it-works', title: 'How it works', description: 'Understand quotes, approvals, and execution.' },
        { href: '/docs/safety', title: 'Token safety', description: 'Check contracts and manage allowances.' },
        { href: '/docs/troubleshooting', title: 'Troubleshooting', description: 'Find help when something needs attention.' },
      ] },
    ],
  },
  {
    slug: 'quickstart', title: 'Quickstart', group: 'Get started', description: 'From wallet connection to a reviewed transaction.',
    sections: [
      { id: 'before-you-start', title: 'Before you start', bullets: ['Use a compatible wallet for the selected network.', 'Keep enough of the network’s native asset to cover transaction fees.', 'Check that you have the correct token contract and destination network.'] },
      { id: 'prepare-a-route', title: 'Prepare a route', steps: ['Open Swap for an exchange on one network, or Bridge for a transfer between networks.', 'Connect your wallet using the wallet control in the exchange.', 'Choose the source network, input token, amount, and destination asset.', 'Compare the available output, fees, route details, and minimum received.', 'Review any approval and transaction request in your wallet before signing.'] },
      { id: 'follow-your-transaction', title: 'Follow your transaction', paragraphs: ['Use Activity to review LI.FI route history with the wallet that created the route. Direct vault, liquidity, order cancellation and allowance transactions also produce browser-saved receipts with explorer links.'], note: 'A transaction hash means a transaction was submitted. Check its explorer receipt to confirm the final outcome.' },
    ],
  },
  {
    slug: 'how-it-works', title: 'How it works', group: 'Get started', description: 'Live providers prepare the route. Your wallet approves it.',
    sections: [
      { id: 'live-quotes', title: 'Live quotes and data', paragraphs: ['LI.FI supplies current swap and bridge routes. CoW Protocol provides the native limit orderbook and official embedded TWAP interface. Verified ERC-4626 contracts provide direct savings vaults. GeckoTerminal supplies pool market data, and GoPlus supplies token risk fields.', 'Availability depends on the provider, selected network, token, and current market conditions. A displayed estimate can change before execution.'] },
      { id: 'approvals-and-signatures', title: 'Approvals and signatures', paragraphs: ['An ERC-20 allowance permits a specific spender contract to transfer a token up to the approved amount. An approval can be a separate transaction from the trade or liquidity operation.', 'Review the exact token, spender, amount, and network. Sign only requests you understand. Use Safety to inspect and revoke an exact token/spender allowance.'] },
      { id: 'custody', title: 'Your wallet stays in control', paragraphs: ['ArreyX prepares requests for your connected wallet. It does not collect recovery phrases or private keys. Protocol, token, bridge, and smart contract risks still apply when using a self-custodial interface.'], cards: [{ href: '/risk', title: 'Read the risk disclosure', description: 'Understand the limits of the interface and its providers.' }] },
    ],
  },
  {
    slug: 'swap', title: 'Swap', group: 'Trading', description: 'Compare routes for exchanging assets on one network.',
    sections: [
      { id: 'choose-your-assets', title: 'Choose your assets', paragraphs: ['Open Swap, select a supported network, and choose the input and output tokens. Verify contract addresses when selecting unfamiliar assets. Enter an amount to request available routes.'] },
      { id: 'review-the-route', title: 'Review the route', bullets: ['Output amount and minimum received.', 'Network fees and any provider fees shown in the quote.', 'Token contract, recipient, and spender approval.', 'Slippage and the route’s execution details.'] },
      { id: 'submit-and-track', title: 'Submit and track', paragraphs: ['Connect a compatible wallet and review each request before signing. Follow the route from Activity and use the linked explorer for the on-chain result.'], note: 'A token risk scan cannot guarantee that a token is safe or sellable.' },
    ],
  },
  {
    slug: 'bridge', title: 'Bridge', group: 'Trading', description: 'Move supported assets between networks with live routes.',
    sections: [
      { id: 'choose-the-destination', title: 'Choose the destination', paragraphs: ['Open Bridge and choose the source and destination networks. Select assets available for that pair and verify the destination wallet address and ecosystem.'] },
      { id: 'review-cross-chain-details', title: 'Review cross-chain details', bullets: ['Check the bridge provider identified in the route.', 'Review the estimated output, fees, and completion time.', 'Keep native assets available for required network fees.', 'Confirm that your destination wallet supports the receiving asset and network.'] },
      { id: 'track-the-bridge', title: 'Track the bridge', paragraphs: ['Open Activity with the wallet that submitted the route. A source-chain confirmation does not mean the destination transfer has completed. Use the route’s provider and explorer links to investigate a pending transfer.'] },
    ],
  },
  {
    slug: 'orders', title: 'Orders', group: 'Trading', description: 'Place limit and time-weighted orders through CoW Protocol.',
    sections: [
      { id: 'order-types', title: 'Order types', table: { headers: ['Type', 'Purpose'], rows: [['Limit order', 'Specify the price and amount at which you want an order to execute.'], ['TWAP order', 'Use the advanced interface to distribute execution over time.']] } },
      { id: 'place-an-order', title: 'Place an order', steps: ['Open Orders and select Limit order or TWAP order.', 'For native limits, connect a standard EVM wallet and choose Ethereum, Base or Arbitrum. For TWAP, choose a starting network and use the connected app wallet or CoW’s own wallet selector. TWAP availability is determined by the provider.', 'Select two ERC-20 tokens, enter the maximum you sell and the minimum you receive, and choose the expiry and partial-fill preference.', 'Review and sign the order after any required allowance transaction.', 'Check the live orderbook for fills; cancel an open native order on-chain if needed.'] },
      { id: 'order-execution', title: 'Execution is conditional', paragraphs: ['Signing an order does not guarantee that it will fill. Execution depends on its terms and available liquidity. Native limit orders enforce the signed sell and buy amounts. Cancellation costs gas and cannot undo prior fills. If submission is unverified, refresh order history before trying again. The TWAP widget retains its provider-specific safety settings; use the provider’s parent schedule history for tracking or cancellation. A fallback opens the official TWAP form.'] },
    ],
  },
  {
    slug: 'liquidity', title: 'Liquidity', group: 'Trading', description: 'Explore pools and manage positions on verified deployments across six networks.',
    sections: [
      { id: 'explore-pools', title: 'Explore pools', paragraphs: ['Filter by network, protocol or token. Choose Compare on up to two pools to review fee tiers, position types, TVL and volume. Market TVL and 24-hour volume come from GeckoTerminal and may be unavailable or delayed. The gross annualized fee run rate extrapolates recent volume and is not a realized or guaranteed APR; it excludes incentives and protocol fee shares. Only pools verified against an allowlisted on-chain factory can execute.'] },
      { id: 'execution-coverage', title: 'Supported execution', table: { headers: ['Protocol', 'Network and position type'], rows: [['Uniswap V3','Ethereum, Base, Arbitrum, Optimism, Polygon — NFTs'], ['Aerodrome Classic & Slipstream','Base — LP shares and NFTs'], ['Velodrome Classic & Slipstream','Optimism — LP shares and NFTs'], ['PancakeSwap V3','Base and BNB Chain — NFTs'], ['Curve','Ethereum 3pool (DAI/USDC/USDT) only — LP shares']] } },
      { id: 'create-a-position', title: 'Add liquidity', steps: ['Select a verified pool in Explore pools or Add liquidity.', 'Connect the ownership wallet and enter ERC-20 amounts. For concentrated positions, choose an aligned full or custom range.', 'Review the quoted amounts, minimums, exact allowance and target contracts. A fee tier is the pool’s swap fee. For concentrated positions, the price range determines when the liquidity can earn swap fees. Approve and confirm through the wallet.'], note: 'The custom Uniswap form remains available for pair creation. An incorrect initial price can expose deposits to arbitrage. Verify decimals and price first.' },
      { id: 'wrapped-native-assets', title: 'Use wrapped native assets', paragraphs: ['Use ERC-20 contracts such as WETH or WBNB. Keep native gas tokens available.'] },
      { id: 'manage-your-positions', title: 'Manage and stake positions', paragraphs: ['Choose My positions and scan a supported network. Enter a public wallet address for read-only lookup, or use the owning wallet for actions. The scan covers featured LP pools and up to 30 wallet-held NFTs per position manager. Enter NFT IDs manually for other positions, including farm-staked PancakeSwap NFTs. Increase, remove, collect fees and stake, unstake or claim rewards where the verified protocol supports them. Removal reviews show the estimated token proceeds and projected remaining position.', 'Reward programs may be inactive or unavailable. LP shares and NFTs are exposed to contract risk, depegs, price movements and impermanent loss. Unstake a concentrated position before increasing or removing liquidity.'] },
    ],
  },
{
    slug: 'safety', title: 'Token safety', group: 'Your assets', description: 'Inspect token risk signals and exact ERC-20 allowances.',
    sections: [
      { id: 'scan-a-token', title: 'Scan a token', paragraphs: ['Open Safety, choose a supported network, and enter the token contract. Select Scan token to request GoPlus security fields such as honeypot status, proxy behavior, ownership signals, and tax information.', 'Fields may be missing or incomplete. A scan is a point-in-time signal and cannot guarantee safety, future behavior, or the ability to sell.'] },
      { id: 'inspect-an-allowance', title: 'Inspect an allowance', steps: ['Connect the wallet that owns the tokens.', 'Choose the correct network and token contract.', 'Enter the exact spender contract.', 'Select Inspect allowance to read that pair directly from the network.'] },
      { id: 'revoke-an-allowance', title: 'Revoke an allowance', paragraphs: ['Open Review revocation to check the current allowance, spender, token contract and network. Revoking requests an on-chain approval with an amount of zero. The app rechecks the allowance when the receipt confirms.', 'The tool inspects the pair you enter. It does not enumerate every historical approval. Revoking an allowance also does not recover funds already transferred.'] },
    ],
  },
  {
    slug: 'networks', title: 'Supported networks', group: 'Resources', description: 'Network availability depends on the tool and its provider.',
    sections: [
      { id: 'swaps-and-bridges', title: 'Swaps and bridges', paragraphs: ['Swap and Bridge load mainnet EVM and Solana networks from LI.FI’s live catalog. Search the network selector by name or chain ID. Robinhood Chain, Arc, and Ink are available when the provider returns them; assets and executable routes remain subject to provider availability. Arc uses USDC for gas.', 'LI.FI’s current catalog and routes determine which assets and network pairs are available. Listing a network does not guarantee a route for every token.'] },
      { id: 'tool-coverage', title: 'Tool coverage', table: { headers: ['Tool', 'Coverage'], rows: [['Liquidity', 'Ethereum, Base, Arbitrum, Optimism, Polygon and BNB Chain; execution coverage varies by protocol.'], ['Token safety', 'Ethereum, Base, Arbitrum, BNB Chain, and Polygon.'], ['Orders', 'Native limit orders: Ethereum, Base and Arbitrum. TWAP: networks available in the CoW interface.'], ['Earn', 'Sky and Spark on Ethereum; Morpho Steakhouse USDC vaults on Ethereum and Base.']] } },
      { id: 'wallet-compatibility', title: 'Wallet compatibility', paragraphs: ['Use an EVM wallet for EVM assets and a Solana-compatible wallet for Solana. Direct liquidity, Earn, native limit orders and allowance tools currently use an injected EVM wallet. Native limit orders require a standard EOA. A wallet connected inside the exchange may need to be connected separately for another tool.'] },
    ],
  },
  {
    slug: 'troubleshooting', title: 'Troubleshooting', group: 'Resources', description: 'Use transaction evidence to understand what needs attention.',
    sections: [
      { id: 'no-routes', title: 'No routes or missing data', paragraphs: ['Check the selected network, token contract, amount, and wallet compatibility. A provider may not support the requested pair or may be temporarily unavailable. Try refreshing after a short interval.'], cards: [{ href: '/docs/status', title: 'Check service status', description: 'Test browser access to the data providers.' }] },
      { id: 'pending-or-failed', title: 'Pending or failed transactions', paragraphs: ['Open the explorer link and inspect the actual transaction receipt. A pending transaction may require attention to the network fee or nonce in your wallet. A reverted transaction did not complete its intended operation.', 'For a bridge, check both source and destination progress in Activity and identify the provider used by the route. Avoid resubmitting until you understand the current state.'] },
      { id: 'report-an-issue', title: 'Report an issue', bullets: ['Include reproducible steps, the network, exact error, approximate time, and transaction hash or order ID.', 'Share only information you are comfortable making public.', 'Never include a recovery phrase, private key, or other wallet secret.'], cards: [{ href: 'https://github.com/yasintmx7/Arreyx/issues', title: 'GitHub issues', description: 'Report an interface problem with reproducible details.' }] },
    ],
  },
  {
    slug: 'status', title: 'Service status', group: 'Resources', description: 'Check browser access to the data providers used by ArreyX.',
    sections: [
      { id: 'what-this-checks', title: 'What these checks mean', paragraphs: ['These checks request a public endpoint from each listed data provider in your browser. Operational means the endpoint returned a successful HTTP response at the time of the check.', 'They do not guarantee a specific token, quote, order, RPC call, or transaction will succeed. Use Refresh to run a new check, and consult transaction receipts when investigating an operation.'] },
    ],
  },
];

export function docsHref(slug: string) { return slug ? `/docs/${slug}` : '/docs'; }
export function findDocsPage(slug: string) { return docsPages.find(page => page.slug === slug); }

export const docsIndex = docsPages.map(page => ({
  href: docsHref(page.slug), title: page.title, group: page.group, description: page.description,
  searchText: [page.title, page.description, page.intro, ...page.sections.flatMap(section => [section.title, ...(section.paragraphs ?? []), ...(section.bullets ?? []), ...(section.steps ?? [])])].filter(Boolean).join(' '),
  sections: [...(page.slug === 'status' ? [{ id: 'current-checks', title: 'Current checks' }] : []), ...page.sections.map(section => ({ id: section.id, title: section.title }))],
}));

export type DocsIndexItem = (typeof docsIndex)[number];
