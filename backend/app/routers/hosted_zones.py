from typing import Literal

from fastapi import APIRouter, Depends, Query, Response
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from .. import models, schemas
from ..database import get_db
from ..errors import ApiException, not_found
from ..security import current_user
from ..services import records as svc
from ..services import zonefile

router = APIRouter(prefix="/api/hostedzones", tags=["hosted zones"])

SORTABLE = {
    "name": models.HostedZone.name,
    "type": models.HostedZone.type,
    "tier": models.HostedZone.tier,
    "description": models.HostedZone.description,
    "created_at": models.HostedZone.created_at,
    "created_by": models.HostedZone.created_by,
}


def get_zone(zone_id: str, user: models.User, db: Session) -> models.HostedZone:
    zone = db.get(models.HostedZone, zone_id)
    if zone is None or zone.account_id != user.account_id:
        raise not_found("Hosted Zone", zone_id)
    return zone


@router.get("", response_model=schemas.Page[schemas.HostedZoneOut])
def list_zones(
    search: list[str] = Query(default=[], description="Case-insensitive match on name, ID or description; repeat to AND terms"),
    type: Literal["public", "private"] | None = None,
    tier: Literal["standard", "advanced"] | None = None,
    sort_by: str = "name",
    sort_dir: Literal["asc", "desc"] = "asc",
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=1000),
    user: models.User = Depends(current_user),
    db: Session = Depends(get_db),
):
    record_count = (
        select(models.Record.zone_id, func.count().label("n")).group_by(models.Record.zone_id).subquery()
    )
    stmt = (
        select(models.HostedZone, func.coalesce(record_count.c.n, 0))
        .outerjoin(record_count, record_count.c.zone_id == models.HostedZone.id)
        .where(models.HostedZone.account_id == user.account_id)
    )
    for term in (t.strip().lower() for t in search):
        if not term:
            continue
        like = f"%{term}%"
        stmt = stmt.where(
            or_(
                func.lower(models.HostedZone.name).like(like),
                func.lower(models.HostedZone.id).like(like),
                func.lower(models.HostedZone.description).like(like),
            )
        )
    if type:
        stmt = stmt.where(models.HostedZone.type == type)
    if tier:
        stmt = stmt.where(models.HostedZone.tier == tier)

    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    order_col = record_count.c.n if sort_by == "record_count" else SORTABLE.get(sort_by, models.HostedZone.name)
    order = order_col.desc() if sort_dir == "desc" else order_col.asc()
    rows = db.execute(stmt.order_by(order, models.HostedZone.name).offset((page - 1) * page_size).limit(page_size)).all()
    return schemas.Page(
        items=[svc.zone_out(db, zone, count) for zone, count in rows], total=total, page=page, page_size=page_size
    )


@router.post("", response_model=schemas.HostedZoneOut, status_code=201)
def create_zone(body: schemas.HostedZoneCreate, user: models.User = Depends(current_user), db: Session = Depends(get_db)):
    zone = svc.create_zone(db, user.account_id, body, user.username)
    db.commit()
    db.refresh(zone)
    return svc.zone_out(db, zone)


@router.post("/batch-delete", response_model=schemas.BatchResult)
def batch_delete_zones(body: schemas.BatchIds, user: models.User = Depends(current_user), db: Session = Depends(get_db)):
    succeeded, failed = [], []
    for zone_id in body.ids:
        try:
            zone = get_zone(zone_id, user, db)
            svc.ensure_zone_deletable(db, zone)
            db.delete(zone)
            db.commit()
            succeeded.append(zone_id)
        except ApiException as exc:
            db.rollback()
            failed.append({"id": zone_id, **exc.detail})
    return schemas.BatchResult(succeeded=succeeded, failed=failed)


@router.get("/{zone_id}", response_model=schemas.HostedZoneOut)
def read_zone(zone_id: str, user: models.User = Depends(current_user), db: Session = Depends(get_db)):
    return svc.zone_out(db, get_zone(zone_id, user, db))


@router.patch("/{zone_id}", response_model=schemas.HostedZoneOut)
def update_zone(zone_id: str, body: schemas.HostedZoneUpdate, user: models.User = Depends(current_user), db: Session = Depends(get_db)):
    zone = svc.update_zone(db, get_zone(zone_id, user, db), body)
    db.commit()
    db.refresh(zone)
    return svc.zone_out(db, zone)


@router.delete("/{zone_id}", status_code=204)
def delete_zone(zone_id: str, user: models.User = Depends(current_user), db: Session = Depends(get_db)):
    zone = get_zone(zone_id, user, db)
    svc.ensure_zone_deletable(db, zone)
    db.delete(zone)
    db.commit()
    return Response(status_code=204)


@router.get("/{zone_id}/changes", response_model=schemas.Page[schemas.ChangeOut])
def list_changes(
    zone_id: str,
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=500),
    user: models.User = Depends(current_user),
    db: Session = Depends(get_db),
):
    get_zone(zone_id, user, db)
    base = select(models.ChangeLog).where(models.ChangeLog.zone_id == zone_id)
    total = db.scalar(select(func.count()).select_from(base.subquery())) or 0
    items = db.scalars(base.order_by(models.ChangeLog.id.desc()).offset((page - 1) * page_size).limit(page_size)).all()
    return schemas.Page(items=items, total=total, page=page, page_size=page_size)


@router.get("/{zone_id}/export")
def export_zone(
    zone_id: str,
    format: Literal["bind", "json"] = "bind",
    user: models.User = Depends(current_user),
    db: Session = Depends(get_db),
):
    zone = get_zone(zone_id, user, db)
    recs = sorted(svc.zone_records(db, zone.id), key=svc.record_sort_key)
    if format == "json":
        body = zonefile.export_json(svc.zone_out(db, zone), [schemas.RecordOut.model_validate(r) for r in recs])
        media, ext = "application/json", "json"
    else:
        body = zonefile.export_bind(zone, recs)
        media, ext = "text/plain", "zone"
    return Response(
        content=body,
        media_type=media,
        headers={"Content-Disposition": f'attachment; filename="{zone.name}.{ext}"'},
    )
