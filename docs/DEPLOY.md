# Put Nyampe online

Cloudflare can build and publish the app straight from GitHub. You don't need an API key or any secret.

## First time

1. Push this folder to a GitHub repository.
2. In the Cloudflare dashboard, open **Workers & Pages**, press **Create application** and choose **GitHub**.
3. Pick the repository. Keep the name **nyampe**: it has to match `name` in `wrangler.jsonc`.
4. Set the build command to `npm run build` and the deploy command to `npx wrangler deploy`.
5. Press **Save and Deploy**. The app is then at `https://nyampe.<your-subdomain>.workers.dev`.

From then on, every push to the main branch updates the live app. The databases are created by the first deploy.

**Choose the final web address before you collect real reports.** VeilPass IDs belong to one address. On a new address everyone gets a new ID and can't find their old reports, except with the code.

## Does it run on Cloudflare's free plan?

It should. The free plan gives a Worker 10 ms of computing per request, and one proof check takes 20 to 30 ms (measured in `workerd`, the program that Cloudflare runs Workers in, but not yet on Cloudflare itself). So the check runs in a Durable Object, which the free plan includes. Cloudflare's [limits page](https://developers.cloudflare.com/durable-objects/platform/limits/) gives Durable Objects 30 seconds per request and names no lower number for the free plan. Its FAQ also says that they have "the same per invocation CPU limits as any Workers do", so only a real login on a free account settles it.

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
