# ResearchOS

ResearchOS investigates a question, collects source passages, and decides whether another search would resolve a gap. The workspace shows the report, evidence, and execution trace.

[Open ResearchOS](https://multi-agent-research-system-six.vercel.app)

## Explore the workspace

Submit a research question, then open a citation to inspect the source passage supporting a claim. The run trace shows when the reviewer identified missing evidence and searched again. Open **Workflow** to explore the six stages, then use **Back to workspace** to return to your question or report. A running investigation continues while you explore the workflow.

The workspace supports light and dark themes. Completed reports are available during the current visit.

## Try it locally

Use Python 3.12 and Node.js 22.12+ or 24. From the project directory on Windows:

```powershell
cd backend
py -3.12 -m venv .venv
.\.venv\Scripts\python -m pip install -r requirements.txt
.\.venv\Scripts\python -m uvicorn main:app --port 8000
```

In another terminal:

```powershell
cd frontend
npm ci
npm run dev
```

Open [the workspace](http://localhost:5173). Completed investigations appear under **This visit** until you reload or close the page. The theme toggle remembers your display preference. For live research, copy `backend/.env.example` to `backend/.env`, enter Groq and Tavily credentials, and restart the backend. Set `RESEARCH_MODEL` to a Groq model supporting structured tool calls. A separately hosted frontend can override the production API address using `VITE_API_URL` pointing to its backend at build time.

## How the agent decides

The planner produces research questions and a starting query. Tavily supplies up to four search results per call, including article text when available. The reader deduplicates URLs and stores passages with source IDs. The review node examines the accumulated evidence, identifies gaps, and proposes a follow-up query. LangGraph routes back to search only for an unresolved gap and a fresh query, with a maximum of three searches.

The writer produces claims, source IDs, and quotations. The final audit sees the claims and evidence. The renderer omits claims flagged by the audit, missing source IDs, and quotations that fail an exact passage check. A matching quotation alone cannot establish that the claim is true. The report includes known limitations.

The graph accepts a decision function and search callable. The live decision adapter accepts a LangChain chat model supporting structured function calls. Groq is the configured live provider. The original linear implementation is retained in `backend/pipeline.py` for baseline experiments.

## Verification

Run `python -m unittest discover -v` from the backend virtual environment. Run `npm run lint` and `npm run build` in the frontend.

On the deterministic hosting fixture, a single search covers one of two always-on prices. The adaptive run performs two searches, retrieves the missing price, and covers both. Tests also cover empty evidence, repeated queries, rejected claims, invented quotes, and invalid source IDs. These checks exercise routing and filtering. Live answer quality requires evaluation with real model responses across representative questions.

## API

| Route | Purpose |
|---|---|
| GET /api/status | Live configuration readiness |
| POST /api/research/stream | Stream completed stage events and the final report |
| POST /api/research | Return the completed report as JSON |

Both POST routes accept a JSON object with a `topic` string. Live run starts are capped at five per minute per server process. Each source passage is limited to 4,000 characters. The trace records completed stages and decisions.

## Production operations

The published frontend is [ResearchOS on Vercel](https://multi-agent-research-system-six.vercel.app). Its API is hosted [on Render](https://researchos-backend-8ker.onrender.com/docs). Release the backend first and verify that its OpenAPI schema includes both research endpoints before building the frontend. The status endpoint checks configuration presence. A successful live investigation also checks provider authentication.

Configure Groq and Tavily credentials in the Render service environment. Configure ALLOWED_ORIGINS with exact frontend origins for additional domains. The API accepts JSON research bodies up to 16 KiB and allows two active runs and five starts per minute per worker process. Provider diagnostics stay out of public responses. Scale the rate and concurrency limits across replicas before adding workers.

## Author

Rishi Ghosh · [GitHub](https://github.com/rishiii183) · [LinkedIn](https://www.linkedin.com/in/rishighoshofficial/) · [Portfolio](https://www.rizzii.me/)
