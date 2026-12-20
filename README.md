# Christmas Bitcoin Blast (CBB)

Open-source code of the game site: a static game page (`public/index.html`) and a small server (`api/`, Vercel serverless functions) that checks token burns on Solana, keeps the world leaderboard in Upstash Redis, and reads the CBB price.

## Run your own copy
1. Deploy this folder to Vercel (`npx vercel --prod`).
2. Connect an Upstash Redis database to the project (Vercel > Storage).
3. Set these environment variables: `CBB_MINT` (the CBB token address), `SESSION_SECRET` (a long random text you keep private), `SOLANA_RPC` (a Solana RPC address), `GAME_EUR` (default 0.05), `CBB_DECIMALS` (6).
4. For tests on devnet only: `PRICE_RAW_OVERRIDE` fixes the price, and `scripts/devnet-test.js` creates a fake token.

Never publish your keys, your `SESSION_SECRET` or `scripts/devnet-state.json`.

Always check the official token address before you burn anything: copies of this code can be run by anyone, with other tokens.

Licence: MIT. Run `npm test` for the unit tests.
