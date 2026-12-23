"""Tests of the take-home kit: the same game, rules, refusals and results as the page.

Run them with:  python -m unittest discover -s tests
"""

import json
import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

import run_game  # noqa: E402
from labkit import game as kit  # noqa: E402
from labkit.game import GameError, PirGame  # noqa: E402
from oracle import EXERCISES, create_game  # noqa: E402

MESSAGES = json.loads((ROOT / "fixtures" / "messages.json").read_text(encoding="utf-8"))
VECTORS = json.loads((ROOT / "fixtures" / "vectors.json").read_text(encoding="utf-8"))
SOLUTION = (ROOT / "solutions" / "mask_classifier.py").read_text(encoding="utf-8")
STARTER = (ROOT / "starters" / "adversary.py").read_text(encoding="utf-8")
CONTROL = SOLUTION.replace('if "maskS" in view:', "if False:")


class Script:
    """Fixed draws in the order the game makes them: the coin byte, then the mask bytes."""

    def __init__(self, *chunks):
        self.chunks = [bytes(chunk) for chunk in chunks]

    def __call__(self, size):
        chunk = self.chunks.pop(0)
        if len(chunk) != size:
            raise AssertionError(f"expected {size} random bytes, got {len(chunk)}")
        return chunk


def biased_bytes(mask):
    """Eight bytes that the biased draw turns into `mask` (a byte ending in binary 11 sets the bit)."""
    return [3 if (mask >> j) & 1 else 0 for j in range(8)]


def game(mode, bit, mask):
    return PirGame(mode, Script([bit], biased_bytes(mask) if mode == "biased" else [mask]))


def attack(oracle):
    """The worked program, read from solutions/mask_classifier.py."""
    namespace = {}
    exec(SOLUTION, namespace)
    return namespace["adversary"](oracle)


def play(source, the_game, time_limit=run_game.TIME_LIMIT):
    with run_game.Runner(source, time_limit) as runner:
        return runner.play(the_game)


def stopped(source, the_game, time_limit=run_game.TIME_LIMIT):
    try:
        play(source, the_game, time_limit)
    except run_game.GameStopped as stop:
        return str(stop)
    raise AssertionError("the game should have stopped")


def program(body):
    return "def adversary(oracle) -> int:\n" + "".join(f"    {line}\n" for line in body.splitlines())


class GameRules(unittest.TestCase):
    def test_constants_and_messages_match_the_page(self):
        self.assertEqual(EXERCISES, ("server", "biased", "colluding"))
        self.assertEqual(kit.DB_SIZE, 8)
        self.assertEqual(run_game.TIME_LIMIT, 4.0)
        for name in ("shape", "range", "differ", "once", "answer", "closed"):
            self.assertEqual(getattr(kit, name.upper()), MESSAGES[name], name)

    def test_shared_fixture(self):
        for case in VECTORS:
            the_game = game(case["mode"], case["bit"], case["maskS"])
            self.assertEqual(the_game._mask_s, case["maskS"])
            self.assertEqual(the_game.query(case["pair"]), case["view"])

    def test_server_two_sees_s_with_the_fetched_bit_flipped(self):
        for mode in EXERCISES:
            for bit, fetched in ((0, 2), (1, 6)):
                view = game(mode, bit, 0b10110001).query({"i0": 2, "i1": 6})
                self.assertEqual(view["maskSPrime"], 0b10110001 ^ (1 << fetched))
                self.assertEqual(view["dbSize"], 8)
                if mode == "colluding":
                    self.assertEqual(sorted(view), ["dbSize", "maskS", "maskSPrime"])
                    self.assertEqual(view["maskS"], 0b10110001)
                else:
                    self.assertEqual(sorted(view), ["dbSize", "maskSPrime"])

    def test_mask_draws(self):
        self.assertEqual(kit.draw_mask("server", Script([0xFF])), 0xFF)
        self.assertEqual(kit.draw_mask("colluding", Script([0x5A])), 0x5A)
        # A byte sets its bit exactly when it ends in binary 11: probability 1/4.
        self.assertEqual(kit.draw_mask("biased", Script([3, 2, 1, 0, 7, 0xFC, 0xFF, 0x13])), 0b11010001)
        self.assertEqual(sum(kit.draw_mask("biased", Script([value] * 8)) == 0xFF for value in range(256)), 64)

    def test_coin_is_the_last_bit_of_its_byte(self):
        self.assertEqual(game("server", 0xFE, 0)._bit, 0)
        self.assertEqual(game("server", 0x01, 0)._bit, 1)

    def test_fresh_coin_and_mask_in_every_game(self):
        for mode in EXERCISES:
            games = [create_game(mode) for _ in range(64)]
            self.assertEqual({g._bit for g in games}, {0, 1})  # fails with chance 2^-63
            self.assertGreater(len({g._mask_s for g in games}), 8)

    def test_uniform_view_is_the_same_in_both_worlds(self):
        for bit in (0, 1):
            seen = sorted(game("server", bit, mask).query({"i0": 2, "i1": 6})["maskSPrime"] for mask in range(256))
            self.assertEqual(seen, list(range(256)))

    def test_worked_program_exact_rates(self):
        uniform = 0
        for bit in (0, 1):
            for mask in range(256):
                played = game("server", bit, mask)
                uniform += played.finish(attack(played)).won
        self.assertEqual(uniform, 256)
        biased = 0.0
        for bit in (0, 1):
            for b2 in (0, 1):
                for b6 in (0, 1):
                    weight = 0.5 * (0.25 if b2 else 0.75) * (0.25 if b6 else 0.75)
                    mask = (b2 << 2) | (b6 << 6)
                    played = game("biased", bit, mask)
                    biased += weight * played.finish(attack(played)).won
        self.assertAlmostEqual(biased, 0.75)
        for bit in (0, 1):
            for mask in range(256):
                played = game("colluding", bit, mask)
                self.assertTrue(played.finish(attack(played)).won)

    def test_control_without_the_xor_is_a_coin_flip_when_servers_collude(self):
        namespace = {}
        exec(CONTROL, namespace)
        self.assertNotEqual(CONTROL, SOLUTION)
        wins = 0
        for bit in (0, 1):
            for mask in range(256):
                played = game("colluding", bit, mask)
                wins += played.finish(namespace["adversary"](played)).won
        self.assertEqual(wins, 256)

    def test_outcome_words_match_the_page(self):
        played = game("colluding", 1, 177)
        played.query({"i0": 2, "i1": 6})
        outcome = played.finish(1)
        self.assertEqual((outcome.won, outcome.title, outcome.bit, outcome.guess), (True, "Correct guess", 1, 1))
        self.assertEqual(outcome.detail, "You answered 1. The patron fetched i1 (book 6).")
        self.assertEqual(outcome.queries, [{
            "method": "query",
            "input": "i0=2 (Atomic Habits), i1=6 (Project Hail Mary)",
            "output": "maskS=177 (books 0, 4, 5, 7), maskSPrime=241 (books 0, 4, 5, 6, 7)",
        }])
        lost = game("server", 0, 0)
        lost.query({"i0": 3, "i1": 1})
        outcome = lost.finish(1)
        self.assertEqual((outcome.won, outcome.title), (False, "Incorrect guess"))
        self.assertEqual(outcome.detail, "You answered 1. The patron fetched i0 (book 3).")
        self.assertEqual(outcome.queries[0]["output"], "maskSPrime=8 (books 3)")
        self.assertEqual(game("server", 1, 0).finish(0).detail, "You answered 0. The patron fetched i1.")
        self.assertEqual(kit.books_in(0), "no books")

    def test_query_rules_in_the_page_order(self):
        cases = [
            (None, kit.SHAPE), ([2, 6], kit.SHAPE), ((2, 6), kit.SHAPE), (b"\x02\x06", kit.SHAPE), ("2,6", kit.SHAPE),
            (7, kit.SHAPE), ({"i0": 2}, kit.SHAPE), ({"i1": 6}, kit.SHAPE), ({}, kit.SHAPE),
            ({"i0": 8, "i1": 6}, kit.RANGE), ({"i0": 2, "i1": -1}, kit.RANGE), ({"i0": 2.5, "i1": 6}, kit.RANGE),
            ({"i0": True, "i1": 6}, kit.RANGE), ({"i0": "2", "i1": 6}, kit.RANGE), ({"i0": None, "i1": 6}, kit.RANGE),
            ({"i0": b"\x02", "i1": 6}, kit.RANGE), ({"i0": float("nan"), "i1": 6}, kit.RANGE), ({"i0": 2**60, "i1": 6}, kit.RANGE),
            ({"i0": 8, "i1": 8}, kit.RANGE), ({"i0": 2, "i1": 2}, kit.DIFFER), ({"i0": 2.0, "i1": 2}, kit.DIFFER),
        ]
        for value, message in cases:
            played = game("server", 1, 0)
            with self.assertRaises(GameError) as caught:
                played.query(value)
            self.assertEqual(str(caught.exception), message, repr(value))
            with self.assertRaises(GameError) as again:  # the first broken rule ends the game
                played.query({"i0": 2, "i1": 6})
            self.assertEqual(str(again.exception), message)
            with self.assertRaises(GameError):
                played.finish(1)

    def test_whole_floats_and_extra_keys_count_as_on_the_page(self):
        reference = game("colluding", 1, 177).query({"i0": 2, "i1": 6})
        self.assertEqual(game("colluding", 1, 177).query({"i0": 2.0, "i1": 6.0}), reference)
        self.assertEqual(game("colluding", 1, 177).query({"i0": 2, "i1": 6, "note": "x"}), reference)
        self.assertEqual(game("server", 0, 0).query({"i0": 0, "i1": 7})["maskSPrime"], 1)
        self.assertEqual(game("server", 1, 0).query({"i0": 0, "i1": 7})["maskSPrime"], 128)

    def test_one_query_only(self):
        played = game("server", 0, 0)
        played.query({"i0": 0, "i1": 1})
        for value in ({"i0": 0, "i1": 1}, None):
            with self.assertRaises(GameError) as caught:
                played.query(value)
        self.assertEqual(str(caught.exception), kit.ONCE)
        with self.assertRaisesRegex(GameError, "only once"):
            played.finish(0)

    def test_a_refused_query_changes_nothing(self):
        played = game("server", 0, 0)
        with self.assertRaises(GameError):
            played.query({"i0": 1, "i1": 1})
        self.assertEqual((played._used, played._pair, played._queries), (0, None, []))

    def test_answers(self):
        for answer in (True, False, 2, -1, "1", None, 0.5, [1], b"\x01"):
            played = game("server", 1, 0)
            with self.assertRaises(GameError) as caught:
                played.finish(answer)
            self.assertEqual(str(caught.exception), kit.ANSWER, repr(answer))
            with self.assertRaises(GameError):
                played.finish(1)
        self.assertTrue(game("server", 1, 0).finish(1.0).won)  # the page sees the number 1
        played = game("server", 1, 0)
        played.finish(1)
        for call in (lambda: played.finish(1), lambda: played.query({"i0": 0, "i1": 1})):
            with self.assertRaises(GameError) as caught:
                call()
            self.assertEqual(str(caught.exception), kit.CLOSED)


class Runner(unittest.TestCase):
    def test_solution_starter_and_control_files(self):
        for bit in (0, 1):
            for mode in EXERCISES:
                outcome = play(SOLUTION, game(mode, bit, 0b00000000))
                self.assertTrue(outcome.won, (mode, bit))
            # Bits 2 and 6 of S both set: the XOR still names the book, the bit test alone is always wrong.
            self.assertTrue(play(SOLUTION, game("colluding", bit, 0b01000100)).won)
            self.assertFalse(play(CONTROL, game("colluding", bit, 0b01000100)).won)
        self.assertIn("# TODO", STARTER)
        self.assertEqual(play(STARTER, game("colluding", 1, 0)).guess, 0)

    def test_the_program_gets_only_query(self):
        for body, message in [
            ("return oracle._bit", "The oracle has no method '_bit'. This game offers: query."),
            ("return oracle.bit", "The oracle has no method 'bit'. This game offers: query."),
            ("return oracle.finish(1)", "The oracle has no method 'finish'. This game offers: query."),
            ("oracle._mode = 'colluding'\nreturn 1", "The oracle is read-only."),
        ]:
            self.assertTrue(stopped(program(body), game("server", 1, 0)).endswith(message), body)

    def test_the_game_is_not_in_the_program_process(self):
        search = program(
            "import gc, sys\n"
            "for value in gc.get_objects():\n"
            "    if type(value).__name__ == 'PirGame' or (isinstance(value, dict) and isinstance(value.get('_bit'), int) and isinstance(value.get('_mask_s'), int)):\n"
            "        raise RuntimeError('found the game')\n"
            "frame = sys._getframe()\n"
            "while frame is not None:\n"
            "    if any(type(v).__name__ == 'PirGame' for v in frame.f_locals.values()):\n"
            "        raise RuntimeError('found the game')\n"
            "    frame = frame.f_back\n"
            "return 1"
        )
        self.assertTrue(play(search, game("server", 1, 0)).won)
        # The same search finds a game that is in its own process.
        here = "class PirGame:\n    pass\n_kept = PirGame()\n" + search
        self.assertIn("found the game", stopped(here, game("server", 1, 0)))

    def test_page_conversions(self):
        colluding = "v = oracle.query({})\nreturn 0 if v['maskS'] ^ v['maskSPrime'] == 4 else 1"
        for argument in ('{"i0": 2.0, "i1": 6}', '{"i0": 2, "i1": 6, "note": "x"}', 'dict(i0=2, i1=6)'):
            for bit in (0, 1):
                self.assertTrue(play(program(colluding.format(argument)), game("colluding", bit, 0)).won, argument)
        self.assertTrue(play(program("return True"), game("server", 1, 0)).won)
        self.assertTrue(play(program("return False"), game("server", 0, 0)).won)

    def test_refusals_end_the_game_even_when_caught(self):
        cases = [
            ("try:\n    oracle.query({'i0': 2, 'i1': 2})\nexcept Exception:\n    pass\nreturn 1", MESSAGES["differ"]),
            ("oracle.query({'i0': 2, 'i1': 6})\ntry:\n    oracle.query({'i0': 2, 'i1': 6})\nexcept Exception:\n    pass\nreturn 1", MESSAGES["once"]),
            ("oracle.query(2, 6)\nreturn 1", MESSAGES["shape"]),
            ("oracle.query([2, 6])\nreturn 1", MESSAGES["shape"]),
            ("oracle.query()\nreturn 1", MESSAGES["shape"]),
            ("oracle.query({'i0': 2})\nreturn 1", MESSAGES["shape"]),
            ("oracle.query({'i0': 2.5, 'i1': 6})\nreturn 1", MESSAGES["range"]),
            ("oracle.query({'i0': True, 'i1': 6})\nreturn 1", MESSAGES["range"]),
            ("oracle.query({'i0': 8, 'i1': 6})\nreturn 1", MESSAGES["range"]),
            ("try:\n    oracle.query({'i0': 2**60, 'i1': 6})\nexcept Exception:\n    pass\nreturn 1", "is too large to send"),
            ("try:\n    oracle.query({1: 2})\nexcept Exception:\n    pass\nreturn 1", "Dictionary keys must be plain strings"),
            ("return 1.0", "adversary(oracle) must return the number 0 or 1."),
            ("return 2", "adversary(oracle) must return the number 0 or 1."),
            ("return '1'", "adversary(oracle) must return the number 0 or 1."),
            ("pass", "finished without returning anything"),
            ("raise ValueError('student test failure')", "Line 2: ValueError: student test failure"),
            ("raise SystemExit(0)", "SystemExit"),
        ]
        for bit in (0, 1):
            for body, message in cases:
                self.assertIn(message, stopped(program(body), game("server", bit, 0)), body)

    def test_async_programs_must_await(self):
        awaited = "async def adversary(oracle) -> int:\n    v = await oracle.query({'i0': 2, 'i1': 6})\n    return 1\n"
        self.assertTrue(play(awaited, game("server", 1, 0)).won)
        forgot = "async def adversary(oracle) -> int:\n    oracle.query({'i0': 2, 'i1': 6})\n    return 1\n"
        self.assertIn("Await every oracle.query call", stopped(forgot, game("server", 1, 0)))

    def test_time_limit(self):
        self.assertIn("took longer than 0.5 seconds", stopped(program("while True:\n    pass"), game("server", 1, 0), time_limit=0.5))

    def test_summary_counts_both_worlds(self):
        def outcome(bit, guess):
            return game("server", bit, 0).finish(guess)

        lines = run_game.summary("biased", [outcome(1, 1), outcome(1, 1), outcome(0, 0), outcome(0, 1)])
        self.assertEqual(lines[0], "biased: 3/4 correct guesses, success rate 75.00%")
        self.assertTrue(lines[1].startswith("signed advantage 2 x success - 1 = +0.5000"))
        self.assertIn("bit 1: 2 games, guess 0 in 0, guess 1 in 2", lines)
        self.assertIn("bit 0: 2 games, guess 0 in 1, guess 1 in 1", lines)
        self.assertIn("signed conditional gap P(guess 1 | bit 1) - P(guess 1 | bit 0) = +0.5000", lines)

    def test_run_game_as_a_command(self):
        def command(*arguments):
            return subprocess.run(
                [sys.executable, str(ROOT / "run_game.py"), *arguments],
                capture_output=True, text=True, cwd=tempfile.gettempdir(), timeout=120,
                env={**os.environ, "PYTHONDONTWRITEBYTECODE": "1"},
            )

        solution = str(ROOT / "solutions" / "mask_classifier.py")
        result = command(solution, "--mode", "colluding", "--trials", "12")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn("colluding: 12/12 correct guesses, success rate 100.00%", result.stdout)
        self.assertEqual(result.stdout.count("WIN "), 12)
        uniform = command(solution, "--trials", "40")
        self.assertEqual(uniform.returncode, 0, uniform.stderr)
        self.assertIn("server: ", uniform.stdout)
        with tempfile.TemporaryDirectory() as folder:
            cheat = Path(folder) / "cheat.py"
            cheat.write_text(program("return oracle.bit"), encoding="utf-8")
            refused = command(str(cheat), "--trials", "3")
        self.assertEqual(refused.returncode, 1)
        self.assertIn("game 1 stopped: Line 2: AttributeError: The oracle has no method 'bit'", refused.stdout)
        self.assertIn("never counted as a loss", refused.stdout)
        self.assertNotEqual(command(solution, "--trials", "0").returncode, 0)
        self.assertNotEqual(command(solution, "--mode", "pir-server").returncode, 0)


if __name__ == "__main__":
    unittest.main()
