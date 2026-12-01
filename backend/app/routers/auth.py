from fastapi import APIRouter, Depends, Response
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from .. import models, schemas
from ..config import COOKIE_SECURE, SESSION_COOKIE_NAME, SESSION_TTL_HOURS
from ..database import get_db
from ..errors import ApiException
from ..security import create_session, current_session, current_user, verify_password

router = APIRouter(prefix="/api/auth", tags=["auth"])


def user_out(user: models.User) -> schemas.UserOut:
    return schemas.UserOut(
        username=user.username,
        role=user.role,
        email=user.email,
        account_id=user.account.id,
        account_alias=user.account.alias,
        account_name=user.account.name,
    )


@router.post("/login", response_model=schemas.LoginResponse)
def login(body: schemas.LoginRequest, response: Response, db: Session = Depends(get_db)):
    account = db.scalar(
        select(models.Account).where(or_(models.Account.id == body.account.strip(), models.Account.alias == body.account.strip().lower()))
    )
    user = None
    if account:
        user = db.scalar(select(models.User).where(models.User.account_id == account.id, models.User.username == body.username.strip()))
    if user is None or not verify_password(body.password, user.password_hash):
        raise ApiException(401, "InvalidCredentials", "Your authentication information is incorrect. Please try again.")
    session = create_session(db, user)
    db.commit()
    response.set_cookie(
        SESSION_COOKIE_NAME,
        session.token,
        max_age=SESSION_TTL_HOURS * 3600,
        httponly=True,
        samesite="lax",
        secure=COOKIE_SECURE,
        path="/",
    )
    return schemas.LoginResponse(user=user_out(user), expires_at=session.expires_at)


@router.post("/logout", status_code=204)
def logout(response: Response, session: models.AuthSession = Depends(current_session), db: Session = Depends(get_db)):
    db.delete(db.merge(session))
    db.commit()
    response.delete_cookie(SESSION_COOKIE_NAME, path="/")
    response.status_code = 204
    return response


@router.get("/me", response_model=schemas.UserOut)
def me(user: models.User = Depends(current_user)):
    return user_out(user)
