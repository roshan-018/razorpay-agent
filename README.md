# Hardware Assistant · Razorpay Agent

Next.js App Router, React, Tailwind, NextAuth JWT sessions, MongoDB and Razorpay Standard Checkout. Test mode only. No dispatch or live fund collection.

## Run locally

Use Node 22 and npm. Start MongoDB locally, install with `npm ci`, then run `npm run dev`. Open http://localhost:3000. The local default database is razorpay_agent on 127.0.0.1:27017. Set server variables in an ignored .env.local and restart after edits.

| Variable | Purpose |
| --- | --- |
| NEXTAUTH_SECRET | Strong stable secret for signed-in sessions |
| NEXTAUTH_URL | http://localhost:3000 locally, https://razorpay-agent.vercel.app in production |
| GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET | Google web OAuth. Legacy CLIENT_SECRET_ID and CLIENT_SECRET also work. Guest access works independently. |
| MONGODB_URI | Atlas connection string required on Vercel. Grant access to the app database and allow connections from the deployment. |
| MONGODB_DB | Optional database override, defaults to razorpay_agent |
| GEMINI_API_KEY | Preferred tool provider. GEMINI_MODEL defaults to gemini-3.1-flash-lite. |
| GROQ_API_KEY | Alternative when Gemini key is absent. GROQ_MODEL defaults to llama-3.3-70b-versatile. |
| RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET | Matching test keys only. Use an rzp_test_ key ID and enable automatic capture in the test dashboard. |

Register both exact Google OAuth redirect URIs in the Google web client.

- http://localhost:3000/api/auth/callback/google
- https://razorpay-agent.vercel.app/api/auth/callback/google

On the existing Vercel project, retain existing variables, compare names above and configure missing values for the correct environment. Never prefix secrets with NEXT_PUBLIC_. Use a matching URL and OAuth callback for any separate preview. Run npm run build before deploying. Publish only after local approval.

## Demo walkthrough

1. Ask “Mujhe concrete wall mein drilling karni hai. Budget 3000 hai.” Then “Pehla wala dikhao”, “Iski delivery 360003 par available hai?” and “Purchase karna hai”.
2. Open Agent Activity to inspect the validated calls. The server accepts the last 16 turns and displayed product IDs. Up to three provider rounds and six tool calls run per request. Only catalog records and deterministic server text reach the UI. Local fallback is labeled. Chat text is sent to the configured model, so keep credentials and payment details out of chat.
3. Choose Review purchase. Sign in with a private guest or Google. The tab stores the last 40 messages and review selection through login. Each guest sign-in creates a separate identity. Signing out ends access to guest orders.
4. Review one item. The demo automatically applies the listed discount cap, charges ₹40/kg with a 1 kg minimum and adds ₹100 for express. Local service area is 360001–360005. Stock represents a static demo inventory.
5. Explicit confirmation calls POST /api/orders. A unique active reservation per user, product, PIN and delivery speed prevents parallel orders for the same quote. Retries reuse the existing Razorpay order. Mongo stores the price snapshot and owner. The callback verifies the SDK signature against the stored order ID. A server fetch must confirm captured status, INR, matching amount and order before paid status and invoice access.
6. My Transactions provides owner-scoped history, status refresh, retries and test PDF downloads. Use Check status after an interrupted callback. This MVP reconciles payments on demand without a background webhook.

## Verification

With local Chrome and the dev server running, use Node 22.

- `node tests/store.cjs` checks mobile and desktop views, anonymous restriction, catalog filters, guest login, selection restore and rejection of client prices.
- `node tests/isolation.cjs` requires the default local database. It inserts and removes one pending fixture for two-session access tests. It also tests invalid signatures, logout, pricing, stock, delivery and the PDF renderer in memory.
- `node tests/store.cjs --test-order` attempts a real Razorpay test order, reuse, checkout launch, cancellation and status checks. Inspect the reported gateway response. It does not complete a payment.
- For end-to-end verification use Razorpay's test checkout, complete an approved test payment and check the invoice amount, then try cancellation and failure with separate orders. Confirm the second guest cannot retrieve the first invoice.
- `npm run build` checks the production bundle.