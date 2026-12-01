"""Business rules for hosted zones and resource record sets.

Kept separate from the HTTP layer so the same rules apply to the REST API, zone-file imports and the
demo seed.
"""
from datetime import datetime, timezone

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from .. import models, schemas
from ..errors import conflict, invalid
from . import ids
from .validation import normalize_values, normalize_zone_name, resolve_record_name

ALIASABLE_TYPES = {"A", "AAAA", "CAA", "CNAME", "DS", "HTTPS", "MX", "NAPTR", "PTR", "SPF", "SRV", "SVCB", "TXT"}
SET_ID_REQUIRED = {"weighted", "latency", "failover", "geolocation", "multivalue", "ip_based", "geoproximity"}


# ---------------------------------------------------------------- serialization helpers
def record_sort_key(r: models.Record) -> tuple:
    """Route 53 lists records in DNS order: labels compared right-to-left, then type."""
    return (tuple(reversed(r.name.split("."))), r.type, r.set_identifier or "")


def zone_name_servers(db: Session, zone: models.HostedZone) -> list[str]:
    ns = db.scalar(
        select(models.Record).where(
            models.Record.zone_id == zone.id, models.Record.type == "NS", models.Record.name == zone.name
        )
    )
    return [v.rstrip(".") for v in ns.values] if ns else []


def zone_out(db: Session, zone: models.HostedZone, record_count: int | None = None) -> schemas.HostedZoneOut:
    if record_count is None:
        record_count = db.scalar(select(func.count()).select_from(models.Record).where(models.Record.zone_id == zone.id)) or 0
    return schemas.HostedZoneOut(
        id=zone.id,
        name=zone.name,
        description=zone.description,
        type=zone.type,
        tier=zone.tier,
        vpc_region=zone.vpc_region,
        vpc_id=zone.vpc_id,
        query_logging_arn=zone.query_logging_arn,
        created_by=zone.created_by,
        record_count=record_count,
        name_servers=zone_name_servers(db, zone) if zone.type == "public" else [],
        tags=[schemas.Tag(key=t.key, value=t.value) for t in zone.tags],
        created_at=zone.created_at,
        updated_at=zone.updated_at,
    )


def log_change(db: Session, zone_id: str, change_id: str, action: str, record: models.Record, user: str, before: dict | None = None) -> None:
    details = {"ttl": record.ttl, "values": record.values, "alias": record.alias, "routing_policy": record.routing_policy}
    if record.alias_target:
        details["alias_target"] = record.alias_target
    if before is not None:
        details["before"] = before
    db.add(
        models.ChangeLog(
            change_id=change_id,
            zone_id=zone_id,
            action=action,
            record_name=record.name,
            record_type=record.type,
            details=details,
            performed_by=user,
        )
    )


# ---------------------------------------------------------------- hosted zones
def create_zone(db: Session, account_id: str, payload: schemas.HostedZoneCreate, username: str) -> models.HostedZone:
    name = normalize_zone_name(payload.name)
    if payload.type == "private":
        if not payload.vpc_id or not payload.vpc_region:
            raise invalid("A private hosted zone must be associated with a VPC. Choose a Region and a VPC ID.", "InvalidVPCId")
    else:
        existing_public = db.scalar(
            select(func.count()).select_from(models.HostedZone).where(
                models.HostedZone.account_id == account_id,
                models.HostedZone.name == name,
                models.HostedZone.type == "public",
            )
        )
        # Route 53 allows duplicate public zones, but the console warns; we keep it simple and allow up to 1
        if existing_public:
            raise conflict(f"A public hosted zone named {name} already exists in this account.", "HostedZoneAlreadyExists")

    tag_keys = [t.key for t in payload.tags]
    if len(set(tag_keys)) != len(tag_keys):
        raise invalid("Tag keys must be unique.", "InvalidTagKey")

    zone = models.HostedZone(
        id=ids.hosted_zone_id(),
        account_id=account_id,
        name=name,
        description=payload.description.strip(),
        type=payload.type,
        tier=payload.tier,
        vpc_region=payload.vpc_region if payload.type == "private" else None,
        vpc_id=payload.vpc_id if payload.type == "private" else None,
        caller_reference=ids.change_id(),
        tags=[models.HostedZoneTag(key=t.key.strip(), value=t.value) for t in payload.tags],
    )
    db.add(zone)
    db.flush()

    servers = ids.name_servers(zone.id)
    ns = models.Record(
        id=ids.record_id(), zone_id=zone.id, name=name, type="NS", ttl=172800,
        values=[f"{s}." for s in servers], is_default=True,
    )
    soa = models.Record(
        id=ids.record_id(), zone_id=zone.id, name=name, type="SOA", ttl=900,
        values=[f"{servers[0]}. awsdns-hostmaster.amazon.com. 1 7200 900 1209600 86400"], is_default=True,
    )
    db.add_all([ns, soa])
    change = ids.change_id()
    log_change(db, zone.id, change, "CREATE", ns, username)
    log_change(db, zone.id, change, "CREATE", soa, username)
    return zone


def update_zone(db: Session, zone: models.HostedZone, payload: schemas.HostedZoneUpdate) -> models.HostedZone:
    if payload.description is not None:
        zone.description = payload.description.strip()
    if payload.tier is not None:
        if zone.tier == "advanced" and payload.tier == "standard":
            raise invalid("An Advanced hosted zone can't be downgraded to Standard.", "InvalidTierChange")
        zone.tier = payload.tier
    if payload.query_logging_arn is not None:
        zone.query_logging_arn = payload.query_logging_arn or None
    if payload.tags is not None:
        keys = [t.key.strip() for t in payload.tags]
        if len(set(keys)) != len(keys):
            raise invalid("Tag keys must be unique.", "InvalidTagKey")
        zone.tags.clear()
        db.flush()
        zone.tags.extend(models.HostedZoneTag(key=t.key.strip(), value=t.value) for t in payload.tags)
    zone.updated_at = datetime.now(timezone.utc)
    return zone


def ensure_zone_deletable(db: Session, zone: models.HostedZone) -> None:
    extra = db.scalar(
        select(func.count()).select_from(models.Record).where(
            models.Record.zone_id == zone.id, models.Record.is_default.is_(False)
        )
    )
    if extra:
        raise invalid(
            f"The specified hosted zone {zone.name} contains non-required resource record sets and so cannot be deleted. "
            "Delete all records except the default NS and SOA records first.",
            "HostedZoneNotEmpty",
        )


# ---------------------------------------------------------------- records
def _apply(record: models.Record, zone: models.HostedZone, rin: schemas.RecordIn) -> None:
    """Validate a RecordIn and copy it onto a Record (new or existing)."""
    rtype = rin.type
    name = resolve_record_name(rin.name, zone.name)

    if rin.alias:
        if rtype not in ALIASABLE_TYPES:
            raise invalid(f"Alias records of type {rtype} are not supported.", "InvalidChangeBatch")
        if not rin.alias_target or not rin.alias_target.dns_name.strip():
            raise invalid("Alias target is required for an alias record.", "InvalidChangeBatch")
        record.alias = True
        target = rin.alias_target.model_dump()
        target["dns_name"] = target["dns_name"].strip().rstrip(".").lower()
        record.alias_target = target
        record.values = []
        record.ttl = None
    else:
        if rin.ttl is None:
            raise invalid("TTL is required for a non-alias record.", "InvalidChangeBatch")
        record.alias = False
        record.alias_target = None
        record.values = normalize_values(rtype, rin.values)
        record.ttl = rin.ttl

    policy = rin.routing_policy
    if policy == "simple":
        record.set_identifier = None
        record.weight = record.region = record.failover = record.geolocation = None
    else:
        if not (rin.set_identifier or "").strip():
            raise invalid(f"Record ID (set identifier) is required for {policy} routing.", "InvalidChangeBatch")
        record.set_identifier = rin.set_identifier.strip()
        record.weight = rin.weight if policy == "weighted" else None
        record.region = rin.region if policy == "latency" else None
        record.failover = rin.failover if policy == "failover" else None
        record.geolocation = rin.geolocation if policy == "geolocation" else None
        if policy == "weighted" and rin.weight is None:
            raise invalid("Weight is required for weighted routing.", "InvalidChangeBatch")
        if policy == "latency" and not rin.region:
            raise invalid("Region is required for latency routing.", "InvalidChangeBatch")
        if policy == "failover" and not rin.failover:
            raise invalid("Failover record type (Primary/Secondary) is required for failover routing.", "InvalidChangeBatch")
        if policy == "geolocation" and not rin.geolocation:
            raise invalid("Location is required for geolocation routing.", "InvalidChangeBatch")
        if policy == "multivalue" and rin.alias:
            raise invalid("Multivalue answer routing can't be used with alias records.", "InvalidChangeBatch")

    record.name = name
    record.type = rtype
    record.routing_policy = policy
    record.health_check_id = rin.health_check_id or None
    record.protected = rin.protected


def _check_conflicts(zone: models.HostedZone, record: models.Record, others: list[models.Record]) -> None:
    label = f"{record.name}."
    if record.type == "SOA" and not record.is_default:
        raise invalid("You can't create an additional SOA record. Edit the existing SOA record instead.", "InvalidChangeBatch")
    if record.type == "CNAME" and record.name == zone.name:
        raise invalid(f"RRSet of type CNAME with DNS name {label} is not permitted at apex in zone {zone.name}.", "InvalidChangeBatch")

    for other in others:
        if other.id == record.id or other.name != record.name:
            continue
        if record.type == "CNAME" and other.type != "CNAME" or other.type == "CNAME" and record.type != "CNAME":
            raise invalid(
                f"RRSet of type {record.type} with DNS name {label} is not permitted because a conflicting RRSet of type "
                f"{other.type} with the same DNS name already exists in zone {zone.name}.",
                "InvalidChangeBatch",
            )
        if other.type != record.type:
            continue
        if other.routing_policy != record.routing_policy:
            raise invalid(
                f"RRSet with DNS name {label}, type {record.type} cannot be created because a RRSet with the same name "
                f"and type but a different routing policy ({other.routing_policy}) already exists.",
                "InvalidChangeBatch",
            )
        if record.routing_policy == "simple" or (other.set_identifier or "") == (record.set_identifier or ""):
            ident = f" and SetIdentifier {record.set_identifier}" if record.set_identifier else ""
            raise invalid(
                f"Tried to create resource record set [name='{label}', type='{record.type}'{ident}] but it already exists.",
                "InvalidChangeBatch",
            )


def zone_records(db: Session, zone_id: str) -> list[models.Record]:
    return list(db.scalars(select(models.Record).where(models.Record.zone_id == zone_id)))


def create_records(db: Session, zone: models.HostedZone, items: list[schemas.RecordIn], username: str) -> list[models.Record]:
    existing = zone_records(db, zone.id)
    created: list[models.Record] = []
    change = ids.change_id()
    for idx, rin in enumerate(items, start=1):
        record = models.Record(id=ids.record_id(), zone_id=zone.id)
        try:
            _apply(record, zone, rin)
            _check_conflicts(zone, record, existing + created)
        except Exception as exc:  # prefix the record number so the console can point at the right form
            if len(items) > 1 and hasattr(exc, "detail") and isinstance(exc.detail, dict):
                exc.detail["message"] = f"Record {idx}: {exc.detail['message']}"
                exc.detail["index"] = idx - 1
            raise
        created.append(record)
    for record in created:
        db.add(record)
        log_change(db, zone.id, change, "CREATE", record, username)
    zone.updated_at = datetime.now(timezone.utc)
    return created


def _snapshot(record: models.Record) -> dict:
    return {"name": record.name, "type": record.type, "ttl": record.ttl, "values": list(record.values), "alias_target": record.alias_target, "routing_policy": record.routing_policy}


def update_record(db: Session, zone: models.HostedZone, record: models.Record, rin: schemas.RecordIn, username: str) -> models.Record:
    if record.protected and rin.protected:
        raise invalid("This record is protected. Remove record protection before you edit it.", "RecordProtected")
    before = _snapshot(record)
    if record.is_default:
        # The apex SOA and NS records can only have their values/TTL changed.
        if rin.type != record.type or resolve_record_name(rin.name, zone.name) != record.name or rin.alias or rin.routing_policy != "simple":
            raise invalid(f"You can only change the value and TTL of the default {record.type} record.", "InvalidChangeBatch")
    with db.no_autoflush:
        _apply(record, zone, rin)
        _check_conflicts(zone, record, zone_records(db, zone.id))
    log_change(db, zone.id, ids.change_id(), "UPSERT", record, username, before=before)
    zone.updated_at = datetime.now(timezone.utc)
    return record


def delete_records(db: Session, zone: models.HostedZone, records: list[models.Record], username: str) -> None:
    change = ids.change_id()
    for record in records:
        if record.is_default:
            raise invalid(
                f"A HostedZone must contain at least one NS record and one SOA record for the zone apex. "
                f"You can't delete the {record.type} record named {record.name}.",
                "InvalidChangeBatch",
            )
        if record.protected:
            raise invalid(f"Record {record.name} ({record.type}) is protected. Remove record protection before you delete it.", "RecordProtected")
    for record in records:
        log_change(db, zone.id, change, "DELETE", record, username)
        db.delete(record)
    zone.updated_at = datetime.now(timezone.utc)
