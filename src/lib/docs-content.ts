export type DocsSection = {
  id: string;
  title: string;
  diagram?: string[];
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
    intro: 'ArreyX brings swaps, bridges, tokenized stocks, orders, liquidity, and wallet tools into one interface. Compare live routes and review your assets while your wallet stays in control of every transaction.',
    note: 'ArreyX never asks for a recovery phrase or private key. Review the network, token contracts, recipient, and amounts in your wallet before signing.',
    sections: [
      { id: 'what-you-can-do', title: 'What you can do', table: { headers: ['Tool', 'Use it to'], rows: [
        ['Swap', 'Exchange assets on the same network with routes from LI.FI.'],
        ['Bridge', 'Move supported assets between networks.'],
        ['Stocks', 'Explore verified tokenized stock deployments and eligible routes.'],
        ['Orders', 'Place limit and time-weighted orders through CoW Protocol.'],
        ['Liquidity', 'Create and manage full-range Uniswap V3 positions.'],
        ['Portfolio & Safety', 'Review indexed balances, token risk signals, and exact allowances.'],
      ] } },
      { id: 'start-here', title: 'Start here', cards: [
        { href: '/docs/architecture', title: 'System architecture', description: 'Explore the application layers and execution boundaries.' },
        { href: '/docs/stocks', title: 'Tokenized stocks', description: 'Understand issuer pricing and eligibility.' },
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
      { id: 'follow-your-transaction', title: 'Follow your transaction', paragraphs: ['Use Activity to review LI.FI route history with the wallet that created the route. Direct liquidity and allowance transactions also produce browser-saved receipts with explorer links.'], note: 'A transaction hash means a transaction was submitted. Check its explorer receipt to confirm the final outcome.' },
    ],
  },
  {
    slug: 'how-it-works', title: 'How it works', group: 'Get started', description: 'Live providers prepare the route. Your wallet approves it.',
    sections: [
      { id: 'live-quotes', title: 'Live quotes and data', paragraphs: ['LI.FI supplies current swap and bridge routes. CoW Protocol handles the embedded order interface. GeckoTerminal supplies pool market data, Blockscout indexes portfolio balances, and GoPlus supplies token risk fields.', 'Availability depends on the provider, selected network, token, and current market conditions. A displayed estimate can change before execution.'] },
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
      { id: 'place-an-order', title: 'Place an order', steps: ['Open Orders and select Limit order or TWAP order.', 'Connect a wallet inside the CoW Protocol interface.', 'Choose the network and tokens available in that interface.', 'Review the price, amount, expiry, approval, and signing request.', 'Use the order interface to check status or available cancellation actions.'] },
      { id: 'order-execution', title: 'Execution is conditional', paragraphs: ['Signing an order does not guarantee that it will fill. Execution depends on its terms and available liquidity. ArreyX configures exact approvals and blocks trading when the widget reports unknown or excessive price impact.'] },
    ],
  },
  {
    slug: 'liquidity', title: 'Liquidity', group: 'Trading', description: 'Manage full-range Uniswap V3 positions on Ethereum and Base.',
    sections: [
      { id: 'create-a-position', title: 'Create a position', steps: ['Open Liquidity and choose Ethereum or Base.', 'Enter two different ERC-20 token contract addresses and the desired amounts.', 'Select a supported fee tier and review the slippage tolerance.', 'If the pool does not exist, enter the initial price as Token B per Token A.', 'Review the position details, approvals, and transaction in your wallet.'], note: 'An incorrect initial pool price can expose deposits to immediate arbitrage. Verify the price and token decimals before initializing a pool.' },
      { id: 'wrapped-native-assets', title: 'Use wrapped native assets', paragraphs: ['This form accepts ERC-20 contracts such as WETH. It does not accept direct native ETH deposits. Keep native ETH available for transaction fees.'] },
      { id: 'manage-your-positions', title: 'Manage your positions', paragraphs: ['Connect the position owner wallet and select Load positions. The page reads position NFTs on the selected network. Available controls remove 25%, 50%, or all liquidity and collect available tokens.', 'A liquidity position is represented by a transferable NFT. Returns depend on trading activity, fee tier, price movement, and protocol behavior.'] },
    ],
  },
  {
    slug: 'portfolio', title: 'Portfolio', group: 'Your assets', description: 'Review indexed balances and available USD prices.',
    sections: [
      { id: 'supported-indexers', title: 'Supported indexes', paragraphs: ['Portfolio reads public Blockscout indexes for Ethereum, Base, Arbitrum, OP Mainnet, and Gnosis. Choose one network or All supported to review indexed balances. Allocation can be grouped by chain or token. Search assets, hide values, and optionally hide balances under $1. Unpriced assets are excluded from USD totals. Historical value is not invented when the indexers do not supply it.'] },
      { id: 'balances-and-prices', title: 'Balances and prices', paragraphs: ['The priced total uses available exchange rates. Some tokens have no price data. Enable Show unpriced assets to include them in the list. Indexers can lag behind recent transactions, so use the explorer to verify a balance when necessary.'], note: 'An unexpected token in your wallet is not an endorsement. Spam and malicious tokens can appear in public indexes.' },
      { id: 'refresh-and-filter', title: 'Refresh and filter', paragraphs: ['Use the refresh control to request updated data. Search by token name, symbol, network, or contract. If an indexer is unavailable, the page identifies the affected network.'] },
    ],
  },
  {
    slug: 'safety', title: 'Token safety', group: 'Your assets', description: 'Inspect token risk signals and exact ERC-20 allowances.',
    sections: [
      { id: 'scan-a-token', title: 'Scan a token', paragraphs: ['Open Safety, choose a supported network, and enter the token contract. Select Scan token to request GoPlus security fields such as honeypot status, proxy behavior, ownership signals, and tax information.', 'Fields may be missing or incomplete. A scan is a point-in-time signal and cannot guarantee safety, future behavior, or the ability to sell.'] },
      { id: 'inspect-an-allowance', title: 'Inspect an allowance', steps: ['Connect the wallet that owns the tokens.', 'Choose the correct network and token contract.', 'Enter the exact spender contract.', 'Select Inspect allowance to read that pair directly from the network.'] },
      { id: 'revoke-an-allowance', title: 'Revoke an allowance', paragraphs: ['Revoking requests an on-chain approval with an amount of zero. Confirm the correct token, spender, and network in your wallet and inspect the final transaction receipt.', 'The tool inspects the pair you enter. It does not enumerate every historical approval. Revoking an allowance also does not recover funds already transferred.'] },
    ],
  },
  {
    slug: 'networks', title: 'Supported networks', group: 'Resources', description: 'Network availability depends on the tool and its provider.',
    sections: [
      { id: 'swaps-and-bridges', title: 'Swaps and bridges', paragraphs: ['Swap and Bridge load mainnet EVM and Solana networks from LI.FI’s live catalog. Search the network selector by name or chain ID. Robinhood Chain, Arc, and Ink are available when the provider returns them; assets and executable routes remain subject to provider availability. Arc uses USDC for gas.', 'LI.FI’s current catalog and routes determine which assets and network pairs are available. Listing a network does not guarantee a route for every token.'] },
      { id: 'tool-coverage', title: 'Tool coverage', table: { headers: ['Tool', 'Coverage'], rows: [['Liquidity', 'Ethereum and Base.'], ['Portfolio', 'Ethereum, Base, Arbitrum, OP Mainnet, and Gnosis indexes.'], ['Token safety', 'Ethereum, Base, Arbitrum, BNB Chain, and Polygon.'], ['Orders', 'Networks available in the embedded CoW Protocol interface.']] } },
      { id: 'wallet-compatibility', title: 'Wallet compatibility', paragraphs: ['Use an EVM wallet for EVM assets and a Solana-compatible wallet for Solana. Portfolio, direct liquidity, and allowance tools currently use an injected EVM wallet extension. A wallet connected inside the exchange may need to be connected separately for another tool.'] },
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

  {
    "slug": "architecture",
    "title": "System architecture",
    "group": "Get started",
    "description": "Application layers, provider boundaries and transaction lifecycle.",
    "sections": [
      {
        "id": "layers",
        "title": "Architecture overview",
        "diagram": [
          "Browser · Next.js / React interface",
          "Provider adapters · wallet connection",
          "Vercel API boundary · restricted provider requests",
          "External protocols / issuer APIs / RPCs",
          "Wallet-approved execution · blockchain settlement"
        ],
        "paragraphs": [
          "The frontend is statically exported. Vercel API functions provide server-side access to restricted provider endpoints. Wallet signing remains separate from the quote and data layers."
        ]
      },
      {
        "id": "providers",
        "title": "Integration map",
        "table": {
          "headers": [
            "Component",
            "Responsibility"
          ],
          "rows": [
            [
              "LI.FI",
              "Visible swap and bridge routes; eligible stock funding routes."
            ],
            [
              "CoW Protocol",
              "Limit and TWAP order interface."
            ],
            [
              "Uniswap V3",
              "Direct liquidity positions."
            ],
            [
              "Robinhood issuer API",
              "Verified stock-token deployments and bid/ask prices."
            ],
            [
              "Uniswap Trading API / Relay",
              "Stock quote previews; not executable through these previews."
            ],
            [
              "Blockscout / GeckoTerminal / GoPlus",
              "Indexed balances, market observations and token risk signals."
            ]
          ]
        }
      },
      {
        "id": "execution",
        "title": "Transaction lifecycle",
        "diagram": [
          "Select assets and network",
          "Request current provider quote",
          "Review amounts, fees and approvals",
          "Wallet signs approved request",
          "Check source receipt and provider status",
          "Confirm destination settlement where applicable"
        ],
        "note": "A quote, wallet signature and source receipt are distinct states. None alone guarantees destination delivery."
      }
    ]
  },
  {
    "slug": "stocks",
    "title": "Tokenized stocks",
    "group": "Trading",
    "description": "Issuer-backed registry, token pricing, eligibility and execution boundaries.",
    "sections": [
      {
        "id": "registry",
        "title": "Asset discovery",
        "paragraphs": [
          "ArreyX requests the Robinhood issuer registry through /api/stocks. Active assets must have a valid positive multiplier and verified chain ID and contract address. The catalog changes with issuer availability; a ticker alone does not identify a token."
        ],
        "diagram": [
          "Robinhood issuer registry",
          "Validate active asset and deployment",
          "Match supported EVM network",
          "Display token identity and issuer price"
        ]
      },
      {
        "id": "prices",
        "title": "Pricing and charts",
        "paragraphs": [
          "The price endpoint matches the selected deployment and adjusts issuer bid and ask by the issuer multiplier. Charts use observed bid/ask midpoints collected during the session, not fabricated historical candles. Trading halts and unavailable prices are reported separately."
        ]
      },
      {
        "id": "trade",
        "title": "Trading workflow",
        "steps": [
          "Open Stocks and choose a verified deployment.",
          "Connect a compatible EVM wallet.",
          "Review issuer pricing, regional eligibility and wallet permissions.",
          "Request an eligible LI.FI funding or selling route.",
          "Review all wallet requests and verify settlement."
        ],
        "note": "Uniswap and Relay stock quotes are previews only. The visible executable stock flow depends on LI.FI configuration and provider approval."
      },
      {
        "id": "ownership",
        "title": "Ownership and restrictions",
        "paragraphs": [
          "Stock tokens provide economic exposure, not direct ownership of shares or shareholder voting rights. Issuer terms, jurisdiction, wallet eligibility, liquidity and smart contract risks apply. Regional allowlists do not establish issuer eligibility or override provider restrictions."
        ],
        "cards": [
          {
            "href": "/risk",
            "title": "Risk disclosure",
            "description": "Review product and protocol risks."
          }
        ]
      }
    ]
  },
  {
    "slug": "developer",
    "title": "Developer reference",
    "group": "Resources",
    "description": "Local setup, API contracts, configuration and release verification.",
    "sections": [
      {
        "id": "setup",
        "title": "Local development",
        "steps": [
          "Use Node.js 20.9 or later and run npm ci.",
          "Run npm run dev to start the frontend.",
          "Configure provider keys in the server environment where required.",
          "Run npm run typecheck, npm run lint, npm test and npm run build before release."
        ],
        "note": "A static frontend build does not prove that Vercel API functions or authenticated provider requests work locally."
      },
      {
        "id": "api",
        "title": "API surface",
        "table": {
          "headers": [
            "Endpoint",
            "Purpose"
          ],
          "rows": [
            [
              "GET /api/stocks?resource=assets",
              "Verified issuer assets and execution configuration indicator."
            ],
            [
              "GET /api/stocks?resource=price",
              "Requires id, chainId and address; returns bid, ask, halted and at."
            ],
            [
              "POST /api/stock-quotes",
              "Region-gated Uniswap or Relay stock quote preview."
            ],
            [
              "/api/lifi/*",
              "Restricted LI.FI server proxy."
            ],
            [
              "/api/relay/*",
              "Restricted Relay server proxy; not a visible swap selector."
            ]
          ]
        }
      },
      {
        "id": "config",
        "title": "Environment configuration",
        "table": {
          "headers": [
            "Variable",
            "Purpose"
          ],
          "rows": [
            [
              "LIFI_API_KEY",
              "Private LI.FI access."
            ],
            [
              "UNISWAP_API_KEY",
              "Private Uniswap Trading API access."
            ],
            [
              "RELAY_API_KEY",
              "Private Relay access."
            ],
            [
              "STOCKS_ALLOWED_COUNTRIES",
              "Approved ISO country codes; empty blocks stock quote requests."
            ],
            [
              "NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID",
              "Optional public WalletConnect project identifier."
            ]
          ]
        },
        "note": "Never expose private provider credentials in NEXT_PUBLIC variables or commit secrets."
      },
      {
        "id": "release",
        "title": "Release checklist",
        "bullets": [
          "Verify static build and regression tests.",
          "Check mobile layouts, keyboard navigation and reduced motion.",
          "Verify provider errors, stale quotes, trading halts and missing keys.",
          "Test wallet account/network changes and approval review without assuming settlement.",
          "Use a preview deployment before production approval."
        ]
      }
    ]
  },
  {
    "slug": "activity",
    "title": "Activity and settlement",
    "group": "Your assets",
    "description": "Track routes, receipts and uncertain transaction outcomes.",
    "sections": [
      {
        "id": "records",
        "title": "Transaction evidence",
        "paragraphs": [
          "Activity combines LI.FI route history with browser-saved receipts for direct liquidity and allowance operations. Local receipts are not a complete account ledger and may not follow the user to another browser."
        ]
      },
      {
        "id": "states",
        "title": "Settlement states",
        "table": {
          "headers": [
            "State",
            "Meaning"
          ],
          "rows": [
            [
              "Quote",
              "Estimate; no transaction submitted."
            ],
            [
              "Submitted",
              "A transaction hash exists; confirmation is pending."
            ],
            [
              "Source confirmed",
              "Origin transaction succeeded; cross-chain delivery may still be pending."
            ],
            [
              "Destination confirmed",
              "Verify destination receipt and provider outcome."
            ],
            [
              "Unknown or failed",
              "Investigate provider and explorer evidence before retrying."
            ]
          ]
        },
        "note": "Never automatically repeat a transfer solely because a status request timed out."
      }
    ]
  }

];

export function docsHref(slug: string) { return slug ? `/docs/${slug}` : '/docs'; }
export function findDocsPage(slug: string) { return docsPages.find(page => page.slug === slug); }

export const docsIndex = docsPages.map(page => ({
  href: docsHref(page.slug), title: page.title, group: page.group, description: page.description,
  searchText: [page.title, page.description, page.intro, ...page.sections.flatMap(section => [section.title, ...(section.paragraphs ?? []), ...(section.bullets ?? []), ...(section.steps ?? []), ...(section.diagram ?? [])])].filter(Boolean).join(' '),
  sections: [...(page.slug === 'status' ? [{ id: 'current-checks', title: 'Current checks' }] : []), ...page.sections.map(section => ({ id: section.id, title: section.title }))],
}));

export type DocsIndexItem = (typeof docsIndex)[number];
