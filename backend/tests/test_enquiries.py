from types import SimpleNamespace

import pytest
from fastapi import BackgroundTasks, HTTPException

from routers import enquiries
from models.content import EnquiryIn


class EnquiriesCollection:
    def __init__(self):
        self.documents = []
        self.updates = []

    async def insert_one(self, document):
        self.documents.append(dict(document))

    async def update_one(self, query, update):
        self.updates.append((query, update))


@pytest.fixture
def enquiry_setup(monkeypatch):
    collection = EnquiriesCollection()
    monkeypatch.setattr(enquiries, "db", SimpleNamespace(enquiries=collection))
    monkeypatch.setattr(enquiries, "_RATE", {})

    async def load_settings():
        return {
            "contact": {
                "alerts_enabled": True,
                "alert_email": "owner@example.com",
                "success_message": "Received",
            }
        }

    async def log_activity(*_args):
        return None

    monkeypatch.setattr(enquiries, "load_settings", load_settings)
    monkeypatch.setattr(enquiries, "log_activity", log_activity)
    request = SimpleNamespace(
        headers={"x-forwarded-for": "192.0.2.10", "host": "example.com"},
        client=SimpleNamespace(host="192.0.2.10"),
    )
    body = EnquiryIn(
        full_name="Asha Patel",
        email="asha@example.com",
        description="I would like to discuss a project.",
    )
    return collection, request, body


@pytest.mark.asyncio
async def test_submission_schedules_and_sends_owner_alert(enquiry_setup, monkeypatch):
    collection, request, body = enquiry_setup
    sent = []

    async def send_email(**kwargs):
        sent.append(kwargs)

    monkeypatch.setattr(enquiries, "send_email", send_email)
    background_tasks = BackgroundTasks()

    response = await enquiries.submit_enquiry(body, request, background_tasks)

    assert response.ok is True
    assert response.message == "Received"
    assert len(collection.documents) == 1
    assert len(background_tasks.tasks) == 1
    await background_tasks()

    assert sent[0]["to"] == ["owner@example.com"]
    assert collection.updates == [
        ({"id": collection.documents[0]["id"]}, {"$set": {"alert_sent": True}})
    ]


@pytest.mark.asyncio
async def test_failed_owner_alert_is_recorded_without_failing_submission(enquiry_setup, monkeypatch):
    collection, request, body = enquiry_setup

    async def fail_to_send(**_kwargs):
        raise HTTPException(503, "Email is not configured yet")

    monkeypatch.setattr(enquiries, "send_email", fail_to_send)
    background_tasks = BackgroundTasks()

    response = await enquiries.submit_enquiry(body, request, background_tasks)
    await background_tasks()

    assert response.ok is True
    assert len(collection.documents) == 1
    assert collection.updates == [
        ({"id": collection.documents[0]["id"]}, {"$set": {"alert_sent": False}})
    ]
