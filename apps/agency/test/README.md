# The test AI

`secret.txt` is a complete company secret that anyone may read: one AI, the salt and a signing key.
Tests and `npm start` use it. Never lodge its fingerprint with a live witness, and never run it live.

The AI came from `python model/wrenfield.py --seed 40`, then `npm run secret`.
