"""The Patron Shield Challenge game, decided exactly as the page decides it.

This is the Python twin of src/pir-challenge.ts, for this classroom game only.
It makes the same random draws in the same order, the same checks in the same
order, and gives the same texts (python/fixtures/messages.json holds them for
both test suites).

The patron fetches one of two books with two-server PIR (Chor et al., 1995):
server 1 receives a mask S, server 2 receives S' = S XOR (1 << i), where i is
the fetched book. Three games:

    server     server 2 alone sees S'; S is a fair random 8-bit mask
    biased     server 2 alone sees S'; each bit of S is 1 with probability 1/4
    colluding  both servers share S and S'; S is fair

run_game.py keeps every game in its own process. Your program runs in a
separate process and reaches the game only through oracle.query.
"""

import secrets

DB_SIZE = 8
MODES = ("server", "biased", "colluding")
TITLES = (
    "The Midnight Library",
    "Educated",
    "Atomic Habits",
    "The Name of the Wind",
    "Sapiens",
    "Where the Crawdads Sing",
    "Project Hail Mary",
    "The Remains of the Day",
)

SHAPE = 'query expects one dict with two book numbers, for example {"i0": 2, "i1": 6}.'
RANGE = f"Book numbers must be whole numbers from 0 to {DB_SIZE - 1}."
DIFFER = "i0 and i1 must be two different books."
ONCE = "This game fetches one book, so you may call query only once."
ANSWER = "Return exactly 0 (book i0 was fetched) or 1 (book i1 was fetched)."
CLOSED = "This game is already closed."


class GameError(Exception):
    """A broken rule. It ends the game, and the game is not counted."""


class Outcome:
    """What the page shows after a game: won, title, detail, the coin and the guess."""

    __slots__ = ("won", "title", "detail", "bit", "guess", "queries")

    def __init__(self, won, title, detail, bit, guess, queries):
        self.won = won
        self.title = title
        self.detail = detail
        self.bit = bit
        self.guess = guess
        self.queries = queries


def _fresh(entropy, length):
    out = entropy(length)
    if not isinstance(out, bytes) or len(out) != length:
        raise GameError("Random source returned an invalid byte string.")
    return out


def draw_mask(mode, entropy=secrets.token_bytes):
    """S: a fair 8-bit mask, or (biased) each bit 1 when a fresh byte ends in binary 11."""
    if mode != "biased":
        return _fresh(entropy, 1)[0] & ((1 << DB_SIZE) - 1)
    return sum(1 << j for j, byte in enumerate(_fresh(entropy, DB_SIZE)) if byte & 3 == 3)


def _book(value):
    """A whole number from 0 to 7. On the page 2.0 arrives as the number 2, so it counts too."""
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return False
    if isinstance(value, float) and not value.is_integer():
        return False
    return 0 <= value < DB_SIZE


def parse_pair(raw):
    if not isinstance(raw, dict) or "i0" not in raw or "i1" not in raw:
        raise GameError(SHAPE)
    for value in (raw["i0"], raw["i1"]):
        if not _book(value):
            raise GameError(RANGE)
    i0, i1 = int(raw["i0"]), int(raw["i1"])
    if i0 == i1:
        raise GameError(DIFFER)
    return i0, i1


def books_in(mask):
    books = [str(j) for j in range(DB_SIZE) if (mask >> j) & 1]
    return f"books {', '.join(books)}" if books else "no books"


class PirGame:
    """One fresh game: a fair coin picks book i0 or i1, and a fresh mask S."""

    def __init__(self, mode="server", entropy=secrets.token_bytes):
        if mode not in MODES:
            raise GameError("Unknown construction.")
        self._mode = mode
        self._bit = _fresh(entropy, 1)[0] & 1
        self._mask_s = draw_mask(mode, entropy)
        self._pair = None
        self._used = 0
        self._closed = False
        self._failure = None
        self._queries = []

    def _fail(self, error):
        if self._failure is None:
            self._failure = error
        raise self._failure

    def _check_open(self):
        if self._failure is not None:
            raise self._failure
        if self._closed:
            raise GameError(CLOSED)

    def query(self, raw):
        """The one oracle method: the server view for the patron's book."""
        self._check_open()
        try:
            i0, i1 = parse_pair(raw)
            if self._used >= 1:
                raise GameError(ONCE)
            self._used += 1
        except GameError as error:
            self._fail(error)
        self._pair = (i0, i1)
        mask_prime = self._mask_s ^ (1 << (i1 if self._bit else i0))
        prime = f"maskSPrime={mask_prime} ({books_in(mask_prime)})"
        if self._mode == "colluding":
            view = {"dbSize": DB_SIZE, "maskS": self._mask_s, "maskSPrime": mask_prime}
            output = f"maskS={self._mask_s} ({books_in(self._mask_s)}), {prime}"
        else:
            view = {"dbSize": DB_SIZE, "maskSPrime": mask_prime}
            output = prime
        self._queries.append({
            "method": "query",
            "input": f"i0={i0} ({TITLES[i0]}), i1={i1} ({TITLES[i1]})",
            "output": output,
        })
        return view

    def finish(self, answer):
        """Check the answer once and close the game. Like the page, 1.0 is the number 1."""
        self._check_open()
        if isinstance(answer, bool) or not isinstance(answer, (int, float)) or answer not in (0, 1):
            self._fail(GameError(ANSWER))
        guess = int(answer)
        self._closed = True
        won = guess == self._bit
        fetched = f" (book {self._pair[self._bit]})" if self._pair else ""
        return Outcome(
            won,
            "Correct guess" if won else "Incorrect guess",
            f"You answered {guess}. The patron fetched i{self._bit}{fetched}.",
            self._bit,
            guess,
            [dict(entry) for entry in self._queries],
        )
