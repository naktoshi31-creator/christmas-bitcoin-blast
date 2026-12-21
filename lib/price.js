// Live price: how many CBB are worth GAME_USD (0.055 USD by default), read from DexScreener.
const { cmd } = require('./redis');
async function j(url) { const r = await fetch(url); if (!r.ok) throw new Error('http ' + r.status); return r.json(); }
async function usdPerCbb(mint) {
  const d = await j('https://api.dexscreener.com/latest/dex/tokens/' + mint);
  const pairs = (d.pairs || []).filter((p) => p.chainId === 'solana' && Number(p.priceUsd) > 0);   // a pump.fun bonding-curve pair can come without a 'liquidity' field
  if (!pairs.length) throw new Error('no market for this token');
  const liq = (p) => (p.liquidity && Number(p.liquidity.usd)) || 0;
  pairs.sort((a, b) => liq(b) - liq(a));
  return Number(pairs[0].priceUsd);
}
// returns { unitRaw: BigInt, tokens: number, usdPerToken }; cached for 30 s
async function gamePrice({ mint, decimals, gameUsd }) {
  // devnet: no market, so the price is set by hand (PRICE_RAW_OVERRIDE, in raw units)
  if (process.env.PRICE_RAW_OVERRIDE) {
    const u = BigInt(process.env.PRICE_RAW_OVERRIDE); const tk = Number(u) / 10 ** decimals;
    return { unitRaw: u, tokens: tk, usdPerToken: gameUsd / tk };
  }
  let hit = null;
  try { hit = await cmd('GET', 'price:usd'); } catch (e) {}
  let usd;
  if (hit && Number(hit) > 0) usd = Number(hit);
  else { usd = await usdPerCbb(mint); try { await cmd('SET', 'price:usd', usd, 'EX', '30'); } catch (e) {} }
  if (!(usd > 0)) throw new Error('invalid price');
  const tokens = gameUsd / usd;
  const unitRaw = BigInt(Math.ceil(tokens * 10 ** decimals));
  return { unitRaw, tokens, usdPerToken: usd };
}
module.exports = { gamePrice };
