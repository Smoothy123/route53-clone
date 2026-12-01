from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from .. import models, schemas
from ..database import get_db
from ..security import current_user

router = APIRouter(prefix="/api", tags=["console"])


@router.get("/dashboard", response_model=schemas.DashboardSummary)
def dashboard(user: models.User = Depends(current_user), db: Session = Depends(get_db)):
    zones = select(models.HostedZone).where(models.HostedZone.account_id == user.account_id).subquery()
    total = db.scalar(select(func.count()).select_from(zones)) or 0
    public = db.scalar(select(func.count()).select_from(zones).where(zones.c.type == "public")) or 0
    records = db.scalar(
        select(func.count()).select_from(models.Record).join(models.HostedZone).where(models.HostedZone.account_id == user.account_id)
    ) or 0
    return schemas.DashboardSummary(hosted_zones=total, public_zones=public, private_zones=total - public, records=records)


@router.get("/notifications", response_model=list[schemas.NotificationOut])
def notifications(user: models.User = Depends(current_user), db: Session = Depends(get_db)):
    return db.scalars(
        select(models.Notification).where(models.Notification.account_id == user.account_id).order_by(models.Notification.created_at.desc())
    ).all()


@router.post("/notifications/read", status_code=204)
def mark_read(user: models.User = Depends(current_user), db: Session = Depends(get_db)):
    for n in db.scalars(select(models.Notification).where(models.Notification.account_id == user.account_id)):
        n.read = True
    db.commit()


@router.get("/health", tags=["meta"])
def health():
    return {"status": "ok"}
