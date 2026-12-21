// POST {id} -> counts one unique visitor and marks it "online" (random id made by the browser, no IP, no name).
// GET -> { visitors: total different visitors, online: visitors seen in the last 2 minutes }.
const { handle } = require('../lib/common');
const { cmd } = require('../lib/redis');
module.exports = handle(async (req, res) => {
  const now = Date.now();
  if (req.method === 'POST') {
    let b = req.body; if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) { b = {}; } }
    const id = b && b.id;
    if (typeof id === 'string' && /^[a-z0-9]{16,40}$/.test(id)) {
      await cmd('PFADD', 'visitors', id);
      await cmd('ZADD', 'live', now, id);
      await cmd('ZREMRANGEBYSCORE', 'live', 0, now - 600e3);
    }
  }
  const n = Number(await cmd('PFCOUNT', 'visitors')) || 0;
  const on = Number(await cmd('ZCOUNT', 'live', now - 120e3, '+inf')) || 0;
  res.json({ ok: true, visitors: n, online: on });
});
