from fastapi import APIRouter

from ..chat_logic import chat_reply
from ..schemas import ChatRequest, ChatResponse

router = APIRouter(tags=["chat"])


@router.post("/chat", response_model=ChatResponse)
def post_chat(body: ChatRequest) -> ChatResponse:
    text = chat_reply(body.message, body.pathname or "")
    return ChatResponse(reply=text)
