import mimetypes
import os
from pathlib import Path

import requests

# `or`, not a default= argument: the platform sets this to "" when it has no value.
STORAGE_BASE = (os.environ.get("INTEGRATION_PROXY_URL") or "").strip() or "https://integrations.emergentagent.com"
STORAGE_URL = STORAGE_BASE.rstrip("/") + "/objstore/api/v1/storage"
APP_NAME = "motif-studio"
LOCAL_STORAGE_DIR = Path(__file__).resolve().parent / "media_store"


class StorageError(Exception):
    def __init__(self, status: int, message: str):
        super().__init__(message)
        self.status = status
        self.message = message


def _storage_backend() -> str:
    backend = (os.environ.get("STORAGE_BACKEND") or "emergent").strip().lower()
    if backend not in ("emergent", "local"):
        raise StorageError(500, "STORAGE_BACKEND must be 'emergent' or 'local'")
    return backend


def _local_path(path: str) -> Path:
    root = LOCAL_STORAGE_DIR.resolve()
    target = (root / path).resolve()
    try:
        target.relative_to(root)
    except ValueError:
        raise StorageError(400, "Invalid storage path")
    if target == root:
        raise StorageError(400, "Invalid storage path")
    return target


def storage_key() -> str:
    key = os.environ.get("EMERGENT_STORAGE_KEY")
    if not key:
        raise StorageError(503, "File storage is not configured yet")
    return key


def _raise_for(resp: requests.Response) -> None:
    if resp.ok:
        return
    messages = {
        402: "Storage is temporarily suspended (out of credits). Try again later.",
        403: "Storage access is disabled for this account.",
        404: "File not found in storage.",
        439: "Storage quota reached.",
        503: "Storage is temporarily unavailable. Please retry.",
    }
    raise StorageError(resp.status_code, messages.get(resp.status_code, f"Storage error ({resp.status_code})"))


def put_object(path: str, data: bytes, content_type: str) -> dict:
    if _storage_backend() == "local":
        target = _local_path(path)
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(data)
        return {"path": Path(path).as_posix()}

    resp = requests.put(f"{STORAGE_URL}/objects/{path}",
                        headers={"X-Storage-Key": storage_key(), "Content-Type": content_type},
                        data=data, timeout=180)
    _raise_for(resp)
    return resp.json()


def get_object(path: str) -> tuple[bytes, str]:
    if _storage_backend() == "local":
        target = _local_path(path)
        try:
            data = target.read_bytes()
        except FileNotFoundError:
            raise StorageError(404, "File not found in storage.")
        return data, mimetypes.guess_type(target.name)[0] or "application/octet-stream"

    resp = requests.get(f"{STORAGE_URL}/objects/{path}",
                        headers={"X-Storage-Key": storage_key()}, timeout=120)
    _raise_for(resp)
    return resp.content, resp.headers.get("Content-Type", "application/octet-stream")
