import pytest

import storage


def test_local_storage_round_trip_without_remote_key(monkeypatch, tmp_path):
    monkeypatch.setenv("STORAGE_BACKEND", "local")
    monkeypatch.delenv("EMERGENT_STORAGE_KEY", raising=False)
    monkeypatch.setattr(storage, "LOCAL_STORAGE_DIR", tmp_path)

    result = storage.put_object("motif-studio/media/image.png", b"image-data", "image/png")

    assert result == {"path": "motif-studio/media/image.png"}
    assert storage.get_object(result["path"]) == (b"image-data", "image/png")


def test_local_storage_rejects_paths_outside_storage_root(monkeypatch, tmp_path):
    monkeypatch.setenv("STORAGE_BACKEND", "local")
    monkeypatch.setattr(storage, "LOCAL_STORAGE_DIR", tmp_path)

    with pytest.raises(storage.StorageError) as error:
        storage.get_object("../outside.png")

    assert error.value.status == 400
