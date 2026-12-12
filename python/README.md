# Patron Shield Challenge kit

Python 3.11+ mirrors the browser’s uniform single-server, biased-mask and
colluding-server games. It uses only the standard library.

```bash
python run_game.py solutions/mask_classifier.py --mode server --trials 100
python run_game.py solutions/mask_classifier.py --mode biased --trials 200
python run_game.py solutions/mask_classifier.py --mode colluding --trials 20
python -m unittest discover -s tests -v
```

Define `def adversary(oracle) -> int:`. Call
`query({"i0": i0, "i1": i1})` once with distinct catalog indices from zero
through seven. The uniform and biased games return server two’s mask; the
colluding game also returns server one’s mask. Return exactly `0` for `i0` or
`1` for `i1`.

Each trial draws a fresh fair hidden choice and fresh mask. The named program
has exact finite success probabilities one half, three quarters and one in the
three declared games. A random run varies around the first two values and is
not a proof about a deployed PIR system.
