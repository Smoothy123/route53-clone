"""Domain-name and record-value validation modelled on Route 53's rules."""
import ipaddress
import re

from ..errors import invalid

_LABEL_RE = re.compile(r"^[a-z0-9_]([a-z0-9_-]{0,61}[a-z0-9_])?$")
_HOST_LABEL_RE = re.compile(r"^(\*|[a-z0-9_]([a-z0-9_-]{0,61}[a-z0-9_])?)$")
CAA_TAGS = {"issue", "issuewild", "iodef", "issuemail", "issuevmc", "contactemail", "contactphone"}


def normalize_zone_name(raw: str) -> str:
    name = raw.strip().lower().rstrip(".")
    if not name:
        raise invalid("Domain name is required.", "InvalidDomainName")
    if len(name) > 253:
        raise invalid("Domain name can't be longer than 255 characters, including dots.", "InvalidDomainName")
    labels = name.split(".")
    for label in labels:
        if not _LABEL_RE.match(label):
            raise invalid(
                f"'{raw}' is not a valid domain name. Each label must be 1-63 characters of a-z, 0-9, - (hyphen) "
                "and can't start or end with a hyphen.",
                "InvalidDomainName",
            )
    if len(labels) < 2:
        raise invalid(f"'{raw}' is not a valid domain name. Enter a fully qualified domain name, such as example.com.", "InvalidDomainName")
    return name


def resolve_record_name(raw: str, zone_name: str) -> str:
    """Turn the console's 'subdomain' input (or a FQDN) into a fully-qualified name inside the zone."""
    value = (raw or "").strip().lower()
    if value in ("", "@"):
        return zone_name
    if value.endswith("."):
        fqdn = value.rstrip(".")
    elif value == zone_name or value.endswith("." + zone_name):
        fqdn = value
    else:
        fqdn = f"{value}.{zone_name}"
    if not (fqdn == zone_name or fqdn.endswith("." + zone_name)):
        raise invalid(f"RRSet with DNS name {fqdn}. is not permitted in zone {zone_name}.", "InvalidChangeBatch")
    if len(fqdn) > 253:
        raise invalid("Record name is too long.", "InvalidChangeBatch")
    for i, label in enumerate(fqdn.split(".")):
        if not _HOST_LABEL_RE.match(label) or (label == "*" and i != 0):
            raise invalid(f"Record name '{raw}' contains an invalid label '{label}'.", "InvalidChangeBatch")
    return fqdn


def _check_hostname(value: str, rtype: str) -> str:
    host = value.strip()
    bare = host.rstrip(".").lower()
    if not bare or len(bare) > 253 or any(not _HOST_LABEL_RE.match(lbl) for lbl in bare.split(".")):
        raise invalid(f"Invalid Resource Record: '{value}' is not a valid domain name for a {rtype} record.", "InvalidChangeBatch")
    return host


def _int_in(token: str, lo: int, hi: int, field: str, rtype: str) -> int:
    try:
        n = int(token)
    except ValueError:
        raise invalid(f"Invalid Resource Record: {rtype} {field} '{token}' must be an integer.", "InvalidChangeBatch") from None
    if not lo <= n <= hi:
        raise invalid(f"Invalid Resource Record: {rtype} {field} must be between {lo} and {hi}.", "InvalidChangeBatch")
    return n


def _quote(text: str) -> str:
    text = text.strip()
    if len(text) >= 2 and text.startswith('"') and text.endswith('"'):
        return text
    return '"' + text.replace('"', '\\"') + '"'


def normalize_values(rtype: str, values: list[str]) -> list[str]:
    cleaned = [v.strip() for v in values if v and v.strip()]
    if not cleaned:
        raise invalid("Invalid Resource Record: value is required.", "InvalidChangeBatch")
    if len(set(cleaned)) != len(cleaned):
        raise invalid("Duplicate Resource Record values are not allowed.", "InvalidChangeBatch")

    out: list[str] = []
    for v in cleaned:
        if rtype == "A":
            try:
                ipaddress.IPv4Address(v)
            except ValueError:
                raise invalid(f"Invalid Resource Record: FATAL problem: ARRDATAIllegalIPv4Address (Value is not a valid IPv4 address) encountered with '{v}'", "InvalidChangeBatch") from None
            out.append(v)
        elif rtype == "AAAA":
            try:
                out.append(str(ipaddress.IPv6Address(v)))
            except ValueError:
                raise invalid(f"Invalid Resource Record: FATAL problem: AAAARRDATAIllegalIPv6Address (Value is not a valid IPv6 address) encountered with '{v}'", "InvalidChangeBatch") from None
        elif rtype in ("CNAME", "NS", "PTR"):
            out.append(_check_hostname(v, rtype))
        elif rtype == "MX":
            parts = v.split()
            if len(parts) != 2:
                raise invalid(f"Invalid Resource Record: MX value '{v}' must be in the format [priority] [mail server host name].", "InvalidChangeBatch")
            _int_in(parts[0], 0, 65535, "priority", rtype)
            _check_hostname(parts[1], rtype)
            out.append(f"{int(parts[0])} {parts[1]}")
        elif rtype == "SRV":
            parts = v.split()
            if len(parts) != 4:
                raise invalid(f"Invalid Resource Record: SRV value '{v}' must be in the format [priority] [weight] [port] [server host name].", "InvalidChangeBatch")
            for token, field in zip(parts[:3], ("priority", "weight", "port")):
                _int_in(token, 0, 65535, field, rtype)
            _check_hostname(parts[3], rtype)
            out.append(" ".join([str(int(p)) for p in parts[:3]] + [parts[3]]))
        elif rtype == "CAA":
            parts = v.split(None, 2)
            if len(parts) != 3:
                raise invalid(f"Invalid Resource Record: CAA value '{v}' must be in the format [flags] [tag] [\"value\"].", "InvalidChangeBatch")
            _int_in(parts[0], 0, 255, "flags", rtype)
            if parts[1].lower() not in CAA_TAGS:
                raise invalid(f"Invalid Resource Record: CAA tag '{parts[1]}' must be one of {', '.join(sorted(CAA_TAGS))}.", "InvalidChangeBatch")
            out.append(f"{int(parts[0])} {parts[1].lower()} {_quote(parts[2])}")
        elif rtype in ("TXT", "SPF"):
            q = _quote(v)
            if len(q) > 4000:
                raise invalid("Invalid Resource Record: TXT value is too long.", "InvalidChangeBatch")
            out.append(q)
        elif rtype == "SOA":
            parts = v.split()
            if len(parts) != 7:
                raise invalid("Invalid Resource Record: SOA value must have 7 fields: [authority-domain] [hostmaster-email] [serial] [refresh] [retry] [expire] [negative caching TTL].", "InvalidChangeBatch")
            for token, field in zip(parts[2:], ("serial", "refresh", "retry", "expire", "minimum")):
                _int_in(token, 0, 4294967295, field, rtype)
            out.append(" ".join(parts))
        else:  # DS, HTTPS, SVCB, TLSA, SSHFP, NAPTR — accepted as free-form RDATA
            out.append(" ".join(v.split()))

    if rtype in ("CNAME", "SOA") and len(out) > 1:
        raise invalid(f"Invalid Resource Record: a {rtype} record can only have one value.", "InvalidChangeBatch")
    return out
