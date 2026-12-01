"""BIND zone-file import/export."""
import json
from datetime import datetime, timezone

import dns.exception
import dns.name
import dns.rdataclass
import dns.rdatatype
import dns.zone

from .. import models, schemas

SUPPORTED = {"A", "AAAA", "CAA", "CNAME", "DS", "HTTPS", "MX", "NAPTR", "NS", "PTR", "SPF", "SRV", "SSHFP", "SVCB", "TLSA", "TXT"}
_HOSTNAME_TYPES = {"CNAME", "NS", "PTR"}


def _clean_value(rtype: str, text: str) -> str:
    if rtype in _HOSTNAME_TYPES:
        return text.rstrip(".")
    if rtype in ("MX", "SRV"):
        parts = text.split()
        parts[-1] = parts[-1].rstrip(".") or "."
        return " ".join(parts)
    return text


def parse_zone_file(text: str, zone_name: str) -> schemas.ZoneFilePreview:
    """Parse BIND zone-file text into RecordIn objects.

    Like the Route 53 console, SOA records and NS records at the zone apex are skipped because the hosted
    zone already has them.
    """
    records: list[schemas.RecordIn] = []
    skipped: list[str] = []
    errors: list[str] = []
    if not text.strip():
        return schemas.ZoneFilePreview(records=records, skipped=skipped, errors=errors)

    origin = dns.name.from_text(zone_name)
    try:
        zone = dns.zone.from_text(text, origin=origin, relativize=False, check_origin=False)
    except dns.exception.SyntaxError as exc:
        errors.append(f"Zone file syntax error: {exc}")
        return schemas.ZoneFilePreview(records=records, skipped=skipped, errors=errors)
    except dns.exception.DNSException as exc:
        errors.append(f"Zone file couldn't be parsed: {exc}")
        return schemas.ZoneFilePreview(records=records, skipped=skipped, errors=errors)

    for name, node in zone.nodes.items():
        fqdn = name.to_text().rstrip(".").lower()
        if not (fqdn == zone_name or fqdn.endswith("." + zone_name)):
            errors.append(f"{fqdn} is outside of the zone {zone_name}.")
            continue
        for rdataset in node.rdatasets:
            if rdataset.rdclass != dns.rdataclass.IN:
                continue
            rtype = dns.rdatatype.to_text(rdataset.rdtype)
            if rtype == "SOA" or (rtype == "NS" and fqdn == zone_name):
                skipped.append(f"{fqdn} {rtype} (default record already exists)")
                continue
            if rtype not in SUPPORTED:
                skipped.append(f"{fqdn} {rtype} (unsupported record type)")
                continue
            values = [_clean_value(rtype, rd.to_text()) for rd in rdataset]
            records.append(schemas.RecordIn(name=fqdn + ".", type=rtype, ttl=rdataset.ttl, values=values))

    records.sort(key=lambda r: (tuple(reversed(r.name.rstrip(".").split("."))), r.type))
    return schemas.ZoneFilePreview(records=records, skipped=skipped, errors=errors)


def _abs(value: str) -> str:
    return value if value.endswith(".") else value + "."


def export_bind(zone: models.HostedZone, records: list[models.Record]) -> str:
    lines = [
        f"; Zone file for {zone.name} exported from Route 53 Clone",
        f"; Hosted zone ID: {zone.id}  Exported: {datetime.now(timezone.utc).strftime('%Y-%m-%d %H:%M:%S UTC')}",
        f"$ORIGIN {zone.name}.",
        "",
    ]
    for r in records:
        if r.alias:
            target = (r.alias_target or {}).get("dns_name", "")
            lines.append(f"; ALIAS {r.name}. {r.type} -> {target} (alias records have no BIND equivalent)")
            continue
        comment = f" ; {r.routing_policy} routing, set id {r.set_identifier}" if r.set_identifier else ""
        for v in r.values:
            value = v
            if r.type in _HOSTNAME_TYPES:
                value = _abs(v)
            elif r.type in ("MX", "SRV"):
                parts = v.split()
                parts[-1] = _abs(parts[-1])
                value = " ".join(parts)
            elif r.type == "SOA":
                parts = v.split()
                parts[0], parts[1] = _abs(parts[0]), _abs(parts[1])
                value = " ".join(parts)
            lines.append(f"{r.name}.\t{r.ttl}\tIN\t{r.type}\t{value}{comment}")
    return "\n".join(lines) + "\n"


def export_json(zone_out: schemas.HostedZoneOut, records: list[schemas.RecordOut]) -> str:
    payload = {
        "HostedZone": {
            "Id": f"/hostedzone/{zone_out.id}",
            "Name": f"{zone_out.name}.",
            "Config": {"Comment": zone_out.description, "PrivateZone": zone_out.type == "private"},
            "ResourceRecordSetCount": zone_out.record_count,
        },
        "ResourceRecordSets": [
            {
                k: v
                for k, v in {
                    "Name": f"{r.name}.",
                    "Type": r.type,
                    "SetIdentifier": r.set_identifier,
                    "Weight": r.weight,
                    "Region": r.region,
                    "Failover": r.failover,
                    "TTL": r.ttl,
                    "ResourceRecords": [{"Value": v} for v in r.values] if not r.alias else None,
                    "AliasTarget": {
                        "HostedZoneId": r.alias_target.hosted_zone_id,
                        "DNSName": f"{r.alias_target.dns_name}.",
                        "EvaluateTargetHealth": r.alias_target.evaluate_target_health,
                    }
                    if r.alias and r.alias_target
                    else None,
                    "HealthCheckId": r.health_check_id,
                }.items()
                if v is not None
            }
            for r in records
        ],
    }
    return json.dumps(payload, indent=2)
