"""Media library: uploads to Emergent Object Storage, local disk cache for fast range-served playback."""

import io
import uuid
from pathlib import Path

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, Request, UploadFile
from fastapi.responses import FileResponse
from starlette.concurrency import run_in_threadpool

from lib.auth import get_admin, now_iso, require_admin
from lib.db import db
from lib.usage import PUBLIC_MEDIA, after_admin_write, scan_usage
from models.content import Media, MediaUpdate, OkOut
from storage import APP_NAME, StorageError, get_object, put_object

admin_router = APIRouter(prefix="/admin/media", tags=["media"], dependencies=[Depends(require_admin)])
public_router = APIRouter(tags=["media"])

CACHE_DIR = Path(__file__).resolve().parent.parent / "media_cache"
CACHE_DIR.mkdir(exist_ok=True)

TYPES = {
    "jpg": ("image/jpeg", "image"), "jpeg": ("image/jpeg", "image"), "png": ("image/png", "image"),
    "webp": ("image/webp", "image"), "gif": ("image/gif", "image"), "ico": ("image/x-icon", "icon"),
    "mp4": ("video/mp4", "video"), "webm": ("video/webm", "video"),
}
MAX_VIDEO = 100 * 1024 * 1024
MAX_IMAGE = 20 * 1024 * 1024
MAX_IMAGE_EDGE = 2560


def _url(mid: str) -> str:
    return f"/api/media/{mid}"


def _cache_path(doc: dict) -> Path:
    return CACHE_DIR / f"{doc['id']}_v{doc.get('version', 1)}.{doc['ext']}"


def _optimise_image(data: bytes, ext: str) -> tuple[bytes, int, int]:
    """Downscale oversized images and re-encode for web delivery. Returns (bytes, width, height)."""
    from PIL import Image, ImageOps

    try:
        img = Image.open(io.BytesIO(data))
        width, height = img.size
        if ext in ("gif", "ico") or (max(width, height) <= MAX_IMAGE_EDGE and len(data) < 1_500_000):
            return data, width, height
        img = ImageOps.exif_transpose(img)
        img.thumbnail((MAX_IMAGE_EDGE, MAX_IMAGE_EDGE))
        out = io.BytesIO()
        if ext in ("jpg", "jpeg"):
            img.convert("RGB").save(out, "JPEG", quality=85, optimize=True, progressive=True)
        elif ext == "webp":
            img.save(out, "WEBP", quality=85)
        else:
            img.save(out, "PNG", optimize=True)
        new = out.getvalue()
        if len(new) >= len(data) and max(width, height) <= MAX_IMAGE_EDGE:
            return data, width, height
        return new, img.size[0], img.size[1]
    except Exception:
        raise HTTPException(400, "The image file is corrupted or unsupported")


async def _read_validated(file: UploadFile, expect_kind: str | None = None) -> tuple[bytes, str, str, str, int, int]:
    name = file.filename or ""
    ext = name.rsplit(".", 1)[-1].lower() if "." in name else ""
    if ext not in TYPES:
        raise HTTPException(400, "Unsupported file type. Use JPG, PNG, WebP, GIF, ICO, MP4 or WebM.")
    content_type, kind = TYPES[ext]
    if expect_kind and kind != expect_kind:
        raise HTTPException(400, f"Replacement must also be a {expect_kind} file")
    limit = MAX_VIDEO if kind == "video" else MAX_IMAGE
    data = await file.read(limit + 1)
    if len(data) > limit:
        raise HTTPException(413, f"File is too large (max {limit // (1024 * 1024)} MB)")
    if not data:
        raise HTTPException(400, "File is empty")
    width = height = 0
    if kind in ("image", "icon"):
        data, width, height = await run_in_threadpool(_optimise_image, data, ext)
    return data, ext, content_type, kind, width, height


async def _store(path: str, data: bytes, content_type: str) -> str:
    try:
        result = await run_in_threadpool(put_object, path, data, content_type)
    except StorageError as e:
        raise HTTPException(502 if e.status >= 500 else e.status, e.message)
    return result["path"]


def _to_media(doc: dict, usage: dict[str, list[dict]]) -> Media:
    return Media(**{k: v for k, v in doc.items() if k in Media.model_fields}, url=_url(doc["id"]),
                 usage=usage.get(doc["id"], []))


@admin_router.post("/upload", response_model=Media)
async def upload(file: UploadFile = File(...), alt: str = Form("")):
    data, ext, content_type, kind, width, height = await _read_validated(file)
    mid = str(uuid.uuid4())
    storage_path = await _store(f"{APP_NAME}/media/{mid}.{ext}", data, content_type)
    doc = {
        "id": mid, "storage_path": storage_path, "filename": (file.filename or f"file.{ext}")[:200],
        "ext": ext, "kind": kind, "content_type": content_type, "size": len(data), "alt": alt[:300],
        "width": width, "height": height, "version": 1, "is_deleted": False,
        "created_at": now_iso(), "updated_at": now_iso(),
    }
    _cache_path(doc).write_bytes(data)
    await db.media.insert_one(doc.copy())
    await after_admin_write("Uploaded media", doc["filename"])
    return _to_media(doc, {})


@admin_router.get("", response_model=list[Media])
async def list_media(q: str = "", kind: str = ""):
    query: dict = {"is_deleted": False}
    if q:
        query["filename"] = {"$regex": q[:100].replace("\\", "\\\\").replace(".", "\\."), "$options": "i"}
    if kind in ("image", "video", "icon"):
        query["kind"] = kind
    docs = await db.media.find(query, {"_id": 0}).sort("created_at", -1).to_list(2000)
    usage = await scan_usage()
    return [_to_media(d, usage) for d in docs]


@admin_router.put("/{mid}", response_model=Media)
async def update_media(mid: str, body: MediaUpdate):
    res = await db.media.find_one_and_update(
        {"id": mid, "is_deleted": False},
        {"$set": {"alt": body.alt, "filename": body.filename, "updated_at": now_iso()}},
        projection={"_id": 0}, return_document=True,
    )
    if not res:
        raise HTTPException(404, "Media not found")
    await after_admin_write("Updated media details", body.filename)
    return _to_media(res, await scan_usage())


@admin_router.post("/{mid}/replace", response_model=Media)
async def replace_media(mid: str, file: UploadFile = File(...)):
    """Swap the file behind an id: every page that uses it updates automatically."""
    doc = await db.media.find_one({"id": mid, "is_deleted": False}, {"_id": 0})
    if not doc:
        raise HTTPException(404, "Media not found")
    data, ext, content_type, _, width, height = await _read_validated(file, expect_kind=doc["kind"])
    version = doc.get("version", 1) + 1
    storage_path = await _store(f"{APP_NAME}/media/{mid}_v{version}.{ext}", data, content_type)
    old_cache = _cache_path(doc)
    update = {"storage_path": storage_path, "ext": ext, "content_type": content_type, "size": len(data),
              "width": width, "height": height, "version": version, "updated_at": now_iso(),
              "filename": (file.filename or doc["filename"])[:200]}
    doc.update(update)
    _cache_path(doc).write_bytes(data)
    old_cache.unlink(missing_ok=True)
    await db.media.update_one({"id": mid}, {"$set": update})
    await after_admin_write("Replaced media", doc["filename"])
    return _to_media(doc, await scan_usage())


@admin_router.delete("/{mid}", response_model=OkOut)
async def delete_media(mid: str, force: bool = Query(False)):
    doc = await db.media.find_one({"id": mid, "is_deleted": False}, {"_id": 0})
    if not doc:
        raise HTTPException(404, "Media not found")
    uses = (await scan_usage()).get(mid, [])
    if uses and not force:
        raise HTTPException(409, {"message": "This file is in use. Confirm to delete anyway.", "usage": uses})
    await db.media.update_one({"id": mid}, {"$set": {"is_deleted": True, "updated_at": now_iso()}})
    _cache_path(doc).unlink(missing_ok=True)
    await after_admin_write("Deleted media", doc["filename"])
    return OkOut()


@public_router.get("/media/{mid}")
async def serve_media(mid: str, request: Request):
    doc = await db.media.find_one({"id": mid, "is_deleted": False}, {"_id": 0})
    if not doc:
        raise HTTPException(404, "Not found")
    is_public = mid in PUBLIC_MEDIA
    if not is_public and not await get_admin(request):
        raise HTTPException(404, "Not found")  # drafts are indistinguishable from missing files
    path = _cache_path(doc)
    if not path.exists():
        try:
            data, _ = await run_in_threadpool(get_object, doc["storage_path"])
        except StorageError as e:
            raise HTTPException(502 if e.status >= 500 else e.status, e.message)
        path.write_bytes(data)
    # no-cache = browser keeps a copy but revalidates (cheap 304 via ETag), so replaced files show immediately
    headers = {"Cache-Control": "public, no-cache" if is_public else "private, no-store"}
    return FileResponse(path, media_type=doc["content_type"], headers=headers)  # supports Range for video seeking
