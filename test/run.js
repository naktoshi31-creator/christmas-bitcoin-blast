// Tests with a fake blockchain and a fake Redis: no network needed.
const assert = require('assert');
const { checkBurn } = require('../lib/verify');
const { makeToken, readToken, makeQuote, readQuote } = require('../lib/common');
const MINT = 'So11111111111111111111111111111111111111112', P = 'PLAYERwa11et1111111111111111111111111111111';
const tx = (over = {}) => ({ blockTime: Math.floor(Date.now() / 1000), meta: { err: null, innerInstructions: [] },
  transaction: { message: { accountKeys: [{ pubkey: P, signer: true }], instructions: [{ program: 'spl-token', parsed: { type: 'burnChecked', info: { mint: MINT, authority: P, tokenAmount: { amount: '2380000' } } } }] } }, ...over });
let cur;
global.fetch = async () => ({ json: async () => ({ result: cur }) });
const SIG = '5'.repeat(88);
const run = (o = {}) => checkBurn({ rpcUrl: 'x', mint: MINT, priceRaw: 2380000n, maxAgeS: 600, signature: SIG, player: P, ...o });
(async () => {
  cur = tx(); assert.equal((await run()).ok, true, 'valid burn');
  cur = tx(); { const r = await run({ priceRaw: 2380001n }); assert.equal(r.ok, true, 'smaller than one game still counts'); assert.equal(r.games, 0, 'but gives no game'); }
  cur = tx(); assert.equal((await run({ mint: 'So22222222222222222222222222222222222222222' })).ok, false, 'wrong token');
  cur = tx(); assert.equal((await run({ player: 'OTHER1111111111111111111111111111111111111' })).ok, false, 'other wallet');
  cur = tx({ meta: { err: {}, innerInstructions: [] } }); assert.equal((await run()).ok, false, 'failed tx');
  cur = tx({ blockTime: 1 }); assert.equal((await run()).ok, false, 'tx too old');
  cur = null; assert.equal((await run()).ok, false, 'not found');
  cur = tx(); let r = await run({ priceRaw: 100000n }); assert.equal(r.games, 23, 'no cap');
  cur = tx(); r = await run({ priceRaw: 1190000n }); assert.equal(r.games, 2, '2 games for 2 x the price');
  const t = makeToken('s', 'abc'); assert.equal(readToken('s', t), 'abc'); assert.equal(readToken('other', t), null); assert.equal(readToken('s', t + 'x'), null);
  const q = makeQuote('s', '2380000'); assert.equal(readQuote('s', q), 2380000n); assert.equal(readQuote('x', q), null); assert.equal(readQuote('s', '9' + q), null);
  console.log('All tests pass');
})();
