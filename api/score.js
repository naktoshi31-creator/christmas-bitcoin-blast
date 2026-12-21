// POST {token, tag, score, level} -> records the score of a paid game (one game is used up).
const { cfg, readToken, handle } = require('../lib/common');
const { cmd } = require('../lib/redis');
module.exports = handle(async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ ok: false });
  const c = cfg();
  const { token, tag, score, level } = req.body || {};
  const sig = readToken(c.secret, token);
  if (!sig) return res.status(401).json({ ok: false, error: 'invalid token' });
  // Plausibility checks, before a game is used up (scores come from the browser, so they are only filtered).
  const s0 = Math.floor(Number(score)), l0 = Math.floor(Number(level));
  const minHits = (l0 - 1) * 5, maxHits = minHits + 4;      // one level per 5 hits
  if (!(l0 >= 1 && l0 <= 120) || !(s0 >= minHits * 10 && s0 <= maxHits * 130))
    return res.status(400).json({ ok: false, error: 'impossible score' });
  const prev = Number(await cmd('GET', 'lastsub:' + sig)) || (Number(String(token).split('.')[1]) - 3600e3);   // last score, or start of the token
  if (Date.now() - prev < minHits * 600) return res.status(400).json({ ok: false, error: 'too fast' });
  const left = await cmd('DECR', 'plays:' + sig);   // one game used per score sent
  if (left === null || left < 0) return res.status(409).json({ ok: false, error: 'no games left on this payment' });
  const s = Math.floor(Number(score)), l = Math.floor(Number(level));
  if (!(s >= 0 && s <= 1e6) || !(l >= 1 && l <= 300)) return res.status(400).json({ ok: false, error: 'invalid score' });
  const name = String(tag || 'Player#0000').replace(/[^\p{L}\p{N}_#-]/gu, '').slice(0, 20) || 'Player#0000';
  // keeps only the best score of each gamer tag
  await cmd('SET', 'lastsub:' + sig, String(Date.now()), 'EX', 7200);
  await cmd('ZADD', 'lb', 'GT', s, name + '|' + l);
  res.json({ ok: true });
});
