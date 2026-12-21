// GET -> public settings read by the game (token address, decimals, network).
const { cfg, handle } = require('../lib/common');
const LEGACY = 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA';
let cache = null;   // { mint, program, decimals } read once from the blockchain: legacy SPL Token or Token-2022 (pump.fun uses Token-2022 for new tokens)
async function mintInfo(c) {
  if (cache && cache.mint === c.mint) return cache;
  try {
    const r = await fetch(c.rpc, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'getAccountInfo', params: [c.mint, { encoding: 'jsonParsed', commitment: 'confirmed' }] }) });
    const j = await r.json(); const v = j.result && j.result.value;
    if (v && v.owner) {
      const dec = v.data && v.data.parsed && v.data.parsed.info && v.data.parsed.info.decimals;
      cache = { mint: c.mint, program: v.owner, decimals: Number.isInteger(dec) ? dec : c.decimals };
      return cache;
    }
  } catch (e) {}
  return { mint: c.mint, program: LEGACY, decimals: c.decimals };   // not cached: tried again at the next call
}
module.exports = handle(async (req, res) => {
  const c = cfg();
  if (!c.mint) return res.status(500).json({ ok: false, error: 'missing config' });
  const m = await mintInfo(c);
  res.json({ ok: true, mint: c.mint, decimals: m.decimals, tokenProgram: m.program, cluster: /devnet/i.test(c.rpc) ? 'devnet' : 'mainnet-beta', gameUsd: c.gameUsd });
});
