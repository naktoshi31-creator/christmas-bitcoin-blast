// GET -> public settings read by the game (token address, decimals, network).
const { cfg, handle } = require('../lib/common');
module.exports = handle(async (req, res) => {
  const c = cfg();
  if (!c.mint) return res.status(500).json({ ok: false, error: 'missing config' });
  res.json({ ok: true, mint: c.mint, decimals: c.decimals, rpc: c.rpc, cluster: /devnet/i.test(c.rpc) ? 'devnet' : 'mainnet-beta', gameEur: c.gameEur });
});
