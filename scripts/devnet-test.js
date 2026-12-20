// End-to-end test on Solana devnet with a FAKE token (no real money).
//   node scripts/devnet-test.js setup               -> creates a test wallet and a fake CBB token
//   node scripts/devnet-test.js burn <URL> <nbr>    -> burns <nbr> tokens and calls your deployed server
const fs = require('fs'), path = require('path');
const { Connection, Keypair, LAMPORTS_PER_SOL, PublicKey, SystemProgram, Transaction, sendAndConfirmTransaction } = require('@solana/web3.js');
const { createMint, getOrCreateAssociatedTokenAccount, mintTo, burnChecked, transfer } = require('@solana/spl-token');
const FILE = path.join(__dirname, 'devnet-state.json');
const RPC = 'https://api.devnet.solana.com';
const conn = new Connection(RPC, 'confirmed');
const load = () => JSON.parse(fs.readFileSync(FILE, 'utf8'));
const kp = (a) => Keypair.fromSecretKey(Uint8Array.from(a));
async function post(url, body) { const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }); return { status: r.status, body: await r.json() }; }
(async () => {
  const [cmd, a1, a2] = process.argv.slice(2);
  if (cmd === 'setup') {
    // reuses the wallet already created (otherwise a new empty wallet would be made at each try)
    const w = fs.existsSync(FILE) ? kp(load().secret) : Keypair.generate();
    fs.writeFileSync(FILE, JSON.stringify({ secret: Array.from(w.secretKey) }));
    console.log('Test wallet:', w.publicKey.toBase58());
    let bal = await conn.getBalance(w.publicKey);
    if (bal < 0.02 * LAMPORTS_PER_SOL) {
      try { const sg = await conn.requestAirdrop(w.publicKey, 1 * LAMPORTS_PER_SOL); await conn.confirmTransaction(sg, 'confirmed'); }
      catch (e) { /* faucet limited, the balance is checked right after */ }
      bal = await conn.getBalance(w.publicKey);
    }
    console.log('Balance seen by the script:', bal / LAMPORTS_PER_SOL, 'SOL');
    if (bal < 0.02 * LAMPORTS_PER_SOL) {
      console.log('Balance too low. Get devnet SOL from a faucet, send it to the address above, then run the same command again.');
      process.exit(1);
    }
    const mint = await createMint(conn, w, w.publicKey, null, 6);
    const ata = await getOrCreateAssociatedTokenAccount(conn, w, mint, w.publicKey);
    await mintTo(conn, w, mint, ata.address, w, 1000n * 1000000n);
    fs.writeFileSync(FILE, JSON.stringify({ secret: Array.from(w.secretKey), mint: mint.toBase58() }));
    console.log('Fake CBB token:', mint.toBase58(), '(1000 tokens, 6 decimals)');
    console.log('Set CBB_MINT = this address in Vercel.');
  } else if (cmd === 'burn') {
    const st = load(), w = kp(st.secret), mint = new (require('@solana/web3.js').PublicKey)(st.mint);
    const ata = await getOrCreateAssociatedTokenAccount(conn, w, mint, w.publicKey);
    const raw = BigInt(Math.round(Number(a2) * 1e6));
    const sig = await burnChecked(conn, w, ata.address, mint, w, raw, 6);
    console.log('Burn sent:', sig);
    const r1 = await post(a1 + '/api/verify-burn', { signature: sig, player: w.publicKey.toBase58() });
    console.log('verify-burn :', r1.status, JSON.stringify(r1.body));
    const r2 = await post(a1 + '/api/verify-burn', { signature: sig, player: w.publicKey.toBase58() });
    console.log('replay (must be refused, 409):', r2.status, JSON.stringify(r2.body));
    if (r1.body.token) {
      const r3 = await post(a1 + '/api/score', { token: r1.body.token, tag: 'Test#0001', score: 1234, level: 12 });
      console.log('score :', r3.status, JSON.stringify(r3.body));
    }
    const lb = await (await fetch(a1 + '/api/leaderboard')).json();
    console.log('leaderboard:', JSON.stringify(lb));
  } else if (cmd === 'send') {
    // sends fake tokens (and a little test SOL for fees) to your Phantom wallet
    const st = load(), w = kp(st.secret), mint = new PublicKey(st.mint), to = new PublicKey(a1);
    const from = await getOrCreateAssociatedTokenAccount(conn, w, mint, w.publicKey);
    const dest = await getOrCreateAssociatedTokenAccount(conn, w, mint, to);
    await transfer(conn, w, from.address, dest.address, w, BigInt(Math.round(Number(a2 || 100) * 1e6)));
    await sendAndConfirmTransaction(conn, new Transaction().add(SystemProgram.transfer({ fromPubkey: w.publicKey, toPubkey: to, lamports: Math.round(0.008 * LAMPORTS_PER_SOL) })), [w]);
    console.log('Sent:', a2 || 100, 'fake CBB and 0.008 test SOL to', a1);
  } else console.log('Usage: setup | burn <URL> <number of tokens> | send <Phantom address> <number of tokens>');
})().catch((e) => { console.error('Error:', e.message); process.exit(1); });
