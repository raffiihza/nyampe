# Nyampe

**Did the money arrive?** Nyampe is a board of real cash-out reports from people who use Stellar: what it cost to turn USDC or XLM into local money, how long it took, and whether it arrived at all. *Nyampe* is Indonesian for "arrived".

Anyone can read the board. To post, you log in with [VeilPass](https://veilpass.dev), which gives a pass to wallets that hold at least 1 XLM. Nyampe learns that you have a valid pass, and not which wallet it came from.

**Try it live: [nyampe.hackathon-62b.workers.dev](https://nyampe.hackathon-62b.workers.dev)**. It runs on Stellar Testnet, where coins are free play money.

## Why it needs a private login

Every payment on Stellar is public. Whoever knows your address can see what you hold, what you were paid and when. A report like "I cashed out in Indonesia last week" next to an address would open all of that to scammers, employers and neighbours.

So Nyampe never gets the address, and it is careful with the rest too:

- **Rough answers only.** Amounts are bands and dates are weeks. An exact amount and time could be matched to one payment on the public ledger.
- **The cost is worked out in your browser.** The amounts you type there are never sent. Only the rounded percentage is.
- **No free text.** People write names and dates into free text.
- **No outside files.** The page loads nothing from other sites. Only the VeilPass window, which you open yourself, is another site.

## Try it on your computer

You need [Node.js](https://nodejs.org) 22.12 or newer. No database, no Docker, no account and no secret key.

```bash
npm install
npm run dev
```

Open http://localhost:3000. The board, the form and the sample data work right away.

To log in for real you also need a wallet:

1. Install the Varial or xBull browser extension on a computer and switch it to **Stellar Testnet**. Coins there are free play money.
2. Get free test XLM for your address from [Friendbot](https://developers.stellar.org/docs/learn/fundamentals/networks#friendbot).
3. On http://localhost:3000, press **Log in with wallet** at the top of any page, then **Log in with VeilPass**. The first time, that window asks you to enroll: connect the wallet and sign a message. The message is not a payment.
4. Back in the window, press **Continue**. It closes by itself and you're logged in.

## How it fits together

```mermaid
sequenceDiagram
    participant B as Your browser
    participant V as VeilPass window
    participant N as Nyampe (Cloudflare)
    participant S as Stellar
    B->>N: I want to log in
    N->>B: A random question, valid once
    B->>V: Pass on the question
    V->>B: A zero-knowledge proof
    B->>N: Here is the proof
    N->>S: What is VeilPass's current list?
    S->>N: Its fingerprint
    N->>B: Proof is right, you're logged in
```

[docs/HOW-IT-WORKS.md](docs/HOW-IT-WORKS.md) explains each step in plain words.

| Folder | What is in it |
| --- | --- |
| `src/` | The pages: React and one CSS file |
| `src/controls/` | The sliders, pickers, choice tiles, switches and text boxes |
| `worker/` | The server: a Cloudflare Worker and two small databases (Durable Objects) |
| `worker/proof/` | The proof check, and the key it checks against |
| `shared/` | What a report may contain, and how the board is summed up. Both sides use it |
| `test/` | The tests, with their own tiny Stellar and proof maker |

Good files to read first: `shared/report.ts`, then `worker/login-desk.ts`.

## The interface

Everything you slide, pick or type into is made for this app, with no component library. The sliders, tiles, switches and text boxes are real browser inputs underneath, so the keyboard, touch and screen readers work as people expect. The country picker is built by hand: it opens as a list on a computer and as a sheet on a phone, and you can search it or use the arrow keys. The moving picture on the front page has a pause button, and everything stands still for people who asked their device for less motion.

## Tests

```bash
npm test                # everything below, without a network
npm run test:genuine    # one real proof with the real public setup, needs the network
npm run test:live-gate  # reads VeilPass's gate from Stellar Testnet, needs the network
```

`npm test` runs the Worker in `workerd`, the program that Cloudflare uses. It makes real zero-knowledge proofs and checks that good ones get in, and that forged, reused, expired and foreign ones don't. One test goes the whole way: the page, VeilPass's own SDK, the Worker, a posted report, the board. Two things are stand-ins, because tests should not need a wallet or a network: Stellar's server, and VeilPass's login window. The proofs use a setup made for the tests; [test/setup/README.md](test/setup/README.md) says why.

## Put it online

[docs/DEPLOY.md](docs/DEPLOY.md) has two ways: let GitHub deploy after the tests pass (two repository secrets), or connect the repository in Cloudflare. It also has the switch to Mainnet.

## What it doesn't do

- **It doesn't make anyone anonymous.** VeilPass saw the wallet when it gave out the pass, and hosts see network addresses.
- **A pass is not a person.** The same person can get another pass in another browser. The board counts each pass once per row, shows the middle value, waits for three arrivals before it shows a typical number, and takes three reports a day from one pass.
- **It doesn't check whether a report is true.**
- **It doesn't prove what someone holds today.** VeilPass checked when it gave out the pass, which lasts up to 30 days.
- **Your ID lives in your browser** and belongs to one web address. Clear the browser, or move the app to a new domain, and everyone starts with a new ID. That is why each report comes with a code that can take it down.
- VeilPass has not had a formal security audit, by its own account. Neither has this.

## Licence

MIT, see [LICENSE](LICENSE). Parts from other projects are listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
