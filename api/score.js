// POST {token, tag, score, level} -> records the score of a paid game (one game is used up).
const { cfg, readToken, handle } = require('../lib/common');
const { cmd } = require('../lib/redis');
module.exports = handle(async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ ok: false });
  const c = cfg();
  const { token, tag, score, level } = req.body || {};
  const sig = readToken(c.secret, token);
  if (!sig) return res.status(401).json({ ok: false, error: 'invalid token' });
  const left = await cmd('DECR', 'plays:' + sig);   // one game used per score sent
  if (left === null || left < 0) return res.status(409).json({ ok: false, error: 'no games left on this payment' });
  const s = Math.floor(Number(score)), l = Math.floor(Number(level));
  if (!(s >= 0 && s <= 1e6) || !(l >= 1 && l <= 300)) return res.status(400).json({ ok: false, error: 'invalid score' });
  const name = String(tag || 'Player#0000').replace(/[^\p{L}\p{N}_#-]/gu, '').slice(0, 20) || 'Player#0000';
  // keeps only the best score of each gamer tag
  await cmd('ZADD', 'lb', 'GT', s, name + '|' + l);
  res.json({ ok: true });
});
