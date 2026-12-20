from fastapi import APIRouter, Depends, HTTPException, Request, Response

from lib.auth import (
    check_throttle, clear_fails, create_session, destroy_session, get_admin, hash_password, now_iso,
    record_fail, require_admin, verify_password,
)
from lib.db import db
from lib.usage import log_activity
from models.content import AdminMe, AuthSession, LoginIn, OkOut, PasswordChangeIn

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/login", response_model=AdminMe)
async def login(body: LoginIn, request: Request, response: Response):
    username = body.username.strip().lower()
    check_throttle(username)
    admin = await db.admins.find_one({"username": username})
    if not admin or not verify_password(body.password, admin["password_hash"]):
        record_fail(username)
        raise HTTPException(401, "Invalid username or password")
    clear_fails(username)
    await create_session(admin["id"], request, response)
    await log_activity("Signed in", admin["username"])
    return AdminMe(username=admin["username"], must_change_password=admin.get("must_change_password", False))


@router.post("/logout", response_model=OkOut)
async def logout(request: Request, response: Response):
    await destroy_session(request, response)
    return OkOut()


@router.get("/me", response_model=AdminMe)
async def me(admin: dict = Depends(require_admin)):
    return AdminMe(username=admin["username"], must_change_password=admin.get("must_change_password", False))


@router.get("/session", response_model=AuthSession)
async def session(request: Request):
    """Non-throwing session probe for the admin UI (always 200; /me stays strict)."""
    admin = await get_admin(request)
    if not admin:
        return AuthSession(authenticated=False)
    return AuthSession(authenticated=True, username=admin["username"],
                       must_change_password=admin.get("must_change_password", False))


@router.post("/change-password", response_model=OkOut)
async def change_password(body: PasswordChangeIn, request: Request, response: Response,
                          admin: dict = Depends(require_admin)):
    if not verify_password(body.current_password, admin["password_hash"]):
        raise HTTPException(400, "Current password is incorrect")
    if body.current_password == body.new_password:
        raise HTTPException(400, "New password must be different")
    await db.admins.update_one({"id": admin["id"]}, {"$set": {
        "password_hash": hash_password(body.new_password), "must_change_password": False, "updated_at": now_iso(),
    }})
    # Revoke every other session, then issue a fresh one for this browser.
    await db.sessions.delete_many({"admin_id": admin["id"]})
    await create_session(admin["id"], request, response)
    await log_activity("Changed password", admin["username"])
    return OkOut()
