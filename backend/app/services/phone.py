from __future__ import annotations

import re

MASK_RE = re.compile(r"^\+65\s*(\d)\d{3}\s*(\d{4})$")


def normalize_sg_phone(raw: str) -> tuple[str, str]:
    """
    Validates and normalizes a Singapore mobile number to '+65 XXXX XXXX'
    and returns '(normalized, masked)'.
    """
    if not raw or not str(raw).strip():
        raise ValueError("Missing phone number")

    cleaned = str(raw).strip().lstrip("'")
    cleaned = re.sub(r"[\s\-().]", "", cleaned)

    if not re.fullmatch(r"\+?\d+", cleaned):
        raise ValueError("Phone number contains invalid characters")

    if cleaned.startswith("+65"):
        local_eight = cleaned[3:]
    elif cleaned.startswith("65") and len(cleaned) == 10:
        local_eight = cleaned[2:]
    elif not cleaned.startswith("+") and len(cleaned) == 8:
        local_eight = cleaned
    else:
        raise ValueError("Expected Singapore +65 mobile number (8 digits starting with 8 or 9)")

    if not re.fullmatch(r"[89]\d{7}", local_eight):
        raise ValueError("Singapore mobile numbers must start with 8 or 9")

    normalized = f"+65 {local_eight[:4]} {local_eight[4:]}"
    return normalized, mask_sg_phone(normalized)


def mask_sg_phone(normalized: str) -> str:
    match = MASK_RE.match(normalized)
    if match:
        return f"+65 {match.group(1)}*** {match.group(2)}"
    digits = re.sub(r"\D", "", normalized)
    if len(digits) >= 4:
        return f"**** {digits[-4:]}"
    return "****"


def _to_base36(value: int) -> str:
    alphabet = "0123456789abcdefghijklmnopqrstuvwxyz"
    if value == 0:
        return "0"
    chars: list[str] = []
    n = value
    while n > 0:
        n, rem = divmod(n, 36)
        chars.append(alphabet[rem])
    return "".join(reversed(chars))


def _imul32(a: int, b: int) -> int:
    return ((a & 0xFFFFFFFF) * (b & 0xFFFFFFFF)) & 0xFFFFFFFF


def generate_deterministic_token(normalized_phone: str, prefix: str = "ib_") -> str:
    """
    Matches the Stage 1 frontend deterministic token generator bit-for-bit so
    client-imported and server-synced records always share identical onboarding tokens.
    """
    text = f"internbridge::v1::{normalized_phone.strip()}"
    h1 = 0x811C9DC5
    h2 = 0x01000193

    for idx, ch in enumerate(text):
        code = ord(ch)
        h1 ^= code
        h1 = _imul32(h1, 0x01000193)
        h2 ^= code + idx * 31
        h2 = _imul32(h2, 0x85EBCA6B)

    h1 ^= h1 >> 16
    h1 = _imul32(h1, 0x7FEB352D)
    h1 ^= h1 >> 15

    h2 ^= h2 >> 13
    h2 = _imul32(h2, 0xC2B2AE35)
    h2 ^= h2 >> 16

    part1 = _to_base36(h1 & 0xFFFFFFFF).rjust(4, "0")[-4:]
    part2 = _to_base36(h2 & 0xFFFFFFFF).rjust(4, "0")[-4:]
    return f"{prefix}{part1}{part2}"


def build_deep_link(token: str, bot_username: str) -> tuple[str, str]:
    clean = bot_username.strip().lstrip("@") or "internbridge_bot"
    display = f"t.me/{clean}?start={token}"
    return display, f"https://{display}"
