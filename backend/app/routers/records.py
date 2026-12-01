from typing import Literal

from fastapi import APIRouter, Depends, Query, Response
from sqlalchemy import select
from sqlalchemy.orm import Session

from .. import models, schemas
from ..database import get_db
from ..errors import invalid, not_found
from ..security import current_user
from ..services import records as svc
from ..services import zonefile
from .hosted_zones import get_zone

router = APIRouter(prefix="/api/hostedzones/{zone_id}", tags=["records"])

SORT_KEYS = {
    "name": svc.record_sort_key,
    "type": lambda r: (r.type, svc.record_sort_key(r)),
    "ttl": lambda r: (r.ttl if r.ttl is not None else -1, svc.record_sort_key(r)),
    "routing_policy": lambda r: (r.routing_policy, svc.record_sort_key(r)),
    "differentiator": lambda r: (str(r.weight if r.weight is not None else r.region or r.failover or r.geolocation or ""), svc.record_sort_key(r)),
    "alias": lambda r: (r.alias, svc.record_sort_key(r)),
    "health_check_id": lambda r: (r.health_check_id or "", svc.record_sort_key(r)),
    "evaluate": lambda r: (bool(r.alias_target and r.alias_target.get("evaluate_target_health")), svc.record_sort_key(r)),
    "set_identifier": lambda r: (r.set_identifier or "", svc.record_sort_key(r)),
    "protected": lambda r: (r.protected, svc.record_sort_key(r)),
    "value": lambda r: ((r.values[0] if r.values else (r.alias_target or {}).get("dns_name", "")), svc.record_sort_key(r)),
}


def _matches(r: models.Record, needle: str) -> bool:
    hay = [r.name, r.type, r.routing_policy, r.set_identifier or "", r.id, str(r.ttl or ""), *r.values]
    if r.alias_target:
        hay.append(r.alias_target.get("dns_name", ""))
    return any(needle in h.lower() for h in hay)


@router.get("/records", response_model=schemas.Page[schemas.RecordOut])
def list_records(
    zone_id: str,
    search: list[str] = Query(default=[], description="Case-insensitive match on name, type, value, routing policy, set identifier; repeat to AND terms"),
    type: list[str] = Query(default=[], description="Filter by one or more record types"),
    routing_policy: list[str] = Query(default=[]),
    alias: Literal["yes", "no"] | None = None,
    sort_by: str = "name",
    sort_dir: Literal["asc", "desc"] = "asc",
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=1000),
    user: models.User = Depends(current_user),
    db: Session = Depends(get_db),
):
    get_zone(zone_id, user, db)
    stmt = select(models.Record).where(models.Record.zone_id == zone_id)
    if type:
        stmt = stmt.where(models.Record.type.in_([t.upper() for t in type]))
    if routing_policy:
        stmt = stmt.where(models.Record.routing_policy.in_(routing_policy))
    if alias:
        stmt = stmt.where(models.Record.alias.is_(alias == "yes"))
    rows = list(db.scalars(stmt))
    for needle in (t.strip().lower() for t in search):
        if needle:
            rows = [r for r in rows if _matches(r, needle)]
    # DNS-order sorting needs label reversal, which is simplest in Python. Zones hold at most a few
    # thousand records (Route 53's default quota is 10,000) so this stays cheap.
    rows.sort(key=SORT_KEYS.get(sort_by, svc.record_sort_key), reverse=sort_dir == "desc")
    start = (page - 1) * page_size
    return schemas.Page(items=rows[start : start + page_size], total=len(rows), page=page, page_size=page_size)


@router.post("/records", response_model=list[schemas.RecordOut], status_code=201)
def create_records(zone_id: str, body: schemas.RecordsCreate, user: models.User = Depends(current_user), db: Session = Depends(get_db)):
    zone = get_zone(zone_id, user, db)
    created = svc.create_records(db, zone, body.records, user.username)
    db.commit()
    return created


@router.post("/records/batch-delete", response_model=schemas.BatchResult)
def batch_delete_records(zone_id: str, body: schemas.BatchIds, user: models.User = Depends(current_user), db: Session = Depends(get_db)):
    zone = get_zone(zone_id, user, db)
    recs = list(db.scalars(select(models.Record).where(models.Record.zone_id == zone_id, models.Record.id.in_(body.ids))))
    missing = set(body.ids) - {r.id for r in recs}
    if missing:
        raise not_found("Resource Record Set", ", ".join(sorted(missing)))
    svc.delete_records(db, zone, recs, user.username)  # all-or-nothing, like a Route 53 change batch
    db.commit()
    return schemas.BatchResult(succeeded=[r.id for r in recs], failed=[])


@router.post("/records/protection", response_model=list[schemas.RecordOut])
def set_protection(zone_id: str, body: schemas.RecordProtection, user: models.User = Depends(current_user), db: Session = Depends(get_db)):
    get_zone(zone_id, user, db)
    recs = list(db.scalars(select(models.Record).where(models.Record.zone_id == zone_id, models.Record.id.in_(body.ids))))
    if not recs:
        raise invalid("No matching records.")
    for r in recs:
        r.protected = body.protected
    db.commit()
    return recs


def _get_record(zone_id: str, record_id: str, db: Session) -> models.Record:
    record = db.get(models.Record, record_id)
    if record is None or record.zone_id != zone_id:
        raise not_found("Resource Record Set", record_id)
    return record


@router.get("/records/{record_id}", response_model=schemas.RecordOut)
def read_record(zone_id: str, record_id: str, user: models.User = Depends(current_user), db: Session = Depends(get_db)):
    get_zone(zone_id, user, db)
    return _get_record(zone_id, record_id, db)


@router.put("/records/{record_id}", response_model=schemas.RecordOut)
def update_record(zone_id: str, record_id: str, body: schemas.RecordIn, user: models.User = Depends(current_user), db: Session = Depends(get_db)):
    zone = get_zone(zone_id, user, db)
    record = svc.update_record(db, zone, _get_record(zone_id, record_id, db), body, user.username)
    db.commit()
    db.refresh(record)
    return record


@router.delete("/records/{record_id}", status_code=204)
def delete_record(zone_id: str, record_id: str, user: models.User = Depends(current_user), db: Session = Depends(get_db)):
    zone = get_zone(zone_id, user, db)
    svc.delete_records(db, zone, [_get_record(zone_id, record_id, db)], user.username)
    db.commit()
    return Response(status_code=204)


@router.post("/zonefile/preview", response_model=schemas.ZoneFilePreview)
def preview_zone_file(zone_id: str, body: schemas.ZoneFileRequest, user: models.User = Depends(current_user), db: Session = Depends(get_db)):
    zone = get_zone(zone_id, user, db)
    return zonefile.parse_zone_file(body.zone_file, zone.name)


@router.post("/zonefile/import", response_model=schemas.ImportResult, status_code=201)
def import_zone_file(zone_id: str, body: schemas.ZoneFileRequest, user: models.User = Depends(current_user), db: Session = Depends(get_db)):
    zone = get_zone(zone_id, user, db)
    preview = zonefile.parse_zone_file(body.zone_file, zone.name)
    if preview.errors:
        raise invalid(" ".join(preview.errors), "InvalidZoneFile")
    if not preview.records:
        raise invalid("The zone file doesn't contain any records to import.", "InvalidZoneFile")
    # Route 53 fails the whole import if any record already exists — create_records enforces that.
    svc.create_records(db, zone, preview.records, user.username)
    db.commit()
    return schemas.ImportResult(created=len(preview.records), skipped=preview.skipped)
