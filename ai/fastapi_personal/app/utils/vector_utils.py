from __future__ import annotations

import math
from typing import Iterable, List


def l2_normalize(vector: Iterable[float]) -> List[float]:
    vec = [float(x) for x in vector]
    norm = math.sqrt(sum(x * x for x in vec))
    if norm == 0:
        return vec
    return [x / norm for x in vec]


def cosine_similarity(a: Iterable[float], b: Iterable[float]) -> float:
    va = [float(x) for x in a]
    vb = [float(x) for x in b]

    if len(va) != len(vb):
        raise ValueError(f"Vector length mismatch: {len(va)} != {len(vb)}")

    dot = sum(x * y for x, y in zip(va, vb))
    norm_a = math.sqrt(sum(x * x for x in va))
    norm_b = math.sqrt(sum(x * x for x in vb))

    if norm_a == 0 or norm_b == 0:
        return 0.0

    return dot / (norm_a * norm_b)