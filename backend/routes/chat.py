from fastapi import APIRouter, HTTPException

from models.schemas import (
    ChatMessage,
    ChatRequest,
    ChatResponse,
    ChatSession,
    CreateSessionRequest,
)
import re

from prompts import HTML_ARTIFACT_PROMPT, MARKDOWN_ARTIFACT_PROMPT, SHIP30_PROMPT, STANDARD_QA_PROMPT
from services.rag import run_rag_query
from services.supabase_client import create_session, get_session_messages, get_sessions

router = APIRouter(prefix="/chat", tags=["chat"])


@router.post("/sessions", response_model=ChatSession)
async def create_chat_session(request: CreateSessionRequest) -> ChatSession:
    try:
        session = create_session(request.title.strip())
        return ChatSession(**session)
    except ValueError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to create session: {exc}",
        ) from exc


@router.get("/sessions", response_model=list[ChatSession])
async def list_chat_sessions() -> list[ChatSession]:
    try:
        sessions = get_sessions()
        return [ChatSession(**session) for session in sessions]
    except ValueError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to retrieve sessions: {exc}",
        ) from exc


@router.get("/sessions/{session_id}/messages", response_model=list[ChatMessage])
async def list_session_messages(session_id: str) -> list[ChatMessage]:
    try:
        messages = get_session_messages(session_id)
        return [ChatMessage(**message) for message in messages]
    except ValueError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to retrieve messages: {exc}",
        ) from exc


@router.post("", response_model=ChatResponse)
async def chat(request: ChatRequest) -> ChatResponse:
    try:
        msg_lower = request.message.lower()
        requested_skill = request.skill
        
        html_keywords = ["html", "css", "landing page", "pricing page", "dashboard", "ui", "frontend", "website", "webpage", "responsive", "portfolio", "login page", "signup page", "component", "template"]
        markdown_keywords = ["markdown", "readme", "documentation", "prd", "design doc", "specification", "report", "checklist", "meeting notes", "proposal", "project plan", "architecture document"]
        ship30_keywords = ["ship30", "ship30for30", "essay", "blog", "article", "newsletter", "long-form", "write an essay", "write a blog", "write an article", "medium post", "linkedin article"]
        rag_keywords = ["lenny", "podcast", "transcript", "episode", "speaker", "insight", "previous conversation"]

        def has_keyword(text, keywords):
            return any(re.search(r'\b' + re.escape(kw) + r'\b', text) for kw in keywords)

        def get_matched_keyword(text, keywords):
            for kw in keywords:
                if re.search(r'\b' + re.escape(kw) + r'\b', text):
                    return kw
            return None

        detected_skill = requested_skill

        if not requested_skill or requested_skill.lower() == "auto":
            if has_keyword(msg_lower, html_keywords):
                detected_skill = "HTML Artifact"
                reason = f"Detected keyword '{get_matched_keyword(msg_lower, html_keywords)}'"
            elif has_keyword(msg_lower, markdown_keywords):
                detected_skill = "Markdown Artifact"
                reason = f"Detected keyword '{get_matched_keyword(msg_lower, markdown_keywords)}'"
            elif has_keyword(msg_lower, ship30_keywords):
                detected_skill = "Ship30for30"
                reason = f"Detected keyword '{get_matched_keyword(msg_lower, ship30_keywords)}'"
            else:
                detected_skill = "Standard"
                reason = "No specific keywords"
            
            print(f"\nAuto Intent Detection\nDetected Skill: {detected_skill}")
        else:
            if requested_skill == "ship30for30":
                detected_skill = "Ship30for30"
            elif requested_skill == "artifact":
                if has_keyword(msg_lower, html_keywords):
                    detected_skill = "HTML Artifact"
                else:
                    detected_skill = "Markdown Artifact"
            elif requested_skill == "standard":
                detected_skill = "Standard"

        if detected_skill == "Ship30for30":
            system_prompt = SHIP30_PROMPT
            include_rag = True
            rag_reason = "Default enabled for Ship30"
        elif detected_skill == "HTML Artifact":
            system_prompt = HTML_ARTIFACT_PROMPT
            if has_keyword(msg_lower, rag_keywords):
                include_rag = True
                rag_reason = f"Detected keyword '{get_matched_keyword(msg_lower, rag_keywords)}'"
            else:
                include_rag = False
                rag_reason = "Generic HTML request"
        elif detected_skill == "Markdown Artifact":
            system_prompt = MARKDOWN_ARTIFACT_PROMPT
            if has_keyword(msg_lower, rag_keywords):
                include_rag = True
                rag_reason = f"Detected keyword '{get_matched_keyword(msg_lower, rag_keywords)}'"
            else:
                include_rag = False
                rag_reason = "Generic Markdown request"
        else:
            system_prompt = STANDARD_QA_PROMPT
            include_rag = True
            rag_reason = "Default enabled for Standard"
            detected_skill = "Standard"

        if not requested_skill or requested_skill.lower() == "auto":
            print(f"RAG: {'Enabled' if include_rag else 'Disabled'}\nReason: {rag_reason}\n")

        return run_rag_query(
            request.message.strip(),
            request.session_id,
            request.llm_provider,
            system_prompt=system_prompt,
            skill=detected_skill,
            include_rag=include_rag,
            api_key=request.api_key,
        )
    except ValueError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to process chat request: {exc}",
        ) from exc
