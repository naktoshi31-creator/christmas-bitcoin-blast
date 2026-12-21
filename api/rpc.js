// POST -> forwards a few safe Solana RPC calls from the browser to the server's own RPC (SOLANA_RPC), so the RPC address/key stays private
// and the public RPC does not refuse browser requests. Only the calls needed to burn are allowed.
const { cfg, handle } = require('../lib/common');
const ALLOWED = new Set(['getLatestBlockhash', 'sendTransaction', 'getSignatureStatuses', 'getBlockHeight']);
module.exports = handle(async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'POST only' });
  let b = req.body; if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) { b = null; } }
  if (!b || typeof b !== 'object' || Array.isArray(b) || !ALLOWED.has(b.method) || !Array.isArray(b.params || [])) {
    return res.status(400).json({ jsonrpc: '2.0', id: (b && b.id) || null, error: { code: -32601, message: 'method not allowed' } });
  }
  if (JSON.stringify(b).length > 4000) return res.status(413).json({ ok: false, error: 'too big' });
  const r = await fetch(cfg().rpc, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: b.id || 1, method: b.method, params: b.params || [] }) });
  const text = await r.text();
  res.status(r.ok ? 200 : 502).setHeader('content-type', 'application/json').send(text);
});
