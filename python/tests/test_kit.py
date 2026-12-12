import json
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from labkit.game import GameError, PirGame, fixture_view
from solutions.mask_classifier import adversary


class KitTests(unittest.TestCase):
    def test_shared_browser_python_fixtures(self):
        cases = json.loads((ROOT / "fixtures" / "vectors.json").read_text(encoding="utf-8"))
        for case in cases:
            self.assertEqual(fixture_view(case), case["view"])
            game = PirGame(case["mode"], bit=case["bit"], mask_s=case["maskS"])
            self.assertEqual(game.query(case["pair"]), case["view"])

    def test_contract_and_sticky_failures(self):
        game = PirGame("server", bit=0, mask_s=0)
        with self.assertRaisesRegex(GameError, "i0 and i1 must differ"):
            game.query({"i0": 2, "i1": 2})
        with self.assertRaisesRegex(GameError, "i0 and i1 must differ"):
            game.query({"i0": 2, "i1": 6})
        for answer in (True, False, -1, 2, "0", None):
            invalid = PirGame("server", bit=0, mask_s=0)
            with self.assertRaisesRegex(GameError, "Return exactly 0"):
                invalid.finish(answer)

    def test_named_classifier_is_exact_for_uniform_and_biased_distributions(self):
        uniform = 0
        for bit in (0, 1):
            for mask in range(256):
                game = PirGame("server", bit=bit, mask_s=mask)
                uniform += int(game.finish(adversary(game)))
        self.assertEqual(uniform, 256)

        weighted = 0.0
        for bit in (0, 1):
            for bit2, bit6 in ((0, 0), (0, 1), (1, 0), (1, 1)):
                mask = (bit2 << 2) | (bit6 << 6)
                weight = 0.5 * (0.25 if bit2 else 0.75) * (0.25 if bit6 else 0.75)
                game = PirGame("biased", bit=bit, mask_s=mask)
                weighted += weight * int(game.finish(adversary(game)))
        self.assertAlmostEqual(weighted, 0.75)

    def test_named_classifier_wins_every_colluding_game(self):
        for bit in (0, 1):
            for mask in range(256):
                game = PirGame("colluding", bit=bit, mask_s=mask)
                self.assertTrue(game.finish(adversary(game)))


if __name__ == "__main__":
    unittest.main()
