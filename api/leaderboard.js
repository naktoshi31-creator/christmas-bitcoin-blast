// GET -> world top 10 + burn counters (the real figure can always be read on the blockchain).
const { handle } = require('../lib/common');
const { cmd } = require('../lib/redis');
module.exports = handle(async (req, res) => {
  const raw = await cmd('ZREVRANGE', 'lb', 0, 9, 'WITHSCORES');
  const top = [];
  for (let i = 0; i < raw.length; i += 2) { const [tag, level] = raw[i].split('|'); top.push({ tag, level: Number(level), score: Number(raw[i + 1]) }); }
  const burned = (await cmd('GET', 'stats:burned')) || '0';
  const games = Number((await cmd('GET', 'stats:games')) || 0);
  res.json({ ok: true, top, burned, games });
});
