# Patron Shield Challenge kit

This kit plays the page's Challenge on your own computer. It needs Python 3.10
or newer and nothing else.

## Start here

```bash
python run_game.py starters/adversary.py
python run_game.py solutions/mask_classifier.py --mode biased --trials 400
python -m unittest discover -s tests
```

Open `starters/adversary.py`, write your idea where it says `# TODO`, and run it
in each of the three games.

## The game

A patron fetches one of two books with two-server PIR. Server 1 receives a
mask S, and server 2 receives S′ = S XOR (1 << i), where i is the fetched book.
Bit j of a mask stands for book j.

1. Your program is `def adversary(oracle) -> int:`.
2. It may call `view = oracle.query({"i0": i0, "i1": i1})` once, with two
   different book numbers from 0 to 7.
3. A fair coin picks book i0 or book i1, and the patron fetches it.
4. `view` is a dict: `"dbSize"` (8) and `"maskSPrime"` (S′ as an int). In the
   colluding game it also has `"maskS"` (S).
5. Return `0` if you think the patron fetched book i0, or `1` for book i1.
   `True` and `False` count as 1 and 0, as on the page.

Every game draws a fresh coin and a fresh mask S.

| `--mode` | Name on the page | What your program sees |
| --- | --- | --- |
| `server` (default) | One server, the scheme as specified | S′ only; each bit of S is 1 with probability 1/2 |
| `biased` | One server, a biased mask | S′ only; each bit of S is 1 with probability 1/4 |
| `colluding` | Two servers colluding | S and S′; S is fair |

## Rules

These are the page's rules. The first broken rule stops the game and the whole
batch, even when your program catches the error, and that game is never counted
as a loss:

- a second call to `query`;
- an argument that is not one dict with the keys `"i0"` and `"i1"`;
- a book number that is not a whole number from 0 to 7, or two equal numbers;
- an answer other than 0 or 1, an exception, or more than 4 seconds in one game.

Your program runs in a separate Python process, as it runs in a separate worker
on the page. Its `oracle` has the one method `query` and nothing else: the coin
and the mask stay in the other process.

## Results

After a batch, `run_game.py` prints the page's numbers: correct guesses,
success rate, signed advantage (2 × success rate − 1) with its Wilson 95%
interval, and how often you guessed 0 and 1 in each world. With 20 games or
fewer it also prints every game. A random run varies around the true value; it
is not a proof. Work out the true value yourself first.

## What is in the kit

- `starters/adversary.py`: the page's starter.
- `solutions/mask_classifier.py`: the page's worked program. Read it after you
  have tried.
- `run_game.py`: plays games and prints the results.
- `oracle.py` and `labkit/game.py`: the game, with the same checks and texts as
  the page. `labkit/helpers.py`: the helpers that the page's editor also has.
- `fixtures/`: values and refusal texts that the page's tests and these tests
  both check.
- `tests/test_kit.py`: the kit's tests.
