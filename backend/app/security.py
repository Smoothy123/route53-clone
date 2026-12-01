import hashlib
import hmac
import secrets
from datetime import datetime, timedelta, timezone

from fastapi import Depends, Request
from sqlalchemy.orm import Session

from . import models
from .config import SESSION_COOKIE_NAME, SESSION_TTL_HOURS
from .database import get_db
from .errors import ApiException

_ITERATIONS = 120_000


def hash_password(password: str) -> str:
    salt = secrets.token_hex(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode(), salt.encode(), _ITERATIONS).hex()
    return f"pbkdf2_sha256${_ITERATIONS}${salt}${digest}"


def verify_password(password: str, stored: str) -> bool:
    try:
        _, iterations, salt, digest = stored.split("$")
    except ValueError:
        return False
    candidate = hashlib.pbkdf2_hmac("sha256", password.encode(), salt.encode(), int(iterations)).hex()
    return hmac.compare_digest(candidate, digest)


def create_session(db: Session, user: models.User) -> models.AuthSession:
    session = models.AuthSession(
        token=secrets.token_urlsafe(32),
        user_id=user.id,
        expires_at=datetime.now(timezone.utc) + timedelta(hours=SESSION_TTL_HOURS),
    )
    db.add(session)
    return session


def _token_from_request(request: Request) -> str | None:
    auth = request.headers.get("authorization", "")
    if auth.lower().startswith("bearer "):
        return auth[7:].strip()
    return request.cookies.get(SESSION_COOKIE_NAME)


def current_session(request: Request, db: Session = Depends(get_db)) -> models.AuthSession:
    token = _token_from_request(request)
    if not token:
        raise ApiException(401, "NotAuthenticated", "You must sign in to access the console.")
    session = db.get(models.AuthSession, token)
    if session is None:
        raise ApiException(401, "InvalidSession", "Your session is invalid. Sign in again.")
    expires = session.expires_at if session.expires_at.tzinfo else session.expires_at.replace(tzinfo=timezone.utc)
    if expires < datetime.now(timezone.utc):
        db.delete(session)
        db.commit()
        raise ApiException(401, "SessionExpired", "Your session has expired. Sign in again.")
    return session


def current_user(session: models.AuthSession = Depends(current_session)) -> models.User:
    return session.user
