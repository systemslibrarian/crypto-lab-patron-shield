"""Public constructor for the Patron Shield Challenge kit."""

from labkit.game import PirGame, fixture_view


def create_game(mode="server"):
    return PirGame(mode)


__all__ = ["create_game", "fixture_view"]
