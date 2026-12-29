# How Nyampe works, in plain words

## The one-minute version

Nyampe wants to know one thing before it lets you post: *do you really use Stellar?* Normally you would show your wallet address. But on Stellar an address is like a bank statement on a public notice board.

VeilPass sits in between. It looks at your wallet once and gives your browser a pass. When Nyampe asks, your browser shows a **proof** that it holds a valid pass, without showing which one. Nyampe learns "yes" and an ID that works on this site only.

## Think of a night market

- **Your wallet** is your ID card, with everything about you on it.
- **VeilPass** is the desk at the entrance. It looks at your card once and gives you a stamp.
- **The list on Stellar** says which stamps are valid today. It is public, but it only shows a fingerprint of the list, not the stamps.
- **Nyampe** is a stall. It checks that your stamp is on today's list. It never sees your card.
- **The ID** is the nickname this stall knows you by. The next stall gets another one, and the two can't tell that you're the same visitor by comparing them.

## A login, step by step

**1. Getting a pass (once, on VeilPass's site).** You sign a message with your wallet. VeilPass checks that you hold at least 1 XLM. Your browser makes a secret number and keeps it. VeilPass only gets a scrambled version, adds it to its list, and writes the list's new fingerprint to Stellar.

**2. The question.** You press "Log in". Nyampe makes a random question (a *challenge*). It works once, for five minutes, for this site only. Code: `issueChallenge` in `worker/login-desk.ts`.

**3. The proof.** The VeilPass window makes a *zero-knowledge proof*. In words it says: "I know a secret that belongs to a pass on the list with this fingerprint. For this site, that secret gives this ID. And I'm answering this question." The secret itself isn't in there.

**4. The check.** Nyampe does the cheap checks first: right site, right gate, question still open. Then it reads the list's fingerprint from Stellar. Then comes the maths, about 20 to 30 thousandths of a second. Then it crosses off the question so nobody can use the same proof again. Code: `verify` in `worker/login-desk.ts`, `worker/stellar-gate.ts`, `worker/proof/verify-proof.ts`.

**5. The session.** Your browser gets a random cookie that lasts 12 hours. Nyampe stores a scrambled copy of it next to your ID for this site.

## Questions you may get

**Why not just hide the address in Nyampe's database?**
Then Nyampe would still have it. A leak, a curious admin or a court order could connect your reports to your money. What Nyampe never gets, it can't lose.

**What stops me from copying someone's proof?**
It answers one question that is then crossed off. It also has the site's address baked in, so a fake site can't pass it on. The tests try both.

**Can one person post many times?**
Up to a point. A pass gets three reports a day, and the board counts each pass once per row. But someone can enroll in a second browser and look like a new visitor. VeilPass says "holds 1 XLM", not "is one person". That is why the board uses the middle value and calls them passes, not people.

**Then what is the login good for?**
It keeps out drive-by spam, it lets you come back and remove your own reports, and it does so without collecting anything about you.

**What if VeilPass is down?**
Nobody can log in or get a pass. Reading the board and removing a report with its code still work. If Stellar can't be read, Nyampe refuses logins rather than skip the check.

**Who do you have to trust?**
VeilPass, to check wallets honestly and not to match wallets with logins. It sees the wallet at step 1. The proof hides you from Nyampe, not from VeilPass.

**Why does the check run in a "Durable Object"?**
A Durable Object is a small server with its own database at Cloudflare. The proof check needs 20 to 30 ms of computing, and a free Cloudflare Worker may only use 10 ms per request. The "use once" rule also needs a single place that decides, and a Durable Object is one.

**Why bands and weeks instead of real numbers?**
Because the ledger is public. "412.50 USDC on Tuesday at 14:03" matches one payment, and that payment has an address on it. "$100 to $500, week of 28 December" matches many.

## Words

| Word | Meaning here |
| --- | --- |
| Gate | A rule plus the list of passes that meet it. This one is called `premium-holder` and means "at least 1 XLM" |
| Root | The fingerprint of the list. If one pass changes, the whole fingerprint changes |
| Challenge | The random question that a proof answers |
| Nullifier | A mark that shows a proof was used, without showing whose it was |
| Epoch | The version number of the gate. A new one makes all old passes invalid |
| Origin | The exact web address of a site, like `https://nyampe.example` |
| WebAssembly | A way to run compiled code, like the proof check, inside a browser or a Worker |
