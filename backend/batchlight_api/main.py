"""Local API for the Batchlight frontend. Run: uvicorn batchlight_api.main:app --port 8000"""
import os
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from .matching import freshness, verify
from .records import load

DATA = Path(os.environ.get("BATCHLIGHT_DATA", Path(__file__).resolve().parent.parent / "data"))


class VerifyRequest(BaseModel):
    product_name: str = Field(min_length=1, max_length=200)
    batch: str = Field(min_length=1, max_length=60)
    manufacturer: str | None = Field(default=None, max_length=200)
    expiry: str | None = None
    input_source: str = "manual"


def create_app(data_dir: Path = DATA) -> FastAPI:
    records, manifest = load(data_dir)
    app = FastAPI(title="Batchlight (student project, local)")
    app.add_middleware(CORSMiddleware, allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
                       allow_methods=["GET", "POST"], allow_headers=["Content-Type"])

    @app.post("/v1/verify")
    def post_verify(request: VerifyRequest):
        return verify(request.model_dump(), records, manifest)

    @app.get("/v1/sources/status")
    def status():
        return dict(records=len(records), reviewed=sum(r.reviewed for r in records), freshness=freshness(manifest))

    return app


app = create_app()
