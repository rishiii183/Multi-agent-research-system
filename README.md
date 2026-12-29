# ResearchOS

ResearchOS is a web research agent that can change its search strategy when the evidence is incomplete. Give it a question and it plans an investigation, retrieves passages, and checks whether they answer the question. The final report pairs each retained finding with a source and a verbatim quotation. You can inspect both the evidence and the sequence of decisions that produced the report.

[Open the research workspace](https://multi-agent-research-system-six.vercel.app) · [Explore the graph implementation](backend/research_graph.py) · [View the API docs](https://researchos-backend-8ker.onrender.com/docs)

## An investigation in practice

**Which hosting plan costs less for an app that must stay online?** The repository includes a reproducible test with two fictional providers. The first search finds Ember’s always-on plan at $12 per month and Cedar’s starter plan at $8. Cedar’s plan sleeps when idle, so its advertised price leaves the original question open.

| Decision | Evidence available | What the graph does |
| --- | --- | --- |
| Review the first search | Ember’s always-on price is known. Cedar’s equivalent price is missing. | Request a focused search for Cedar’s always-on monthly price. |
| Review the follow-up | A third source gives Cedar’s always-on price as $18 per month. | Send both prices and their supporting passages to the writer. |
| Verify the draft | Each finding names its source and quotes the applicable terms. | Publish the supported prices with citations to S1 and S3. |

With a one-search budget, this fixture produces **one supported price and an explicit limitation**. With a second search, it produces **both supported prices**. The fixture uses scripted decisions and fixed passages so the routing behavior can be reproduced without credentials. Measuring general answer quality would require a separate evaluation with live model responses. [Fixture](backend/demo.py) · [Comparison test](backend/test_research.py)

## How the agent makes decisions

```mermaid
flowchart TD
    Q[Research question] --> P[Plan questions and first query]
    P --> S[Search with Tavily]
    S --> R[Read and index passages]
    R --> G{Review coverage}
    G -->|Gap, fresh query, budget available| S
    G -->|Ready to write or budget reached| W[Draft cited findings]
    W --> A[Audit claims and check quotations]
    A --> F[Report findings and limitations]
```

| Stage | Responsibility |
| --- | --- |
| **Plan** | The model breaks the topic into one to four answerable questions and proposes the initial query. |
| **Search** | Tavily returns up to four results per query. The request asks for article text, and the reader can use the search snippet when article text is unavailable. |
| **Read** | Python keeps up to 4,000 characters per passage and assigns a stable ID to each distinct URL. When the same URL returns a longer excerpt, the reader updates the passage under its existing ID. |
| **Review** | The model checks the planned questions against accumulated evidence. LangGraph allows another search only when the reviewer identifies a gap, supplies a fresh nonempty query, and has searches left. The default budget is three searches in total. |
| **Write** | The model returns structured findings containing a claim, source ID, and quotation, plus any limitations. If no usable sources were retrieved, the graph records that limitation directly. |
| **Verify** | The model flags claims the evidence fails to support. Python then checks that the cited source exists and the quotation occurs in its excerpt. Rejected findings are omitted, and the report records the omission. |

**Model integration.** LangChain requests typed outputs for planning, review, drafting, and audit using Pydantic schemas and function calling. The graph accepts a decision callable and a search callable. Production wires these to Groq and Tavily. Tests inject deterministic replacements. Changing the Groq model requires a configuration change and a model that supports structured tool calls.

**Evidence limits.** Exact quote matching establishes that the words occur in the retrieved passage. Assessing whether those words support the claim still involves model judgment. Excerpts can omit context, and a source can itself be wrong. The evidence view gives the reader access to the underlying passage and original URL.

## Using the workspace

1. Enter a question in **Workspace** and start an investigation. The interface receives stage updates as each graph node completes.
2. Read **Findings** for the report and limitations. Select a citation to inspect its passage under **Evidence**.
3. Open **Run trace** to see the queries, source counts, and gaps identified during review.
4. Open **Workflow** for an explanation of each stage. **Back to workspace** returns to the current question or report while an active run continues.
5. Reopen a completed report under **This visit**. Reports live in page memory until refresh or close. The light or dark theme preference persists in browser storage.

## Run locally

Use Python 3.12, Node.js 22.12+ or 24, and npm. Start both services from a checkout of this repository. Live investigations require Groq and Tavily credentials. The backend tests below run without them.

**Backend on Windows (PowerShell)**

```powershell
cd backend
py -3.12 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
Copy-Item .env.example .env
```

**Backend on macOS or Linux**

```sh
cd backend
python3.12 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
cp .env.example .env
```

For a fresh setup, edit the new `backend/.env` with your credentials. Start the API from the activated environment:

```sh
python -m uvicorn main:app --port 8000
```

**Frontend** (second terminal, starting in the repository root)

```sh
cd frontend
npm ci
npm run dev
```

Open the [local workspace](http://localhost:5173) or exercise the endpoints through the [local API docs](http://127.0.0.1:8000/docs).

### Configuration

| Setting | Location | Purpose |
| --- | --- | --- |
| `GROQ_API_KEY` | Backend | Authenticates requests for planning, review, writing, and audit. |
| `TAVILY_API_KEY` | Backend | Authenticates live web searches. |
| `RESEARCH_MODEL` | Backend, optional | Overrides the default Groq model, `llama-3.3-70b-versatile`. |
| `ALLOWED_ORIGINS` | Backend, optional | Comma-separated browser origins. Defaults include the published Vercel frontend and the local Vite origins on port 5173. |
| `VITE_API_URL` | Frontend, optional | Sets the API base URL at build time. Development defaults to port 8000 on loopback. Production defaults to the project’s Render API. |

Store provider credentials in the backend environment. Vite embeds its public configuration in the browser bundle. [Environment template](backend/.env.example)

## HTTP API

| Method and route | Response |
| --- | --- |
| `GET /api/status` | Returns a `ready` boolean indicating whether both provider settings are populated with non-placeholder values. A live investigation exercises authentication. |
| `POST /api/research` | Runs the graph and returns the complete report as JSON. |
| `POST /api/research/stream` | Returns newline-delimited JSON with completed stage events followed by a result, or an error event if execution fails midstream. |

Both POST endpoints accept a JSON object with a `topic` string. After trimming whitespace, the topic must contain between 1 and 1,500 characters. To observe a live run from a POSIX shell:

```sh
curl -N http://127.0.0.1:8000/api/research/stream \
  -H 'Content-Type: application/json' \
  -d '{"topic":"How do SQLite and PostgreSQL handle concurrent writes?"}'
```

The client parses one JSON object per line. For example, a completed reader stage with three accumulated sources emits:

```json
{"type":"stage","stage":"reader","message":"Collected 3 sources so far."}
```

For streamed requests, the final payload lives in the result event’s `data` field. The non-streaming endpoint returns that payload directly. Use `report` for Markdown, `findings` and `sources` for claim-to-passage lookup, `questions` and `queries` for the investigation history, and `feedback` and `limitations` for the audit outcome.

## Tests and reproducibility

With the backend virtual environment active, run these commands from `backend/`:

```sh
python -m unittest discover -v
python -c "from demo import TOPIC, demo_graph; print(demo_graph().invoke({'topic': TOPIC})['result']['report'])"
```

The first command runs graph and HTTP boundary tests. The second prints the fictional hosting report above. Graph tests exercise targeted follow-ups, repeated queries, empty evidence, invented quotations, unknown source IDs, and critic rejection. API tests exercise browser origins, JSON content type, body size for fixed and chunked requests, topic validation, and concurrency slot release. [Graph tests](backend/test_research.py) · [API tests](backend/test_api.py)

From `frontend/`, run `npm run lint` and `npm run build` to check the React source and produce the production bundle in `dist/`.

## Deployment and troubleshooting

The frontend builds with Vite for Vercel. The Render blueprint installs Python dependencies, starts Uvicorn on the platform port, and uses `/api/status` as its health check. When releasing changes to the API contract, deploy the backend first, check its OpenAPI routes, and then build the frontend against that version. [Render blueprint](render.yaml)

| Symptom | What to check |
| --- | --- |
| Workspace reports the service is unavailable | Open the backend’s `/api/status` and `/docs`. Confirm the deployed frontend uses the intended API URL and its exact origin is allowed. |
| Status returns `{"ready":false}` | Set both provider credentials on the backend and restart or redeploy the service. |
| Status is ready but research fails | Verify provider credentials, model access, and provider availability. The standard endpoint returns HTTP 502 on execution failure. Streaming clients should also handle an error event after the connection opens. |
| API returns HTTP 429 | Observe the `Retry-After` header. Each process allows two concurrent investigations and five starts in a rolling minute. |
| API rejects the input | Send `application/json`, keep the request within 16 KiB, and provide a nonempty topic within the character limit. |

Run limits are per worker process. A deployment with multiple workers or replicas needs shared accounting to enforce one service-wide budget. The model adapter also caps each response at 2,048 tokens.

## Where to read the code

| File | Start here to understand |
| --- | --- |
| [backend/research_graph.py](backend/research_graph.py) | Graph state, typed model decisions, conditional routing, and citation checks. |
| [backend/main.py](backend/main.py) | Provider wiring, HTTP and streaming endpoints, browser origin checks, and resource limits. |
| [frontend/src/App.jsx](frontend/src/App.jsx) | Stream consumption, report navigation, evidence inspection, and session history. |
| [backend/demo.py](backend/demo.py) | The offline fixture used to reproduce the search decision. |
| [backend/pipeline.py](backend/pipeline.py) | The original linear pipeline retained for baseline experiments. |

## Author

Rishi Ghosh · [GitHub](https://github.com/rishiii183) · [LinkedIn](https://www.linkedin.com/in/rishighoshofficial/) · [Portfolio](https://www.rizzii.me/)
