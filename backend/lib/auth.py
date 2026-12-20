"""Admin auth: scrypt password hashing, opaque session tokens in an httpOnly cookie, server-side checks."""

import hashlib
import hmac
import os
import secrets
import time
import uuid
from datetime import datetime, timedelta, timezone

from fastapi import HTTPException, Request, Response

from lib.db import db

COOKIE_NAME = "motif_admin_session"
SESSION_DAYS = 7
_FAILS: dict[str, list[float]] = {}  # username -> failure timestamps (in-memory throttle)
MAX_FAILS = 5
FAIL_WINDOW = 15 * 60


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def hash_password(password: str) -> str:
    salt = os.urandom(16)
    dk = hashlib.scrypt(password.encode(), salt=salt, n=2**14, r=8, p=1, dklen=64)
    return f"scrypt${salt.hex()}${dk.hex()}"


def verify_password(password: str, stored: str) -> bool:
    try:
        _, salt_hex, dk_hex = stored.split("$")
        dk = hashlib.scrypt(password.encode(), salt=bytes.fromhex(salt_hex), n=2**14, r=8, p=1, dklen=64)
        return hmac.compare_digest(dk.hex(), dk_hex)
    except Exception:
        return False


def _token_hash(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def check_throttle(username: str) -> None:
    now = time.time()
    fails = [t for t in _FAILS.get(username, []) if now - t < FAIL_WINDOW]
    _FAILS[username] = fails
    if len(fails) >= MAX_FAILS:
        raise HTTPException(429, "Too many failed attempts. Try again in 15 minutes.")


def record_fail(username: str) -> None:
    _FAILS.setdefault(username, []).append(time.time())


def clear_fails(username: str) -> None:
    _FAILS.pop(username, None)


def _is_https(request: Request) -> bool:
    return request.headers.get("x-forwarded-proto", request.url.scheme) == "https"


async def create_session(admin_id: str, request: Request, response: Response) -> None:
    token = secrets.token_urlsafe(32)
    expires = datetime.now(timezone.utc) + timedelta(days=SESSION_DAYS)
    await db.sessions.insert_one({
        "token_hash": _token_hash(token), "admin_id": admin_id,
        "expires_at": expires, "created_at": now_iso(),
    })
    response.set_cookie(
        COOKIE_NAME, token, max_age=SESSION_DAYS * 86400, httponly=True,
        secure=_is_https(request), samesite="lax", path="/",
    )


async def destroy_session(request: Request, response: Response) -> None:
    token = request.cookies.get(COOKIE_NAME)
    if token:
        await db.sessions.delete_one({"token_hash": _token_hash(token)})
    response.delete_cookie(COOKIE_NAME, path="/")


async def get_admin(request: Request) -> dict | None:
    token = request.cookies.get(COOKIE_NAME)
    if not token:
        return None
    session = await db.sessions.find_one({"token_hash": _token_hash(token)})
    if not session:
        return None
    expires = session["expires_at"]
    if expires.tzinfo is None:
        expires = expires.replace(tzinfo=timezone.utc)
    if expires < datetime.now(timezone.utc):
        await db.sessions.delete_one({"_id": session["_id"]})
        return None
    return await db.admins.find_one({"id": session["admin_id"]}, {"_id": 0})


async def require_admin(request: Request) -> dict:
    """FastAPI dependency: every /api/admin/* route depends on this."""
    admin = await get_admin(request)
    if not admin:
        raise HTTPException(401, "Authentication required")
    return admin


async def ensure_admin() -> None:
    """Create the single owner account from env on first boot. No public registration exists."""
    if await db.admins.count_documents({}) > 0:
        return
    username = os.environ.get("ADMIN_USERNAME", "admin")
    password = os.environ.get("ADMIN_INITIAL_PASSWORD")
    if not password:
        return
    await db.admins.insert_one({
        "id": str(uuid.uuid4()), "username": username,
        "password_hash": hash_password(password), "must_change_password": True,
        "created_at": now_iso(),
    })
