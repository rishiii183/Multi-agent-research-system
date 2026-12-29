import { useEffect, useRef, useState } from "react";
import {
  ArrowDownRight,
  ArrowRight,
  ChevronDown,
  CircleDot,
  FileText,
  ArrowLeft,
  ArrowUpRight,
  Layers3,
  LoaderCircle,
  Network,
  Plus,
  Search,
  Sun,
  Moon,
} from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

const API = (
  import.meta.env.VITE_API_URL ||
  (import.meta.env.DEV
    ? "http://127.0.0.1:8000"
    : "https://researchos-backend-8ker.onrender.com")
).replace(/\/+$/, "");
const stages = [
  [
    "Plan",
    "Break the question into researchable parts.",
    "The planner turns your topic into up to four questions and chooses the first search query. For an always-on hosting comparison, it asks what each provider charges for continuous operation.",
  ],
  [
    "Search",
    "Look up relevant sources using a focused query.",
    "The search tool sends the current query to Tavily and requests up to four results. It returns page titles, URLs, and available article text for the reader.",
  ],
  [
    "Read",
    "Collect passages and assign stable source IDs.",
    "The reader keeps a passage from each usable result and gives each URL a source ID, such as S1. If another search finds the same URL, it keeps the longer passage under that ID.",
  ],
  [
    "Review",
    "Identify evidence gaps and choose a follow-up search.",
    "The reviewer compares the collected passages with the planned questions. If a price is missing, it can request a more specific search. Once the search budget is spent, unresolved questions go to the writer as limitations.",
  ],
  [
    "Write",
    "Draft findings with supporting quotations.",
    "The writer drafts each finding alongside a source ID and an exact quotation. It also records questions the evidence leaves open so they appear in the report.",
  ],
  [
    "Verify",
    "Check quotations and remove unsupported findings.",
    "The critic checks whether each quotation supports its claim. The application also checks that the source exists and contains the quoted text. Findings that fail these checks are left out of the report.",
  ],
];
const prompts = [
  "Compare two technologies",
  "Investigate a trade-off",
  "Evaluate a claim",
];
const starters = [
  "Compare PostgreSQL and SQLite for a small collaborative app.",
  "When is serverless hosting cheaper for a continuously running app?",
  "Does switching to a four-day workweek improve employee retention?",
];

async function consume(response, handler) {
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(
      typeof error.detail === "string"
        ? error.detail
        : "Could not start this investigation.",
    );
  }
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  let complete = false;
  function parse(line) {
    if (!line.trim()) return;
    const event = JSON.parse(line);
    if (event.type === "error") throw new Error(event.message);
    handler(event);
    if (event.type === "result") complete = true;
  }
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    const lines = (buffer + value).split("\n");
    buffer = lines.pop();
    lines.forEach(parse);
  }
  parse(buffer);
  if (!complete)
    throw new Error("The connection closed before the report was ready.");
}

function Report({ item }) {
  const [tab, setTab] = useState("Findings");
  const data = item.results;
  return (
    <section className="report">
      <div className="kicker">
        <FileText size={15} /> RESEARCH REPORT
      </div>
      <h1>{item.topic}</h1>
      <div className="tabs">
        {["Findings", "Evidence", "Run trace"].map((t) => (
          <button key={t} aria-pressed={tab === t} onClick={() => setTab(t)}>
            {t}
          </button>
        ))}
      </div>
      {tab === "Findings" && (
        <>
          <article>
            <ReactMarkdown
              remarkPlugins={[remarkGfm]}
              components={{
                strong: ({ children }) => {
                  const match = /^\[(S\d+)\]$/.exec(String(children));
                  if (
                    !match ||
                    !data.sources?.some((source) => source.id === match[1])
                  )
                    return <strong>{children}</strong>;
                  return (
                    <button
                      className="citation"
                      aria-label={"Inspect source " + match[1]}
                      onClick={() => {
                        setTab("Evidence");
                        requestAnimationFrame(() =>
                          document
                            .getElementById("source-" + match[1])
                            ?.focus(),
                        );
                      }}
                    >
                      {children}
                    </button>
                  );
                },
              }}
            >
              {data.report}
            </ReactMarkdown>
          </article>
          <details>
            <summary>Critic review</summary>
            <ReactMarkdown>{data.feedback}</ReactMarkdown>
          </details>
        </>
      )}
      {tab === "Evidence" &&
        (data.sources ? (
          data.sources.map((s) => (
            <details key={s.id} id={"source-" + s.id} tabIndex={-1} open>
              <summary>
                {s.id} · {s.title}
              </summary>
              {(data.findings || [])
                .filter((f) => f.source_id === s.id)
                .map((f, i) => (
                  <blockquote key={i}>{f.quote}</blockquote>
                ))}
              <p>{s.excerpt}</p>

              <a href={s.url} target="_blank" rel="noreferrer">
                Open source ↗
              </a>
            </details>
          ))
        ) : (
          <pre>{data.scraped_content}</pre>
        ))}
      {tab === "Run trace" &&
        (item.trace?.length ? (
          <Trace rows={item.trace} />
        ) : (
          <p>This saved report predates run traces.</p>
        ))}
    </section>
  );
}
function Trace({ rows }) {
  return (
    <ol className="trace">
      {rows.map((row, i) => (
        <li key={i}>
          <CircleDot size={16} />
          <span>{row.message}</span>
        </li>
      ))}
    </ol>
  );
}

export default function App() {
  const [page, setPage] = useState("Workspace"),
    [topic, setTopic] = useState(""),
    [recent, setRecent] = useState([]);
  const [item, setItem] = useState(null),
    [trace, setTrace] = useState([]),
    [running, setRunning] = useState(false);
  const [error, setError] = useState(""),
    [status, setStatus] = useState(null);
  const [theme, setTheme] = useState(
    () => document.documentElement.dataset.theme,
  );
  function toggleTheme() {
    const next = theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    setTheme(next);
    try {
      localStorage.setItem("researchos-theme", next);
    } catch {
      /* Storage is optional. */
    }
  }
  const [checkCount, setCheckCount] = useState(0);
  const input = useRef(null),
    active = useRef(null);
  useEffect(() => {
    const controller = new AbortController();
    fetch(API + "/api/status", {
      signal: AbortSignal.any([controller.signal, AbortSignal.timeout(60000)]),
    })
      .then(async (response) => {
        if (!response.ok) throw new Error();
        const result = await response.json();
        if (typeof result.ready !== "boolean") throw new Error();
        setStatus(result);
      })
      .catch(() => {
        if (!controller.signal.aborted) setStatus({ offline: true });
      });
    return () => controller.abort();
  }, [checkCount]);
  function navigate(next) {
    active.current?.abort();
    active.current = null;
    setPage(next);
    setItem(null);
    setRunning(false);
    setTrace([]);
    setError("");
  }
  async function run() {
    const question = topic.trim();
    if (!question || active.current) return;
    const controller = new AbortController();
    active.current = controller;
    setRunning(true);
    setItem(null);
    setTrace([]);
    setError("");
    const rows = [];
    try {
      const response = await fetch(API + "/api/research/stream", {
        method: "POST",
        signal: controller.signal,

        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic: question }),
      });
      await consume(response, (event) => {
        if (controller.signal.aborted) return;
        if (event.type === "stage") {
          rows.push(event);
          setTrace([...rows]);
        }
        if (event.type === "result") {
          const record = {
            id: crypto.randomUUID(),
            date: new Date().toLocaleDateString(),
            topic: question,
            trace: rows,
            results: event.data,
          };
          setItem(record);
          setRecent((previous) => [record, ...previous]);
        }
      });
    } catch (e) {
      if (!controller.signal.aborted) setError(e.message);
    } finally {
      if (active.current === controller) {
        active.current = null;
        setRunning(false);
      }
    }
  }
  function open(record) {
    navigate("Workspace");
    setItem(record);
  }
  return (
    <>
      <header>
        <div className="brand">
          <span className="mark">
            <Layers3 size={22} />
          </span>
          Research<span className="brand-os">OS</span>
        </div>
        <nav aria-label="Main">
          {["Workspace", "Workflow"].map((t) => (
            <button
              key={t}
              aria-current={page === t ? "page" : undefined}
              onClick={() => setPage(t)}
            >
              {t}
            </button>
          ))}
        </nav>
        <button
          className="theme-switch"
          onClick={toggleTheme}
          aria-label={
            theme === "dark" ? "Switch to light mode" : "Switch to dark mode"
          }
          title={
            theme === "dark" ? "Switch to light mode" : "Switch to dark mode"
          }
        >
          {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
        </button>
      </header>
      <main>
        {page === "Workspace" && !item && !running && (
          <div className="workspace-grid">
            <div className="hero">
              <div className="kicker">RESEARCH WORKSPACE</div>
              <h1>
                What are we
                <br />
                <em>investigating?</em>
              </h1>
              <p>
                Ask a question. Follow the investigation. Inspect the evidence.
              </p>
            </div>
            <section className="compose">
              <div className="section-heading">
                <span className="icon-box">
                  <Search size={19} />
                </span>
                <h2>New investigation</h2>
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  run();
                }}
              >
                <label htmlFor="question">Research question</label>
                <textarea
                  ref={input}
                  id="question"
                  maxLength={1500}
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder="What would you like to find out?"
                />
                <div className="form-foot">
                  <span>{topic.length} / 1500</span>
                  <button
                    className="primary"
                    disabled={!topic.trim() || !status?.ready}
                  >
                    Investigate <ArrowRight size={16} />
                  </button>
                </div>
              </form>
              <div className="suggestions">
                {prompts.map((p, i) => (
                  <button
                    key={p}
                    onClick={() => {
                      setTopic(starters[i]);
                      input.current?.focus();
                    }}
                  >
                    <ArrowDownRight size={13} />
                    {p}
                  </button>
                ))}
              </div>
              {!status?.ready && (
                <div className="setup" role="status">
                  {!status
                    ? "Connecting to the research service…"
                    : status.offline
                      ? "The research service is unavailable."
                      : "Live research is awaiting provider configuration."}
                  {status && (
                    <button
                      type="button"
                      onClick={() => setCheckCount((n) => n + 1)}
                    >
                      Retry connection
                    </button>
                  )}
                </div>
              )}
            </section>
          </div>
        )}
        {page === "Workspace" && running && (
          <section className="report" aria-live="polite">
            <LoaderCircle className="spin" />
            <h1>Investigating…</h1>
            <Trace rows={trace} />
          </section>
        )}
        {page === "Workspace" && error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        {page === "Workspace" && item && (
          <>
            <button className="back" onClick={() => navigate("Workspace")}>
              <Plus size={15} /> New investigation
            </button>
            <Report key={item.id} item={item} />
          </>
        )}
        {page === "Workspace" && !running && recent.length > 0 && (
          <section className="recent">
            <h2>This visit</h2>
            {recent.map((record) => (
              <button key={record.id} onClick={() => open(record)}>
                <FileText size={16} />
                {record.topic}
                <ArrowRight size={15} />
              </button>
            ))}
          </section>
        )}
        {page === "Workflow" && (
          <section className="workflow-page" aria-labelledby="workflow-title">
            <button
              className="workflow-back"
              onClick={() => setPage("Workspace")}
            >
              <ArrowLeft size={16} aria-hidden="true" /> Back to workspace
            </button>
            <div className="workflow-intro">
              <div className="kicker">
                <Network size={16} /> LANGGRAPH WORKFLOW
              </div>
              <h1 id="workflow-title">How ResearchOS investigates</h1>
              <p>
                Follow a question from its first search to a cited finding. If
                the evidence leaves a gap, the reviewer can request another
                search before the writer drafts the report.
              </p>
            </div>
            <div className="workflow">
              {stages.map(([name, summary, description]) => (
                <details
                  key={name}
                  className="stage-card"
                  name="workflow-stage"
                >
                  <summary>
                    <span className="stage-name">
                      {name}
                      <ChevronDown size={17} aria-hidden="true" />
                    </span>
                    <span className="stage-summary">{summary}</span>
                  </summary>
                  <p>{description}</p>
                </details>
              ))}
            </div>
          </section>
        )}
      </main>
      <footer className="site-footer">
        <span>
          ResearchOS <span className="footer-credit">by Rishi Ghosh</span>
        </span>
        <nav aria-label="Author links">
          {[
            ["GitHub", "https://github.com/rishiii183"],
            ["LinkedIn", "https://www.linkedin.com/in/rishighoshofficial/"],
            ["Portfolio", "https://www.rizzii.me/"],
          ].map(([label, href]) => (
            <a key={label} href={href} target="_blank" rel="noreferrer">
              {label}
              <ArrowUpRight size={13} aria-hidden="true" />
            </a>
          ))}
        </nav>
      </footer>
    </>
  );
}
