// Upstash Redis over REST (free tier, connected from Vercel > Storage). No dependencies.
const pick = (re, no) => { const k = Object.keys(process.env).find((n) => re.test(n) && !(no && no.test(n))); return k ? process.env[k] : undefined; };
const U = () => process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL || pick(/REST(_API)?_URL$/);
const T = () => process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN || pick(/REST(_API)?_TOKEN$/, /READ_ONLY/);
async function cmd(...a) {
  if (!U() || !T()) throw new Error('Redis database not connected (Upstash variables missing)');
  const r = await fetch(U(), { method: 'POST', headers: { Authorization: 'Bearer ' + T() }, body: JSON.stringify(a.map(String)) });
  const j = await r.json();
  if (j.error) throw new Error(j.error);
  return j.result;
}
module.exports = { cmd };
