# The test lender

`secret.txt` is a complete lender secret that anyone may read: two AIs, their salts and a signing key.
Tests and `npm start` use it. Never lodge its fingerprints with a live witness, and never run it live.

The AIs came from `python model/train.py --seed 40`, then `npm run lender:secret`.
