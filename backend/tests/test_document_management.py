import asyncio
from types import SimpleNamespace

import pytest
from fastapi import HTTPException
from pymongo.errors import DuplicateKeyError

from lib.auth import require_admin
from routers import document_management as management


class Cursor:
    def __init__(self, collection, query):
        self.documents = [
            {"document_number": doc["document_number"]}
            for doc in collection.documents.values()
            if not query.get("kind") or doc["kind"] == query["kind"]
        ]

    def sort(self, *_args):
        return self

    async def to_list(self, _length):
        await asyncio.sleep(0)
        return list(self.documents)


class DocumentsCollection:
    def __init__(self):
        self.documents = {}
        self.lock = asyncio.Lock()
        self.duplicate_conflicts = 0

    def find(self, query, _projection):
        return Cursor(self, query)

    async def find_one(self, query, _projection=None):
        document = self.documents.get(query.get("id"))
        return dict(document) if document else None

    async def insert_one(self, document):
        async with self.lock:
            if any(
                row["kind"] == document["kind"]
                and row["document_number"] == document["document_number"]
                for row in self.documents.values()
            ):
                self.duplicate_conflicts += 1
                raise DuplicateKeyError("kind_document_number")
            self.documents[document["id"]] = dict(document)

    async def update_one(self, query, update):
        document = self.documents.get(query["id"])
        if not document:
            return SimpleNamespace(matched_count=0)
        document.update(update["$set"])
        return SimpleNamespace(matched_count=1)

    async def delete_one(self, query):
        document = self.documents.pop(query["id"], None)
        return SimpleNamespace(deleted_count=bool(document))


class SettingsCollection:
    def __init__(self):
        self.document = None

    async def find_one(self, _query, _projection=None):
        return dict(self.document) if self.document else None

    async def update_one(self, _query, update, upsert=False):
        if self.document is None:
            self.document = dict(update.get("$setOnInsert", {}))
        self.document.update(update["$set"])


@pytest.fixture
def fake_db(monkeypatch):
    database = SimpleNamespace(
        proposal_quotation_documents=DocumentsCollection(),
        proposal_quotation_settings=SettingsCollection(),
    )
    async def ignore_activity(*_args):
        return None

    monkeypatch.setattr(management, "db", database)
    monkeypatch.setattr(management, "log_activity", ignore_activity)
    return database


def _body(kind="proposal", **values):
    return management.DocumentIn(kind=kind, **values)


def test_admin_router_is_mounted_at_expected_admin_prefix():
    assert management.router.prefix == "/admin/proposal-quotation-management"
    assert any(dependency.dependency is require_admin for dependency in management.router.dependencies)


@pytest.mark.asyncio
async def test_defaults_settings_and_calculated_document_values(fake_db):
    defaults = await management.get_settings()
    assert defaults.business_name == "MOTIF"
    assert defaults.default_gst_percent == 0

    settings = management.DocumentSettings(
        business_name="Studio",
        default_gst_percent=18,
        default_sections={
            "proposal": [{"title": "Scope", "content": "Design and delivery"}],
            "quotation": [],
        },
    )
    saved_settings = await management.put_settings(settings)
    assert saved_settings.business_name == "Studio"

    document = await management.create_document(
        _body(
            client_name="Asha",
            items=[
                {"name": "Design", "quantity": 2, "price": 100.25},
                {"name": "Production", "quantity": 1, "price": 50},
            ],
            discount=10,
        )
    )
    assert document["document_number"] == 1
    assert document["title"] == "01 Asha Proposal"
    assert document["sections"][0]["title"] == "Scope"
    assert document["subtotal"] == 250.5
    assert document["tax_percent"] == 18
    assert document["tax_amount"] == 43.29
    assert document["total_amount"] == 283.79
    assert document["items"][0]["total"] == 200.5
    assert document["created_at"] and document["updated_at"]


@pytest.mark.asyncio
async def test_numbers_start_by_kind_and_deleted_number_is_reused(fake_db):
    first = await management.create_document(_body(client_name="First"))
    second = await management.create_document(_body(client_name="Second"))
    quote = await management.create_document(_body("quotation", client_name="Quote"))
    assert (first["document_number"], second["document_number"], quote["document_number"]) == (
        1, 2, 501
    )

    await management.delete_document(first["id"])
    assert await management._preview_next_number("proposal") == 1
    replacement = await management.create_document(_body(client_name="Replacement"))
    assert replacement["document_number"] == 1


@pytest.mark.asyncio
async def test_concurrent_number_collision_retries_with_unique_number(fake_db):
    first, second = await asyncio.gather(
        management.create_document(_body(client_name="One")),
        management.create_document(_body(client_name="Two")),
    )
    assert {first["document_number"], second["document_number"]} == {1, 2}
    assert fake_db.proposal_quotation_documents.duplicate_conflicts == 1


@pytest.mark.asyncio
async def test_edit_preserves_number_created_date_and_kind(fake_db):
    created = await management.create_document(_body(client_name="Old"))
    edited = await management.update_document(
        created["id"],
        _body(
            "quotation",
            client_name="New",
            items=[{"name": "Work", "quantity": 1, "price": 250}],
        ),
    )
    assert edited["kind"] == "proposal"
    assert edited["document_number"] == created["document_number"]
    assert edited["created_at"] == created["created_at"]
    assert edited["title"] == "01 New Proposal"
    assert edited["updated_at"] >= created["updated_at"]


@pytest.mark.asyncio
async def test_discount_cannot_exceed_subtotal(fake_db):
    with pytest.raises(HTTPException) as error:
        await management.create_document(
            _body(items=[{"name": "Work", "quantity": 1, "price": 10}], discount=11)
        )
    assert error.value.status_code == 422
    assert fake_db.proposal_quotation_documents.documents == {}