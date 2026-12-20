// GET -> how many CBB for one game (= 0.05 EUR) + a signed quote valid for 5 minutes.
const { cfg, makeQuote, handle } = require('../lib/common');
const { gamePrice } = require('../lib/price');
module.exports = handle(async (req, res) => {
  const c = cfg();
  if (!c.mint || !c.secret) return res.status(500).json({ ok: false, error: 'missing config' });
  try {
    const g = await gamePrice({ mint: c.mint, decimals: c.decimals, gameEur: c.gameEur });
    res.json({ ok: true, eur: c.gameEur, tokens: g.tokens, raw: g.unitRaw.toString(), eurPerToken: g.eurPerToken, quote: makeQuote(c.secret, g.unitRaw.toString()) });
  } catch (e) { res.status(503).json({ ok: false, error: 'price unavailable' }); }
});
