// Checks that a Solana transaction contains a real burn of the CBB token, big enough, signed by the player.
async function rpc(url, method, params) {
  const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) });
  const j = await r.json();
  if (j.error) throw new Error(j.error.message);
  return j.result;
}
async function checkBurn({ rpcUrl, mint, priceRaw, maxAgeS, signature, player }) {
  if (!/^[1-9A-HJ-NP-Za-km-z]{64,90}$/.test(signature)) return { ok: false, error: 'invalid signature' };
  if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(player)) return { ok: false, error: 'invalid wallet' };
  const tx = await rpc(rpcUrl, 'getTransaction', [signature, { encoding: 'jsonParsed', commitment: 'confirmed', maxSupportedTransactionVersion: 0 }]);
  if (!tx) return { ok: false, error: 'transaction not found (wait a few seconds)' };
  if (tx.meta && tx.meta.err) return { ok: false, error: 'transaction failed' };
  if (tx.blockTime && Date.now() / 1000 - tx.blockTime > maxAgeS) return { ok: false, error: 'transaction too old' };
  const keys = tx.transaction.message.accountKeys;
  const signers = keys.filter((k) => k.signer).map((k) => k.pubkey);
  if (!signers.includes(player)) return { ok: false, error: 'the wallet did not sign' };
  const ixs = [...tx.transaction.message.instructions, ...(tx.meta.innerInstructions || []).flatMap((i) => i.instructions)];
  let total = 0n;
  for (const ix of ixs) {
    const p = ix.parsed;
    if ((ix.program !== 'spl-token' && ix.program !== 'spl-token-2022') || !p || (p.type !== 'burn' && p.type !== 'burnChecked')) continue;
    const i = p.info;
    if (i.mint !== mint) continue;
    // the burn authority must be the player (or the account owner, who signed)
    if (i.authority !== player && !(i.multisigAuthority && signers.includes(player))) continue;
    total += BigInt(p.type === 'burn' ? i.amount : i.tokenAmount.amount);
  }
  if (total <= 0n) return { ok: false, error: 'no burn of this token found' };   // any amount counts for the Burn tab; below one game it gives no game
  return { ok: true, burned: total.toString(), games: Number(total / priceRaw) };
}
module.exports = { checkBurn };
