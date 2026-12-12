"""Byte helpers shared with the browser Python editor."""

__all__ = ["hex", "xor", "blocks", "concat", "equal", "complement"]


def hex(text):
    if not isinstance(text, str):
        raise TypeError("hex: pass hexadecimal text.")
    return bytes.fromhex(text)


def _as_bytes(value, name, helper):
    if isinstance(value, (bytes, bytearray, memoryview)):
        return bytes(value)
    if isinstance(value, (list, tuple)) and all(type(item) is int and 0 <= item <= 255 for item in value):
        return bytes(value)
    raise TypeError(f"{helper}: {name} must be bytes or byte values.")


def xor(*parts):
    arrays = [_as_bytes(part, f"argument {index + 1}", "xor") for index, part in enumerate(parts)]
    if len(arrays) < 2 or any(len(part) != len(arrays[0]) for part in arrays[1:]):
        raise ValueError("xor: give at least two equal-length byte strings.")
    result = bytearray(arrays[0])
    for part in arrays[1:]:
        for index, value in enumerate(part):
            result[index] ^= value
    return bytes(result)


def blocks(data, size=16):
    data = _as_bytes(data, "data", "blocks")
    if type(size) is not int or size < 1 or len(data) % size:
        raise ValueError("blocks: data must split into whole positive-size blocks.")
    return [data[index:index + size] for index in range(0, len(data), size)]


def concat(*parts):
    return b"".join(_as_bytes(part, f"argument {index + 1}", "concat") for index, part in enumerate(parts))


def equal(left, right):
    return _as_bytes(left, "left", "equal") == _as_bytes(right, "right", "equal")


def complement(data):
    return bytes(value ^ 0xFF for value in _as_bytes(data, "data", "complement"))
