# Why the tests have their own "trusted setup"

To check a proof you need a few bytes of public setup data. To make one you need about 4 MB of it, which VeilPass downloads from Aztec, the makers of the proof library. Nobody knows the secret number behind that data, and that is what makes real proofs trustworthy.

Tests should run without a network, so `make-test-setup.mjs` makes a small setup of its own from a secret number that is written in the file. It then puts the matching values into a **copy** of the proof checker that only the tests use. Everything else is the same: the circuit, the library's code, the Worker and the database.

Because the secret is public, anyone could fake proofs for this test copy. So nothing from `test/setup/generated` may ever go into `worker/`. `npm run test:genuine` does the same check with the real setup and the exact files that get deployed. It needs the network.
