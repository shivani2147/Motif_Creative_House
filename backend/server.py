import asyncio
import logging
import os
from contextlib import asynccontextmanager, suppress
from pathlib import Path

from dotenv import load_dotenv
from fastapi import APIRouter, FastAPI
from starlette.middleware.cors import CORSMiddleware

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

from lib.auth import ensure_admin  # noqa: E402
from lib.db import client, ensure_indexes  # noqa: E402
from lib.usage import refresh_public_media  # noqa: E402
from routers import auth, content, crm, cron, document_management, enquiries, media, services_pricing, templates  # noqa: E402

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    app.state.index_task = asyncio.create_task(ensure_indexes())
    try:
        await ensure_admin()
        await content.seed_defaults()
        await content.migrate()
        await services_pricing.seed_services_pricing()
        await refresh_public_media()
    except Exception as exc:  # never block boot
        logger.error("startup seed failed: %s", exc)
    yield
    app.state.index_task.cancel()
    with suppress(asyncio.CancelledError):
        await app.state.index_task
    client.close()


app = FastAPI(lifespan=lifespan, title="MOTIF API")
api_router = APIRouter(prefix="/api")


@api_router.get("/")
async def root():
    return {"message": "MOTIF API"}


# Public (no auth) and admin (require_admin on every route) routers are kept separate.
api_router.include_router(auth.router)
api_router.include_router(content.public_router)
api_router.include_router(content.admin_router)
api_router.include_router(enquiries.public_router)
api_router.include_router(enquiries.admin_router)
api_router.include_router(media.public_router)
api_router.include_router(media.admin_router)
api_router.include_router(crm.router)
api_router.include_router(templates.router)
api_router.include_router(services_pricing.router)
api_router.include_router(document_management.router)
api_router.include_router(cron.router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(api_router)
