const crypto = require('crypto');
const cfg = () => ({
  rpc: process.env.SOLANA_RPC || 'https://api.devnet.solana.com',   // mainnet: https://api.mainnet-beta.solana.com or any Solana RPC provider
  mint: process.env.CBB_MINT || process.env.NBB_MINT,                   // CBB token address
  decimals: Number(process.env.CBB_DECIMALS || process.env.NBB_DECIMALS || 6), // 6 for pump.fun
  gameUsd: Number(process.env.GAME_USD || 0.055),                     // minimum value of one game, in US dollars
  secret: process.env.SESSION_SECRET,
  maxAgeS: Number(process.env.MAX_TX_AGE_S || 600),
});
const sign = (s, p) => crypto.createHmac('sha256', s).update(p).digest('hex');
function makeToken(secret, sig) { const exp = Date.now() + 3600e3; const p = sig + '.' + exp; return p + '.' + sign(secret, p); }
function readToken(secret, t) {
  const [sig, exp, mac] = String(t || '').split('.');
  if (!sig || !exp || !mac) return null;
  const good = sign(secret, sig + '.' + exp);
  if (mac.length !== good.length || !crypto.timingSafeEqual(Buffer.from(mac), Buffer.from(good))) return null;
  if (Date.now() > Number(exp)) return null;
  return sig;
}
// Signed quote: the price per game is frozen for 5 minutes so the player is not surprised by price moves.
function makeQuote(secret, raw) { const p = raw + '.' + (Date.now() + 300e3); return p + '.' + sign(secret, 'q' + p); }
function readQuote(secret, q) {
  const [raw, exp, mac] = String(q || '').split('.');
  if (!raw || !exp || !mac || !/^\d+$/.test(raw)) return null;
  const good = sign(secret, 'q' + raw + '.' + exp);
  if (mac.length !== good.length || !crypto.timingSafeEqual(Buffer.from(mac), Buffer.from(good)) || Date.now() > Number(exp)) return null;
  return BigInt(raw);
}
const handle = (fn) => async (req, res) => {
  if (req.method === 'OPTIONS') return res.status(204).end();
  try { await fn(req, res); } catch (e) { console.error(e); res.status(500).json({ ok: false, error: 'server' }); }
};
module.exports = { cfg, makeToken, readToken, makeQuote, readQuote, handle };
