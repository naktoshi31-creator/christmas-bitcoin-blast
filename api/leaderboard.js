// GET -> world top 10 + burn counters (the real figure can always be read on the blockchain).
const { handle, cfg } = require('../lib/common');
const short = (a) => String(a).slice(0, 4) + '…' + String(a).slice(-4);
const { cmd } = require('../lib/redis');
module.exports = handle(async (req, res) => {
  const raw = await cmd('ZREVRANGE', 'lb', 0, 9, 'WITHSCORES');
  const top = [];
  for (let i = 0; i < raw.length; i += 2) { const [tag, level] = raw[i].split('|'); top.push({ tag, level: Number(level), score: Number(raw[i + 1]) }); }
  const rb = await cmd('ZREVRANGE', 'burners', 0, 9, 'WITHSCORES');
  const burners = [];
  for (let i = 0; i < rb.length; i += 2) burners.push({ wallet: short(rb[i]), raw: String(Math.round(Number(rb[i + 1]))) });
  const burned = (await cmd('GET', 'stats:burned')) || '0';
  const games = Number((await cmd('GET', 'stats:games')) || 0);
  // real supply read from the blockchain (kept 20 s in memory); if it fails, the site falls back to its own burn counter
  let supply = null;
  try {
    const c = cfg();
    if (c.mint) {
      if (!global.__supply || Date.now() - global.__supply.t > 20e3 || global.__supply.mint !== c.mint) {
        const r = await fetch(c.rpc, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'getTokenSupply', params: [c.mint, { commitment: 'confirmed' }] }) });
        const j = await r.json(); const v = j.result && j.result.value;
        if (v && /^\d+$/.test(String(v.amount))) global.__supply = { t: Date.now(), mint: c.mint, amount: String(v.amount), decimals: v.decimals };
      }
      if (global.__supply && global.__supply.mint === c.mint) supply = { amount: global.__supply.amount, decimals: global.__supply.decimals };
    }
  } catch (e) {}
  res.json({ ok: true, top, burners, burned, games, supply });
});
