from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from pipeline import run_research_pipeline
import uvicorn

import traceback
import asyncio
from concurrent.futures import ThreadPoolExecutor

app = FastAPI(title="ResearchOS API")
executor = ThreadPoolExecutor()

# Enable CORS for the React frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

class ResearchRequest(BaseModel):
    topic: str

@app.post("/api/research")
async def start_research(request: ResearchRequest):
    print(f"\n[API] Received research request for: {request.topic}")
    try:
        # Run the synchronous pipeline in a separate thread to avoid blocking
        loop = asyncio.get_event_loop()
        result = await loop.run_in_executor(executor, run_research_pipeline, request.topic)
        print("[API] Pipeline finished successfully.")
        return result
    except Exception as e:
        print(f"[API] Error during pipeline execution:\n{traceback.format_exc()}")
        raise HTTPException(status_code=500, detail=str(e))

import os

if __name__ == "__main__":
    port = int(os.environ.get("PORT", 8000))
    uvicorn.run("main:app", host="0.0.0.0", port=port)
