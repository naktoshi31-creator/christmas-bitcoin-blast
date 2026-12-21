// POST {signature, player} -> {ok, token}. A signature can be used only once (SET NX in Redis).
const { cfg, makeToken, readQuote, handle } = require('../lib/common');
const { gamePrice } = require('../lib/price');
const { checkBurn } = require('../lib/verify');
const { cmd } = require('../lib/redis');
module.exports = handle(async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ ok: false });
  const c = cfg();
  if (!c.mint || !c.secret) return res.status(500).json({ ok: false, error: 'missing config' });
  const { signature, player, quote } = req.body || {};
  // price per game: the player's quote if still valid, otherwise the current price with a 5% margin
  let unit = readQuote(c.secret, quote);
  if (!unit) { const g = await gamePrice({ mint: c.mint, decimals: c.decimals, gameUsd: c.gameUsd }); unit = g.unitRaw * 95n / 100n; }
  const r = await checkBurn({ rpcUrl: c.rpc, mint: c.mint, priceRaw: unit, maxAgeS: c.maxAgeS, signature: String(signature || ''), player: String(player || '') });
  if (!r.ok) return res.status(400).json(r);
  const fresh = await cmd('SET', 'burn:' + signature, '1', 'NX');
  if (!fresh) return res.status(409).json({ ok: false, error: 'signature already used' });
  if (r.games > 0) await cmd('SET', 'plays:' + signature, r.games, 'EX', '86400');   // one game per price unit burned, no limit; a smaller burn only counts in the totals
  await cmd('INCRBY', 'stats:burned', r.burned);
  await cmd('ZINCRBY', 'burners', r.burned, String(player));   // total burned per wallet, for the top burners tab
  if (r.games > 0) await cmd('INCR', 'stats:games');
  res.json({ ok: true, games: r.games, token: r.games > 0 ? makeToken(c.secret, signature) : null });
});
