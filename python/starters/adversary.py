def adversary(oracle) -> int:
    # Pick two different books from 0 to 7.
    i0, i1 = 2, 6
    view = oracle.query({"i0": i0, "i1": i1})
    # view["maskSPrime"] is S', the mask server 2 got.
    # Bit j of a mask is book j. When the servers
    # collude, view["maskS"] is S as well.
    print(view)
    # TODO: decide which book was fetched.
    return 0  # 0 means book i0, 1 means book i1
