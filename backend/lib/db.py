"""Shared Mongo handle — import `client`/`db` from here (server.py, routers, seed.py)."""

import logging
import os
from pathlib import Path

from dotenv import load_dotenv
from motor.motor_asyncio import AsyncIOMotorClient
from pymongo import ASCENDING, DESCENDING, IndexModel

load_dotenv(Path(__file__).parent.parent / ".env")

mongo_url = os.environ["MONGO_URL"]
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ["DB_NAME"]]

logger = logging.getLogger(__name__)

# One entry per collection: every field a route filters, sorts, or dedupes on. Applied by ensure_indexes() at startup.
INDEXES: dict[str, list[IndexModel]] = {
    "admins": [IndexModel([("id", ASCENDING)], name="id", unique=True),
               IndexModel([("username", ASCENDING)], name="username", unique=True)],
    "sessions": [IndexModel([("token_hash", ASCENDING)], name="token_hash", unique=True),
                 IndexModel([("admin_id", ASCENDING)], name="admin_id"),
                 IndexModel([("expires_at", ASCENDING)], name="expires_ttl", expireAfterSeconds=0)],
    "projects": [IndexModel([("id", ASCENDING)], name="id", unique=True), IndexModel([("slug", ASCENDING)], name="slug"),
                 IndexModel([("published", ASCENDING), ("order", ASCENDING)], name="pub_order")],
    "films": [IndexModel([("id", ASCENDING)], name="id", unique=True),
              IndexModel([("published", ASCENDING), ("order", ASCENDING)], name="pub_order")],
    "film_categories": [IndexModel([("id", ASCENDING)], name="id", unique=True)],
    "solutions": [IndexModel([("id", ASCENDING)], name="id", unique=True),
                  IndexModel([("published", ASCENDING), ("order", ASCENDING)], name="pub_order")],
    "case_studies": [IndexModel([("id", ASCENDING)], name="id", unique=True), IndexModel([("slug", ASCENDING)], name="slug"),
                     IndexModel([("published", ASCENDING), ("order", ASCENDING)], name="pub_order")],
    "pages": [IndexModel([("key", ASCENDING)], name="key", unique=True)],
    "settings": [IndexModel([("key", ASCENDING)], name="key", unique=True)],
    "enquiries": [IndexModel([("id", ASCENDING)], name="id", unique=True),
                  IndexModel([("status", ASCENDING), ("created_at", DESCENDING)], name="status_created"),
                  IndexModel([("created_at", DESCENDING)], name="created")],
    "media": [IndexModel([("id", ASCENDING)], name="id", unique=True),
              IndexModel([("is_deleted", ASCENDING), ("created_at", DESCENDING)], name="live_created")],
    "activity": [IndexModel([("created_at", DESCENDING)], name="created")],
    "cron_runs": [IndexModel([("run_id", ASCENDING)], name="run_id", unique=True)],
    "crm_clients": [IndexModel([("id", ASCENDING)], name="id", unique=True),
                    IndexModel([("stage", ASCENDING), ("updated_at", DESCENDING)], name="stage_updated"),
                    IndexModel([("enquiry_id", ASCENDING)], name="enquiry_id"),
                    IndexModel([("next_follow_up", ASCENDING)], name="follow_up")],
    "templates": [IndexModel([("kind", ASCENDING)], name="kind", unique=True)],
    "saved_documents": [IndexModel([("id", ASCENDING)], name="id", unique=True),
                        IndexModel([("created_at", DESCENDING)], name="created")],
    "services_pricing": [IndexModel([("key", ASCENDING)], name="key", unique=True)],
    "proposal_quotation_settings": [
        IndexModel([("key", ASCENDING)], name="key", unique=True),
    ],
    "proposal_quotation_documents": [
        IndexModel([("id", ASCENDING)], name="id", unique=True),
        IndexModel(
            [("kind", ASCENDING), ("document_number", ASCENDING)],
            name="kind_document_number",
            unique=True,
        ),
        IndexModel([("created_at", DESCENDING)], name="created"),
    ],
}


async def ensure_indexes() -> None:
    for collection, models in INDEXES.items():
        for model in models:  # one at a time so a bad spec skips only itself
            try:
                await db[collection].create_indexes([model])
            except Exception as exc:  # never block boot on an index; the log line names what to fix
                logger.error("ensure_indexes(%s.%s): %s", collection, model.document["name"], exc)
