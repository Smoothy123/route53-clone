import secrets
import string

_ALPHABET = string.ascii_uppercase + string.digits


def _rand(n: int) -> str:
    return "".join(secrets.choice(_ALPHABET) for _ in range(n))


def hosted_zone_id() -> str:
    """Route 53 style hosted zone id, e.g. Z0289227IH4AIB5Y41KAY."""
    return "Z" + _rand(20)


def record_id() -> str:
    return "R" + _rand(15)


def change_id() -> str:
    return "C" + _rand(20)


def name_servers(seed: str) -> list[str]:
    """Deterministic, realistic-looking delegation set for a zone."""
    h = sum(ord(c) * (i + 1) for i, c in enumerate(seed))
    tlds = ["com", "net", "org", "co.uk"]
    return [f"ns-{(h * (i + 3)) % 2048}.awsdns-{(h * (i + 7)) % 64:02d}.{tld}" for i, tld in enumerate(tlds)]
