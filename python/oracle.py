"""The Patron Shield Challenge games for run_game.py.

    server     the page's "One server, the scheme as specified"
    biased     the page's "One server, a biased mask"
    colluding  the page's "Two servers colluding"
"""

from labkit.game import MODES, PirGame

EXERCISES = MODES


def create_game(mode="server"):
    """A fresh game with a fresh coin and mask from the secrets module."""
    return PirGame(mode)


__all__ = ["EXERCISES", "create_game"]
