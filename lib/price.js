// Live price: how many CBB are worth GAME_EUR (0.05 EUR by default), read from DexScreener.
const { cmd } = require('./redis');
async function j(url) { const r = await fetch(url); if (!r.ok) throw new Error('http ' + r.status); return r.json(); }
async function eurPerCbb(mint) {
  const d = await j('https://api.dexscreener.com/latest/dex/tokens/' + mint);
  const pairs = (d.pairs || []).filter((p) => p.chainId === 'solana' && p.priceUsd && p.liquidity && p.liquidity.usd > 0);
  if (!pairs.length) throw new Error('no market for this token');
  pairs.sort((a, b) => b.liquidity.usd - a.liquidity.usd);
  const usd = Number(pairs[0].priceUsd);
  const fx = await j('https://api.frankfurter.app/latest?from=USD&to=EUR');
  return usd * fx.rates.EUR;
}
// returns { unitRaw: BigInt, tokens: number, eurPerToken }; cached for 30 s
async function gamePrice({ mint, decimals, gameEur }) {
  // devnet: no market, so the price is set by hand (PRICE_RAW_OVERRIDE, in raw units)
  if (process.env.PRICE_RAW_OVERRIDE) { const u = BigInt(process.env.PRICE_RAW_OVERRIDE); return { unitRaw: u, tokens: Number(u) / 10 ** decimals, eurPerToken: gameEur / (Number(u) / 10 ** decimals) }; }
  let hit = null;
  try { hit = await cmd('GET', 'price:cache'); } catch (e) {}
  let eur;
  if (hit) eur = Number(hit);
  else { eur = await eurPerCbb(mint); try { await cmd('SET', 'price:cache', eur, 'EX', '30'); } catch (e) {} }
  if (!(eur > 0)) throw new Error('invalid price');
  const tokens = gameEur / eur;
  const unitRaw = BigInt(Math.ceil(tokens * 10 ** decimals));
  return { unitRaw, tokens, eurPerToken: eur };
}
module.exports = { gamePrice };
