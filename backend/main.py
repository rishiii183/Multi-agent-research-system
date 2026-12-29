import json
import logging
import os
from collections import deque
from threading import BoundedSemaphore, Lock
from time import monotonic

import uvicorn
from dotenv import load_dotenv
from fastapi import Depends, FastAPI, HTTPException, Request
from starlette.datastructures import Headers
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, StreamingResponse
from langchain_groq import ChatGroq
from pydantic import BaseModel, Field, field_validator
from tavily import TavilyClient

from research_graph import build_research_agent, events, model_decider

load_dotenv()
app = FastAPI(title="ResearchOS API")
default_origins = "https://multi-agent-research-system-six.vercel.app,http://localhost:5173,http://127.0.0.1:5173"
origins = [origin.strip().rstrip("/") for origin in os.getenv("ALLOWED_ORIGINS", default_origins).split(",") if origin.strip()]
if "*" in origins:
    raise ValueError("ALLOWED_ORIGINS requires explicit frontend origins")
class ResearchBodyLimit:
    """Bound the JSON body before FastAPI decodes it, including chunked uploads."""

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http" or scope["method"] != "POST" or not scope["path"].startswith("/api/research"):
            return await self.app(scope, receive, send)

        limit = 16 * 1024
        length = Headers(scope=scope).get("content-length")
        if length is not None and (not length.isascii() or not length.isdecimal() or len(length) > 8 or int(length) > limit):
            return await JSONResponse({"detail": "Request body too large."}, status_code=413)(scope, receive, send)

        received = 0
        async def bounded_receive():
            nonlocal received
            message = await receive()
            received += len(message.get("body", b""))
            if received > limit:
                raise HTTPException(413, "Request body too large.")
            return message

        return await self.app(scope, bounded_receive, send)


app.add_middleware(ResearchBodyLimit)
app.add_middleware(CORSMiddleware, allow_origins=origins, allow_methods=["GET", "POST"], allow_headers=["Content-Type"])
active_runs = BoundedSemaphore(2)


def reserve_run():
    if not active_runs.acquire(blocking=False):
        raise HTTPException(429, "Both research slots are occupied.", headers={"Retry-After": "20"})
    try:
        yield
    finally:
        active_runs.release()


@app.middleware("http")
async def protect_api(request: Request, call_next):
    if request.method == "POST" and request.url.path.startswith("/api/research"):
        origin = request.headers.get("origin")
        if origin is not None and origin not in origins:
            return JSONResponse({"detail": "Origin not permitted."}, status_code=403)
        if request.headers.get("content-type", "").split(";")[0].strip().lower() != "application/json":
            return JSONResponse({"detail": "Expected a JSON request."}, status_code=415)
    response = await call_next(request)
    if request.url.path.startswith("/api/"):
        response.headers["Cache-Control"] = "no-store"
        response.headers["X-Content-Type-Options"] = "nosniff"
    return response
recent_runs = deque()
run_lock = Lock()


class ResearchRequest(BaseModel):
    topic: str = Field(min_length=1, max_length=1500)

    @field_validator("topic", mode="before")
    @classmethod
    def trim(cls, value):
        return value.strip() if isinstance(value, str) else value


def missing_keys():
    return [name for name in ("GROQ_API_KEY", "TAVILY_API_KEY")
            if not os.getenv(name) or "your_" in os.environ[name]]


@app.get("/api/status")
def status():
    missing = missing_keys()
    return {"ready": not missing}


def live_graph():
    if missing_keys():
        raise HTTPException(503, "Live research is awaiting provider configuration.")
    with run_lock:
        now = monotonic()
        while recent_runs and now - recent_runs[0] >= 60:
            recent_runs.popleft()
        if len(recent_runs) >= 5:
            raise HTTPException(429, "Live research is busy. Try again in one minute.", headers={"Retry-After": "60"})
        recent_runs.append(now)
    model = ChatGroq(model=os.getenv("RESEARCH_MODEL", "llama-3.3-70b-versatile"), temperature=0, max_tokens=2048, timeout=30, max_retries=1)
    client = TavilyClient()
    def search(query):
        return client.search(query=query, max_results=4, include_raw_content=True, timeout=20)["results"]
    return build_research_agent(model_decider(model), search)


def safe_events(graph, topic):
    try:
        for event in events(graph, topic):
            yield json.dumps(event) + "\n"
    except Exception as exc:
        logging.error("Research provider failed (%s)", type(exc).__name__)
        yield json.dumps({"type": "error", "message": "Research stopped. Check provider availability, model access, and API credentials."}) + "\n"


@app.post("/api/research/stream", dependencies=[Depends(reserve_run, scope="request")])
def stream(request: ResearchRequest):
    return StreamingResponse(safe_events(live_graph(), request.topic), media_type="application/x-ndjson")


@app.post("/api/research", dependencies=[Depends(reserve_run, scope="request")])
def research(request: ResearchRequest):
    graph = live_graph()
    try:
        return graph.invoke({"topic": request.topic})["result"]
    except Exception as exc:
        logging.error("Research provider failed (%s)", type(exc).__name__)
        raise HTTPException(502, "Research provider failed to complete the run.")


if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=int(os.getenv("PORT", 8000)))
