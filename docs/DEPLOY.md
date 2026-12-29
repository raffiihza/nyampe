# Put Nyampe online

There are two ways. Use one of them, not both, or every push deploys twice.

- **A: GitHub deploys.** The workflow in this repository runs the tests and then deploys. It needs two repository secrets, and it works with any Cloudflare account.
- **B: Cloudflare deploys.** You connect the repository in Cloudflare and need no secrets. Cloudflare says that [a GitHub account should only point to one Cloudflare account](https://developers.cloudflare.com/workers/ci-cd/builds/git-integration/github-integration/), so take A if yours is already connected to another one.

## A: GitHub deploys

Never put the token in a file, an issue or a chat. It belongs only in the secret.

**In Cloudflare**

1. Open **Workers & Pages**. A new account needs a workers.dev name first: see **Your subdomain** there, and press **Change** to choose it. It becomes part of the app's address.
2. On the same page, under **Account Details**, copy the **Account ID**.
3. Go to **Manage account** > **Settings** > **Access management** > **Account API tokens** and press **Create token**.
4. Give it a name, such as `nyampe deploy`. Choose **Start from scratch**, then **Entire Account**, and add only **Workers Scripts** with **Edit**. The databases (Durable Objects) need no permission of their own.
5. Create the token and copy it. Cloudflare shows it once.

**In this repository on GitHub**

6. Open **Settings** > **Secrets and variables** > **Actions** and press **New repository secret**. Add these two:

   | Name | Secret |
   | --- | --- |
   | `CLOUDFLARE_ACCOUNT_ID` | the account ID |
   | `CLOUDFLARE_API_TOKEN` | the token |

7. Open **Actions** > **Test and deploy** and press **Run workflow**. When it's done, the run's page shows the app's address.

Until both secrets are there, the workflow only runs the tests and says "Not online yet". If the token or the account ID is wrong, it says which one to check.

If the deploy itself fails with a permission error, make the token again from Cloudflare's ready-made template **Edit Cloudflare Workers**. It allows more than this app needs. After the first deploy you can limit a token to the Worker `nyampe` only.

## B: Cloudflare deploys

1. In the Cloudflare dashboard, open **Workers & Pages**, press **Create application** and choose **GitHub**.
2. Pick the repository. Keep the name **nyampe**: it has to match `name` in `wrangler.jsonc`.
3. Set the build command to `npm run build` and the deploy command to `npx wrangler deploy`.
4. Press **Save and Deploy**.

## Either way

The app is then at `https://nyampe.<your-subdomain>.workers.dev`. From then on, every push to the main branch updates the live app. The databases are created by the first deploy.

**Choose the final web address before you collect real reports.** VeilPass IDs belong to one address. On a new address everyone gets a new ID and can't find their old reports, except with the code.

## Does it run on Cloudflare's free plan?

It should. The free plan gives a Worker 10 ms of computing per request, and one proof check takes 20 to 30 ms (measured in `workerd`, the program that Cloudflare runs Workers in). So the check runs in a Durable Object, which the free plan includes. Cloudflare's [limits page](https://developers.cloudflare.com/durable-objects/platform/limits/) gives Durable Objects 30 seconds per request and names no lower number for the free plan. Its FAQ also says that they have "the same per invocation CPU limits as any Workers do".

Real logins have gone through on the [live copy](https://nyampe.hackathon-62b.workers.dev), so the check works on Cloudflare's own servers. Many logins at once haven't been tried.

If logins fail with "Worker exceeded resource limits" (error 1102) in the Worker's logs, the free limit applied after all. The Workers Paid plan would fix that.

## Check it after the first deploy

1. Open the page. The board shows sample data.
2. Log in from a computer with the wallet extension on Testnet.
3. Post a report, see it on the board, then remove it with its code.

## Switch to Mainnet

Mainnet means real XLM. Read what VeilPass says about its [audit status](https://veilpass.dev/docs) first. Then change these in `wrangler.jsonc`:

| Setting | Mainnet value |
| --- | --- |
| `STELLAR_NETWORK` | `PUBLIC` |
| `STELLAR_RPC_URL` | the address of a Stellar RPC provider that you choose. There is no public default |
| `VEILPASS_LOGIN_ORIGIN` | `https://login.veilpass.dev` |
| `VEILPASS_GATE_ID` | `premium-holder` |
| `VEILPASS_CONTRACT_ID` | `CAQYVY4CGCM72FJTQEE3OWNQBZJYTJWBE4BWIOEMB64FY6CVWHOOJPVL` |
| `VEILPASS_SOURCE_ACCOUNT` | `GAYXR72SH2U2BMFGZW62K6BIWFMIT7IVF2ZLNKAGAODO423FIWZPEF5C` |

These come from the `.env.example` of VeilPass's host starter, read on 29 December 2026. Check them there again before you switch. Use a new Worker name for Mainnet, so that test reports and real ones never share a database.
