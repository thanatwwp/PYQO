# PYQO · Electric Obsidian Fintech

PYQO is a Next.js App Router application based on the eight supplied Stitch screens. The design system, original HTML and screenshots are in `design-reference/`. The reference archive contained full screens rather than the component sticker sheets named in its documentation.

The demo takes a shopping request, validates a multi-merchant proposal from n8n and lets the buyer review the fee before approval. The verified cart contains an Apple Store USB-C adapter and an Aesop hand balm for **142.02 USDC** including the **0.02 USDC** demo fee. Sepolia mode connects to the recorded PYQO testnet contract.


## Live demo for judges

### Let Dot fill a paper order

The paper desk supports stocks (NVDA, AAPL, MSFT, AMZN, GOOGL, TSLA, META, AMD), commodities (gold by the gram, silver by the troy ounce, WTI crude oil by the barrel, copper by the pound), and crypto (BTC, ETH, SOL, BNB, XRP, ADA, DOGE). Select an instrument in Dot to see its fixed fictional quote, or enter a command such as **Buy 1 Microsoft share**, **Buy 2 grams of gold**, or **Buy 1 Bitcoin**. Try **Buy $0.01 of Bitcoin** or **Buy 0.001 NVDA shares**. The paper ticket accepts an asset quantity (up to 5 units, 8 decimal places) or a USDC budget (6 decimal places). Budget orders round quantity down to fit. Settlement rounds up to the nearest 0.000001 paper USDC. All instruments draw on one paper cash balance.

Open [Dot](https://pyqo.vercel.app/dot) and type **Buy 1 NVIDIA stock**. A fresh browser starts with 1,000.00 paper USDC. Dot fills one NVDA share at a fixed demo quote of 100.00 and shows the remaining 900.00. Open **View fill receipt** and **View paper holdings**. Activity also records the fill. This works in both Demo and Sepolia mode using a browser-local paper account.

For the live AI demonstration, verify your PYQO reviewer token in Settings first. **Dot via n8n · Paper desk** means the hosted model selected the symbol and quantity and PYQO checked them before filling. **Dot · Local paper desk** identifies the local command handler. Paper positions are simulated and have no brokerage or blockchain settlement.

**[Open PYQO on Vercel](https://pyqo.vercel.app/)** · [Start in Dot AI](https://pyqo.vercel.app/dot) · [Open checkout directly](https://pyqo.vercel.app/checkout)

The preset cart works in **Demo** mode without a wallet or access token. Demo approval and settlement are simulated.

1. Open [Dot AI](https://pyqo.vercel.app/dot) in a fresh browser tab and confirm the app shows the **Demo** badge. If you have changed the demo cart in this browser, go to **Profile & Settings → Reset Demo Data** and confirm the reset before returning to Dot AI.
2. Under **Combined Order Preview**, confirm there is one **70W USB-C GaN Adapter** from Apple Store and one **Resurrection Hand Balm** from Aesop. Click **Review checkout**.
3. Check the two merchants and the fee in **Payment Confirmation**.

   | Demo cart | Amount |
   | --- | ---: |
   | Apple Store · 70W USB-C GaN Adapter | 99.00 USDC |
   | Aesop · Resurrection Hand Balm | 43.00 USDC |
   | Demo fee | 0.02 USDC |
   | **Total settlement** | **142.02 USDC** |

4. To see the full simulated flow, click **Approve demo order**, then **Execute demo settlement**. Open **View Activity** to see the receipt.

### Optional live Dot test

Dot chat can compare the built-in catalog, propose a cart and open order tracking without a token. In Sepolia mode, try **Compare chargers** or **Find a two-store cart**. For a model-generated reply, use the optional reviewer token below.

If the team shared a reviewer access token with you privately, save it under **Profile & Settings → Integration access → Demo access token**. In [Dot AI](https://pyqo.vercel.app/dot), send this prompt:

> Propose a cart with one USB-C wall charger and one hand balm from two different stores under 150 USDC including the fee. Please include both items.

The response is labeled **Dot via n8n**. Click **Use this cart**, then **Review checkout**, and check for **142.02 USDC**. The standard demo above is available to every reviewer.

## Run locally

Use Node.js 22 or newer. Run these commands inside the PYQO folder.

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). Start with [onboarding](http://localhost:3000/onboarding), or use Home directly. The application starts with demo data. Theme, demo state and receipts persist in the current browser. Use Profile & Settings to reset the demo.

To rehearse shopping, open Dot AI, review the two-merchant cart, approve the order, then execute it. Activity shows the receipt. In PYQO Key, pause the agent or block a merchant and try the checkout again to see how the guardrails work. The demo portfolio, watchlist, allocations, product prices and shipping statuses are simulated. Receive QR supports any browser with canvas. Camera scanning requires a secure context and permission. Image upload and manual address entry are also available.

## Sepolia integration

Open the [Sepolia checkout pilot](https://pyqo.vercel.app/pilot) to try a two-merchant order for **3.00 test USDC**. The pilot uses fictional merchants and a fixed catalog. Network fees are paid separately in Sepolia ETH.

1. Connect MetaMask with an owner wallet on Ethereum Sepolia. Fund it with Sepolia ETH and get test USDC from the [Circle Faucet](https://faucet.circle.com/). Refresh the checklist after funding.
2. Deposit the amount shown by PYQO. MetaMask may ask for a token allowance confirmation before the deposit.
3. Configure a spending policy with a second test wallet address you control. Allowlist both displayed merchants. The checklist reads these settings from the contract.
4. Review and approve the 3.00 test USDC order in MetaMask. Open **Activity**, choose **Review execution**, and sign the execution separately.
5. Open the completed transaction in Activity to see the Sepolia receipt. Orders are tracked in the browser used for approval.

The 142.02 USDC shopping walkthrough above is a separate simulated demo.

Open the wallet control and connect MetaMask. The application uses viem, the supplied contract source and the previously recorded deployment.

| Network configuration | Value |
| --- | --- |
| Ethereum Sepolia chain ID | `11155111` |
| PYQO | `0xe965c5c766f18b17fcba54b31d986d8ba1b92112` |
| Test USDC | `0x1c7d4b196cb0c7b01d743fbc6116a902379c7238` |

The app checks the network and the deployment's `usdc()` value before operating. Fund the customer account with test USDC and Sepolia ETH, deposit, configure the authorized agent and allow both test merchants in PYQO Key. Their addresses are listed in the UI and `lib/catalog.js`. Load the sample in Dot AI, review the grouped recipients and sign the approval. The existing contract creates the order as part of approveOrder. Activity exposes a separate execution step for the owner or the configured demo agent, and cancellation for the owner. Policy edits invalidate approvals. The contract determines authorization at execution. Successful transactions include receipt links and gas fees. Activity and tracked orders reflect this browser's history. The demo investment never submits an on-chain order.

## OpenAI and n8n

Copy `.env.example` to `.env.local`. Set `OPENAI_API_KEY` and a Responses API model your project can access, then restart the app. `APP_ACCESS_TOKEN` protects the integration endpoints and is required in production. Enter only that access token in Profile & Settings. Open Dot AI and try “Find a USB-C charger and hand balm from different stores under 150 USDC.” GPT uses the active demo or Sepolia catalog. **Use this cart** copies the validated proposal into checkout for review. The contract recipients and prices come from the server catalog. Payment approval stays in the existing checkout flow. [OpenAI Structured Outputs documentation](https://developers.openai.com/api/docs/guides/structured-outputs).

Import `n8n/PYQO_OrderEvents.json`, configure the `x-pyqo-secret` Header Auth credential, and publish. Set `N8N_WEBHOOK_URL`, `N8N_WEBHOOK_SECRET` and a trusted `SEPOLIA_RPC_URL`. The server verifies successful receipts, contract, event, owner and order ID before forwarding. The workflow formats approved and executed notifications in n8n execution history. External notification delivery, live merchant fulfillment and background order indexing require additional service configuration. [n8n Webhook documentation](https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-base.webhook/).

The live demo routes Dot through the published Gemini-backed n8n workflow. Set `DOT_PROVIDER=n8n`, `N8N_DISCOVERY_URL` to your Production webhook URL, and `N8N_WEBHOOK_SECRET` to its `x-pyqo-secret` Header Auth value. The included `n8n/PYQO_CatalogDiscovery.json` is a deterministic alternative for catalog comparisons. Both workflows return `answer` and `items` (each item has `id` and `quantity`). PYQO checks the returned items against the active catalog and validates the budget before presenting the cart. [n8n Webhook documentation](https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-base.webhook/).

## Checks and Vercel

```sh
npm run lint
npm run typecheck
npm test
npm run build
```

Use this folder as the Vercel project root with the Next.js preset and Node.js 22 or newer. Set `DOT_PROVIDER`, `N8N_DISCOVERY_URL`, `N8N_WEBHOOK_SECRET`, and `APP_ACCESS_TOKEN` in the production environment. Reviewers use the app access token in **Profile & Settings → Integration access** to run live Dot requests. Share that token privately. [Vercel Next.js deployment documentation](https://vercel.com/docs/frameworks/full-stack/nextjs).

The project uses Next.js, TypeScript, CSS design tokens with Tailwind utilities, Lucide icons, Recharts, wagmi and viem. The local catalog, simulated shopping and simulated investments are usable with no API credentials. Sepolia signing and hosted OpenAI and n8n need their respective wallet, test funds and credentials.

The production frontend was checked in Chromium at 320, 430 and 1440 px across all eight screens. The browser run covered both themes, multi-merchant checkout, a blocked checkout, the receipt and receive QR. Automated tests used mocked responses for wallet rejection, reverted Sepolia receipts, OpenAI and n8n. Live wallet signing and hosted credentials were outside that verification.

