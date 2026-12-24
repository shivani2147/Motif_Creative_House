import pytest
from fastapi import HTTPException

import emailer
from emailer import send_email


class FakeSMTP:
    def __init__(self, host, port, timeout):
        self.connection = (host, port, timeout)
        self.message = None
        self.login_credentials = None

    def __enter__(self):
        return self

    def __exit__(self, *_args):
        return None

    def ehlo(self):
        return None

    def starttls(self, context):
        self.tls_context = context

    def login(self, username, password):
        self.login_credentials = (username, password)

    def send_message(self, message):
        self.message = message
        return {}


@pytest.mark.asyncio
async def test_smtp_email_sends_html_using_configured_credentials(monkeypatch):
    sent = []

    def smtp_factory(*args, **kwargs):
        client = FakeSMTP(*args, **kwargs)
        sent.append(client)
        return client

    monkeypatch.setenv("EMAIL_PROVIDER", "smtp")
    monkeypatch.setenv("SMTP_USERNAME", "studio@example.com")
    monkeypatch.setenv("SMTP_PASSWORD", "app-password")
    monkeypatch.setenv("SMTP_FROM_ADDRESS", "studio@example.com")
    monkeypatch.setenv("SMTP_HOST", "smtp.gmail.com")
    monkeypatch.setenv("SMTP_PORT", "587")
    monkeypatch.setattr(emailer.smtplib, "SMTP", smtp_factory)

    message_id = await send_email(
        to=["owner@example.com"],
        subject="New enquiry",
        html="<p>New enquiry received</p>",
    )

    assert len(sent) == 1
    assert sent[0].connection == ("smtp.gmail.com", 587, 30)
    assert sent[0].login_credentials == ("studio@example.com", "app-password")
    assert sent[0].message["To"] == "owner@example.com"
    assert sent[0].message.get_content_type() == "multipart/alternative"
    assert sent[0].message.get_payload()[1].get_content().rstrip("\n") == "<p>New enquiry received</p>"
    assert message_id == sent[0].message["Message-ID"]


@pytest.mark.asyncio
async def test_smtp_email_requires_credentials(monkeypatch):
    monkeypatch.setenv("EMAIL_PROVIDER", "smtp")
    monkeypatch.setenv("SMTP_USERNAME", "studio@example.com")
    monkeypatch.delenv("SMTP_PASSWORD", raising=False)

    with pytest.raises(HTTPException, match="SMTP email is not configured yet"):
        await send_email(
            to=["owner@example.com"],
            subject="New enquiry",
            html="<p>New enquiry received</p>",
        )
