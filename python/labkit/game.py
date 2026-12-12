"""Native mirror of the Patron Shield distinguishing games."""

import secrets

DB_SIZE = 8


class GameError(Exception):
    """A fail-closed game contract violation."""


def _draw_mask(mode):
    if mode != "biased":
        return secrets.randbits(DB_SIZE)
    return sum((1 << index) for index in range(DB_SIZE) if secrets.randbelow(4) == 3)


def _pair(raw):
    if not isinstance(raw, dict) or set(raw) != {"i0", "i1"}:
        raise GameError('query expects {"i0": i0, "i1": i1}.')
    i0, i1 = raw["i0"], raw["i1"]
    if type(i0) is not int or type(i1) is not int or not 0 <= i0 < DB_SIZE or not 0 <= i1 < DB_SIZE:
        raise GameError("Book numbers must be integers from 0 to 7.")
    if i0 == i1:
        raise GameError("i0 and i1 must differ.")
    return i0, i1


def fixture_view(case):
    return _view(case["mode"], case["bit"], case["maskS"], case["pair"])


def _view(mode, bit, mask_s, pair):
    i0, i1 = _pair(pair)
    selected = i1 if bit else i0
    mask_prime = mask_s ^ (1 << selected)
    view = {"dbSize": DB_SIZE, "maskSPrime": mask_prime}
    if mode == "colluding":
        view["maskS"] = mask_s
    return view


class PirGame:
    """One fresh fair-bit single-server, biased-mask or colluding experiment."""

    def __init__(self, mode="server", bit=None, mask_s=None):
        if mode not in ("server", "biased", "colluding"):
            raise GameError("Unknown construction.")
        self.mode = mode
        self.bit = secrets.randbits(1) if bit is None else bit
        if self.bit not in (0, 1):
            raise GameError("The fixture bit must be 0 or 1.")
        self.mask_s = _draw_mask(mode) if mask_s is None else mask_s
        if type(self.mask_s) is not int or not 0 <= self.mask_s < (1 << DB_SIZE):
            raise GameError("The fixture mask must be an eight-bit integer.")
        self.used = False
        self.closed = False
        self.failure = None

    def _fail(self, error):
        if self.failure is None:
            self.failure = error if isinstance(error, GameError) else GameError(str(error))
        raise self.failure

    def _open(self):
        if self.failure is not None:
            raise self.failure
        if self.closed:
            raise GameError("This game is already closed.")

    def query(self, raw):
        self._open()
        try:
            pair = _pair(raw)
            if self.used:
                raise GameError("This game fetches one book.")
            self.used = True
            return _view(self.mode, self.bit, self.mask_s, {"i0": pair[0], "i1": pair[1]})
        except Exception as error:
            self._fail(error)

    def finish(self, answer):
        self._open()
        if type(answer) is not int or answer not in (0, 1):
            self._fail(GameError("Return exactly 0 (book i0 was fetched) or 1 (book i1 was fetched)."))
        self.closed = True
        return answer == self.bit
