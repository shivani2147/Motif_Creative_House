from io import BytesIO
from types import SimpleNamespace

import pytest
from pypdf import PdfReader

from routers import templates
from routers.templates import (
    DEFAULTS,
    _legacy_pdf_content,
    _normalize_legacy_pdf_text,
    _pdf_template,
)


@pytest.mark.parametrize("kind", ("proposal", "quotation"))
def test_default_template_pdf_generation(kind):
    assert "EVERY IDEA HAS A SIGNATURE" in DEFAULTS[kind]
    assert "CREATIVE & TECHNOLOGY STUDIO" not in DEFAULTS[kind]

    pdf = _pdf_template(kind, DEFAULTS[kind])

    assert pdf.startswith(b"%PDF-")
    page_text = PdfReader(BytesIO(pdf)).pages[0].extract_text()

    assert "EVERY IDEA HAS A SIGNATURE" in page_text
    assert "CREATIVE & TECHNOLOGY STUDIO" not in page_text
    if kind == "quotation":
        assert "MOTIF / 501" in page_text
        assert "Quotation no. 501" in page_text


def test_section_content_aligns_with_heading():
    pdf = _pdf_template("proposal", DEFAULTS["proposal"])
    reader = PdfReader(BytesIO(pdf))
    positions = {}
    target_text = {
        "PROJECT OVERVIEW",
        "We propose a focused creative engagement for [project or campaign name].",
    }

    def collect_position(text, current_matrix, text_matrix, font, font_size):
        text = text.strip()
        if text in target_text:
            positions[text] = current_matrix[4] + text_matrix[4]

    for page in reader.pages:
        page.extract_text(visitor_text=collect_position)

    heading_x = positions["PROJECT OVERVIEW"]
    paragraph_x = positions[
        "We propose a focused creative engagement for [project or campaign name]."
    ]
    assert abs(heading_x - paragraph_x) < 12


def test_proposal_pdf_uses_saved_document_number():
    pdf = _pdf_template("proposal", DEFAULTS["proposal"], 503)
    page_text = PdfReader(BytesIO(pdf)).pages[0].extract_text()

    assert "MOTIF / 503" in page_text


@pytest.mark.parametrize(
    ("kind", "document_number", "expected_heading"),
    [
        ("proposal", 1, "1. PROJECT OVERVIEW"),
        ("quotation", 501, "1. ITEM / SERVICE"),
    ],
)
def test_legacy_pdf_content_restores_preview_structure(
    kind, document_number, expected_heading
):
    content = _legacy_pdf_content(
        _pdf_template(kind, DEFAULTS[kind], document_number),
        kind,
    )

    assert expected_heading in content
    assert f"• {('A CONSIDERED CREATIVE PARTNERSHIP' if kind == 'proposal' else 'COMMERCIAL SUMMARY')}" not in content
    assert "MOTIF /" not in content
    if kind == "proposal":
        assert "Our aim is to transform [challenge or opportunity] into a distinctive, meaningful and commercially effective outcome." in content


def test_stored_legacy_text_is_normalized_without_pdf_recovery():
    content = _normalize_legacy_pdf_text(
        "• A CONSIDERED CREATIVE PARTNERSHIP\n"
        "1 PROJECT OVERVIEW\n"
        "Our aim is to transform the challenge into a distinctive and commercially\n"
        "effective outcome.\n"
        "CLIENT Sia [Email / Phone] [Address]\n"
        "Subtotal: ₹[Amount]\n"
        "THANK YOU For project enquiries [Email] | [Phone / WhatsApp]",
        "proposal",
    )

    assert content.startswith("A CONSIDERED CREATIVE PARTNERSHIP\n1. PROJECT OVERVIEW")
    assert "commercially effective outcome." in content
    assert "CLIENT\nSia\n[Email / Phone]\n[Address]" in content
    assert "Subtotal ₹[Amount]" in content
    assert "For project enquiries: [Email] | [Phone / WhatsApp]" in content


@pytest.mark.parametrize(
    ("kind", "content", "document_number", "expected_title"),
    [
        ("proposal", "Prepared for: Aky Shah", 1, "01 Aky Shah Proposal"),
        ("quotation", "CLIENT\nAky Shah\n[Email]", 501, "501 Aky Shah Quotation"),
        ("proposal", "Prepared for: [Client / Company Name]", 1, "01 Proposal"),
    ],
)
def test_saved_document_title_uses_number_client_and_kind(
    kind, content, document_number, expected_title
):
    assert templates._saved_document_title(kind, content, document_number) == expected_title


@pytest.mark.asyncio
async def test_saved_template_uses_updated_branding_without_overwriting_storage(monkeypatch):
    saved_document = {
        "kind": "proposal",
        "title": "Project Proposal",
        "content": "MOTIF\nCREATIVE & TECHNOLOGY STUDIO\nCUSTOM SECTION",
        "updated_at": "2026-01-01",
    }

    class TemplatesCollection:
        async def find_one(self, query, projection):
            return dict(saved_document)

    monkeypatch.setattr(
        templates,
        "db",
        SimpleNamespace(templates=TemplatesCollection()),
    )

    result = await templates._get("proposal")

    assert "EVERY IDEA HAS A SIGNATURE" in result["content"]
    assert "CREATIVE & TECHNOLOGY STUDIO" not in result["content"]
    assert "CUSTOM SECTION" in result["content"]
    assert "CREATIVE & TECHNOLOGY STUDIO" in saved_document["content"]


@pytest.mark.asyncio
async def test_saved_document_can_be_listed_downloaded_and_deleted(monkeypatch):
    class Cursor:
        def __init__(self, collection, query, projection):
            self.collection = collection
            self.query = query
            self.projection = projection

        def sort(self, field, direction):
            self.sort_field = field
            self.sort_direction = direction
            return self

        async def to_list(self, length):
            documents = list(self.collection.documents.values())
            number_exists = self.query.get("document_number", {}).get("$exists")
            if number_exists is False:
                documents = [doc for doc in documents if "document_number" not in doc]
            elif number_exists is True:
                documents = [doc for doc in documents if "document_number" in doc]
            if "kind" in self.query:
                documents = [doc for doc in documents if doc.get("kind") == self.query["kind"]]
            if "numbering_version" in self.query:
                documents = [
                    doc for doc in documents
                    if doc.get("numbering_version") == self.query["numbering_version"]
                ]
            if hasattr(self, "sort_field"):
                documents.sort(
                    key=lambda doc: doc.get(self.sort_field, ""),
                    reverse=self.sort_direction < 0,
                )
            include_fields = {
                key for key, value in self.projection.items() if value == 1 and key != "_id"
            }
            if include_fields:
                documents = [
                    {key: value for key, value in doc.items() if key in include_fields}
                    for doc in documents
                ]
            else:
                documents = [
                    {key: value for key, value in doc.items() if self.projection.get(key) != 0}
                    for doc in documents
                ]
            return documents[:length]

    class SavedDocumentsCollection:
        def __init__(self):
            self.documents = {}

        async def insert_one(self, document):
            self.documents[document["id"]] = dict(document)

        def find(self, query, projection):
            return Cursor(self, query, projection)

        async def find_one(self, query, projection):
            if "id" in query:
                document = self.documents.get(query["id"])
            else:
                document = next(
                    (
                        doc
                        for doc in self.documents.values()
                        if all(doc.get(key) == value for key, value in query.items())
                    ),
                    None,
                )
            return dict(document) if document else None

        async def delete_one(self, query):
            document = self.documents.pop(query["id"], None)
            return SimpleNamespace(deleted_count=bool(document))

        async def update_one(self, query, update):
            document = self.documents.get(query["id"])
            if not document or (
                query.get("document_number", {}).get("$exists") is False
                and "document_number" in document
            ):
                return SimpleNamespace(matched_count=0)
            document.update(update["$set"])
            return SimpleNamespace(matched_count=1)

    class SavedDocumentCounters:
        def __init__(self):
            self.last_numbers = {}

        async def update_one(self, query, update, upsert=False):
            counter_id = query["_id"]
            if counter_id not in self.last_numbers:
                self.last_numbers[counter_id] = update["$max"]["last_number"]
            else:
                self.last_numbers[counter_id] = max(
                    self.last_numbers[counter_id],
                    update["$max"]["last_number"],
                )

        async def find_one(self, query, projection):
            number = self.last_numbers.get(query["_id"])
            return {"last_number": number} if number is not None else None

        async def find_one_and_update(self, query, update, return_document):
            counter_id = query["_id"]
            self.last_numbers[counter_id] += update["$inc"]["last_number"]
            return {"last_number": self.last_numbers[counter_id]}

    collection = SavedDocumentsCollection()
    counters = SavedDocumentCounters()
    collection.documents["old-numbered-proposal"] = {
        "id": "old-numbered-proposal",
        "kind": "proposal",
        "document_number": 503,
        "title": "503 Previous Client Proposal",
        "created_at": "2025-01-01",
        "pdf": _pdf_template("proposal", DEFAULTS["proposal"], 503),
    }

    async def ignore_activity(*args):
        return None

    monkeypatch.setattr(
        templates,
        "db",
        SimpleNamespace(saved_documents=collection, saved_document_counters=counters),
    )
    monkeypatch.setattr(templates, "log_activity", ignore_activity)

    saved = await templates.save_document(
        templates.SavedDocumentIn(
            kind="proposal",
            content=DEFAULTS["proposal"].replace(
                "[Client / Company Name]", "Aky Shah", 1
            ),
        )
    )

    assert saved.title == "01 Aky Shah Proposal"
    assert collection.documents[saved.id]["content"] == DEFAULTS["proposal"].replace(
        "[Client / Company Name]", "Aky Shah", 1
    )
    proposal_text = PdfReader(BytesIO(collection.documents[saved.id]["pdf"])).pages[0].extract_text()
    assert "MOTIF / 01" in proposal_text
    assert await templates._preview_saved_document_number("proposal") == 2
    saved_quotation = await templates.save_document(
        templates.SavedDocumentIn(
            kind="quotation",
            content=DEFAULTS["quotation"].replace(
                "[Client / Company Name]", "Aky Shah", 1
            ),
        )
    )
    assert saved_quotation.title == "501 Aky Shah Quotation"
    quotation_text = PdfReader(BytesIO(collection.documents[saved_quotation.id]["pdf"])).pages[0].extract_text()
    assert "MOTIF / 501" in quotation_text
    assert "Quotation no. 501" in quotation_text
    legacy_content = DEFAULTS["proposal"].replace(
        "[Client / Company Name]", "Aky Shah", 1
    )
    collection.documents["legacy"] = {
        "id": "legacy",
        "kind": "proposal",
        "title": "Project Proposal",
        "created_at": "2025-01-01",
        "content": "• A CONSIDERED CREATIVE PARTNERSHIP\n1 PROJECT OVERVIEW",
        "content_version": 1,
        "pdf": _pdf_template("proposal", legacy_content),
    }
    listed = await templates.list_saved_documents()
    assert {document["id"] for document in listed} == {
        saved.id,
        saved_quotation.id,
        "old-numbered-proposal",
        "legacy",
    }
    assert next(document["title"] for document in listed if document["id"] == "legacy") == (
        "02 Aky Shah Proposal"
    )
    assert next(
        document["title"]
        for document in listed
        if document["id"] == "old-numbered-proposal"
    ) == "503 Previous Client Proposal"

    legacy_detail = await templates.get_saved_document("legacy")
    assert (
        "A CONSIDERED CREATIVE PARTNERSHIP\n1. PROJECT OVERVIEW"
        in legacy_detail["content"]
    )

    detail = await templates.get_saved_document(saved.id)
    assert detail["page_count"] > 0
    assert "Aky Shah" in detail["content"]

    response = await templates.download_saved_document(saved.id)
    assert response.body.startswith(b"%PDF-")
    assert response.headers["content-disposition"].endswith('filename="01-Aky-Shah-Proposal.pdf"')

    preview = await templates.download_saved_document(saved.id, inline=True)
    assert preview.headers["content-disposition"].startswith("inline;")

    collection.documents[saved.id].pop("page_count")
    legacy_detail = await templates.get_saved_document(saved.id)
    assert legacy_detail["page_count"] == detail["page_count"]

    deleted = await templates.delete_saved_document(saved.id)
    assert deleted == {"ok": True}
    with pytest.raises(templates.HTTPException) as error:
        await templates.download_saved_document(saved.id)
    assert error.value.status_code == 404
