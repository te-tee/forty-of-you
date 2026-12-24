# The test AIs

`secret.txt` is a complete company secret that anyone may read: two AIs, the salts and a signing key.
Tests and `npm start` use it. Never lodge its fingerprints with a live witness, and never run it live.

The AIs came from `python model/quillbrook.py --seed 40`, then `npm run secret`.
