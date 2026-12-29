# Parts from other projects

## VeilPass

https://github.com/irham3/veilpass, commit `fb52418`.

Copied unchanged from `frontend/examples/host-starter/proof/`:
- `worker/proof/veilpass_membership.vk` and `worker/proof/manifest.json`
- `test/setup/veilpass_membership.json`

Rewritten from VeilPass's code, and close to it in places:
- `worker/login-desk.ts`, `worker/stellar-gate.ts` and `worker/proof/verify-proof.ts`, from the host starter's `lib/store.mjs`, `lib/policy.mjs` and `lib/zk.mjs`
- `test/setup/prover.mjs`, from `frontend/packages/proof/src/noir.ts`

> MIT License
> 
> Copyright (c) 2026 Irham Tri Ahmadi
> 
> Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:
> 
> The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.
> 
> THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

## Barretenberg (`@aztec/bb.js`)

By Aztec, MIT licence. `scripts/prepare-verifier.mjs` takes its WebAssembly file out of the npm package at build time. The file goes into the deployed app and is not in this repository.

## Plus Jakarta Sans

The typeface, SIL Open Font License 1.1, from `@fontsource-variable/plus-jakarta-sans`.

## Libraries

React, Hono, Zod, msgpackr (MIT) and `@stellar/stellar-sdk` (Apache-2.0), installed through npm with their own licence files.
