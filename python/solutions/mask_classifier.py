def adversary(oracle) -> int:
    i0, i1 = 2, 6
    view = oracle.query({"i0": i0, "i1": i1})
    if "maskS" in view:
        # Colluding servers: S XOR S' has one bit set,
        # the bit of the fetched book.
        difference = view["maskS"] ^ view["maskSPrime"]
        return 0 if difference == (1 << i0) else 1
    # One server: the fetched book's bit was flipped.
    # A biased S has mostly 0 bits, so a 1 there
    # points to the fetched book.
    bit0 = (view["maskSPrime"] >> i0) & 1
    bit1 = (view["maskSPrime"] >> i1) & 1
    return 0 if bit0 >= bit1 else 1
