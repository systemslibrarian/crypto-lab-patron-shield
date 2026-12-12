def adversary(oracle) -> int:
    view = oracle.query({"i0": 2, "i1": 6})
    _ = view
    return 0
