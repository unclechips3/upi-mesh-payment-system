# UPI Mesh

A Node.js payment simulator that sends an encrypted instruction through seven virtual phones. Two bridges can deliver the same payment concurrently. The test for success is one ledger entry and one debit.

**Virtual funds only.** This educational project simulates device communication on one computer. It has no bank, NPCI or Bluetooth integration. Login and PIN approval require connectivity. The sender can then queue a payment offline. Settlement requires a connected backend.

## Architecture

```mermaid
flowchart TD
    A[Sender] --- B[Aman]
    A --- C[Priya]
    B --- C
    B --- D[Kabir]
    C --- D
    C --- E[Neha]
    D --- F[Bridge A]
    E --- G[Bridge B]
    F --> H[Express settlement API]
    G --> H
    H --> I[(MongoDB)]
```

| Component | Implementation |
| --- | --- |
| Dashboard | HTML, CSS, JavaScript, SVG and Web Crypto |
| API | Node.js, Express, Mongoose |
| Authentication | Salted scrypt hashes, signed JWTs and account ownership checks |
| Packet | AES-256-GCM with a fresh key wrapped using RSA-OAEP and SHA-256 |
| Delivery | Breadth-first flooding, hop limit and per-device duplicate suppression |
| Settlement | Conditional debit, credit and ledger insert in one MongoDB transaction |

## Run locally

Use Node.js 24, npm, Bash and a dedicated MongoDB Atlas database or local replica set supporting transactions. Start in the repository root. Use fictional credentials throughout.

### 1. Configure a fresh checkout

```bash
npm ci
cp -n .env.example .env
chmod 600 .env
node -e 'console.log(require("node:crypto").randomBytes(32).toString("hex"))'
```

Edit .env locally. Set PORT to 3000, MONGO_URI to your own database URI and JWT_SECRET to the generated value. Keep credentials and generated files out of version control. Existing installations should preserve their database name, secret and server key.

```bash
node src/offline/keys.js
node src/scripts/recipient.js
npm start
```

The recipient script prepares Rahul Demo with ₹1,000 on first creation. Open http://127.0.0.1:3000. Keep the same browser origin throughout.

### 2. Set up a new sender

Skip this section if you already have the funded demo account. The dashboard supports sign-in. Use the API for first registration. From a second terminal, run the following in Bash, using a new 12–128 character demo password and a fictional six-digit PIN.

```bash
read -rsp 'Demo password: ' DEMO_PASSWORD
echo
read -rsp 'Demo PIN: ' DEMO_PIN
echo
export DEMO_PASSWORD DEMO_PIN
node --env-file=.env <<'JS'
async function setup() {
    const base = 'http://127.0.0.1:' + (process.env.PORT || 3000) + '/api/';
    async function post(route, body, token) {
        const headers = {'Content-Type':'application/json'};
        if (token) headers.Authorization = 'Bearer ' + token;
        const r = await fetch(base + route, {method:'POST', headers, body:JSON.stringify(body)});
        if (!r.ok) throw Error(route + ' returned ' + r.status);
        return r.json();
    }
    const email = 'sender@example.com', password = process.env.DEMO_PASSWORD;
    await post('auth/register', {name:'Demo Sender', email, password, pin:process.env.DEMO_PIN, upiId:'sender@mesh'});
    const {token} = await post('auth/login', {email,password});
    const {account} = await post('accounts', {bankName:'SBI'}, token);
    console.log('New account number', account.accountNumber);
}
setup().catch(e => {console.error(e.message); process.exitCode = 1});
JS
unset DEMO_PASSWORD DEMO_PIN
```

For a fresh demo database, set the accountNumber constant in src/scripts/seedBalance.js to the new number before running the following once. Verify the target first. This development script credits ₹5,000 to an active zero-balance account and can fund it again if its balance returns to zero.

```bash
node src/scripts/seedBalance.js
```

Sign in with sender@example.com and your demo password. The original terminal demos contain fixed account identifiers. Adapt those identifiers to a new installation or use the dashboard, which lists accounts belonging to the signed-in user. The setup.sh script is only for the original legacy user.

## Demonstrate the mesh

1. Compare hop limits without moving funds. Run the commands below or use the dashboard's Next hop button.
2. Two hops reach the relays. Three hops reach both bridges. TTL zero permits local receipt but stops further forwarding.
3. For a new virtual transfer, approve a single-use permit online with your demo PIN. The permit is valid for 24 hours and caps the payment to Rahul at ₹100. It does not reserve funds.
4. Keep the dashboard open. Stop Express to simulate disconnection. Enter ₹50, encrypt and queue, then advance three hops.
5. Restart Express, confirm the bridge upload and inspect the balance and ledger. Both receipts should identify the same payment. A ₹50 transfer should reduce the sender balance by ₹50.

```bash
node src/mesh/run.js demo 2
node src/mesh/run.js demo 3
```

Browser and terminal queues are separate. Use one client and one tab per demonstration. If delivery is uncertain, inspect history and retry the same packet. A new permit creates a separate payment. Preserve the server key until pending packets are resolved.

## API overview

Paths are relative to /api. Use a bearer token for protected routes.

| Method | Route | Purpose |
| --- | --- | --- |
| POST | /auth/register, /auth/login | Create a demo identity or obtain a token |
| GET | /users/search?upiId=rahul-demo@mesh | Look up a receiver |
| GET, POST | /accounts | List or create the signed-in user's accounts |
| GET | /accounts/balance/:accountNumber | Check an owned account |
| POST | /payments | Submit an online payment with an Idempotency-Key header |
| GET | /payments | Latest 50 incoming and outgoing settlements |
| POST | /offline/permit | Authorize an offline instruction using a PIN |
| POST | /offline/ingest | Relay a sealed packet containing a signed authorization |

Amounts are stored in integer paise. The unique sender and retry-key index prevents duplicate settlement. The transaction aborts if either account update fails. A valid receipt confirms settlement. A queued packet alone does not.

## Tests

```bash
npm test
npm run test:payments
```

The first suite covers authentication, account isolation, packet integrity and mesh routing. The separate payment test starts a temporary replica set and may download a MongoDB binary. It exercises concurrent retries, insufficient funds and rollback. Generate the local server key before running the suites.

## Scope and credits

This is a local teaching project. The sender and server share a computer. Demo scripts have direct database privileges. Do not expose them publicly or use real payment credentials. The dashboard queue uses browser storage and requires the page to stay open during offline preparation.

Built by Rishit Banyal. The project concept was inspired by [UPI Without Internet](https://github.com/perryvegehan/UPI_Without_Internet).
