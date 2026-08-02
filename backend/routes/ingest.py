from fastapi import APIRouter, HTTPException

from models.schemas import IngestRequest, IngestResponse
from services.rag import ingest_document

router = APIRouter(prefix="/ingest", tags=["ingest"])


@router.post("", response_model=IngestResponse)
async def ingest(request: IngestRequest) -> IngestResponse:
    try:
        return ingest_document(request.content.strip(), request.metadata)
    except ValueError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to ingest document: {exc}",
        ) from exc
