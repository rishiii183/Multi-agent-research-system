# ⬡ ResearchOS: Multi-Agent Intelligence Pipeline

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Model: Llama 4 Scout](https://img.shields.io/badge/Model-Llama_4_Scout-blueviolet)](https://groq.com)
[![Stack: FastAPI + React](https://img.shields.io/badge/Stack-FastAPI_%2B_React-38bdf8)](https://fastapi.tiangolo.com)

**ResearchOS** is a sophisticated multi-agent ecosystem designed to perform autonomous, high-fidelity research. By leveraging the low-latency inference of **Groq** and the advanced reasoning of **Llama 4 Scout**, it orchestrates a specialized workforce of AI agents to search, read, synthesize, and critique complex topics in real-time.

---

## 🛰️ System Architecture

ResearchOS uses a **Directed Acyclic Graph (DAG)** workflow powered by **LangGraph**. Unlike simple chat bots, this system breaks down research into distinct cognitive phases:

```mermaid
graph TD
    A[User Topic] -->|Topic String| B[🔍 Search Agent]
    B -->|Search Results & URLs| C[📖 Reader Agent]
    C -->|Scraped Content & Full Text| D[✍️ Writer Chain]
    D -->|Markdown Draft| E[⚖️ Critic Chain]
    E -->|Final Score & Feedback| F[🏁 Final Report]
    E -.->|Rejection & Improvements| D
```

---

## 🔄 Pipeline Execution Sequence

ResearchOS operates on a strict **State-Passing Architecture**. Each step enriches the project's "mental state" before handing it off to the next specialist:

1.  **Handoff A (Topic → Search)**: The User provides a raw topic. The Search Agent identifies intent and expands this into 5+ optimized search queries.
2.  **Handoff B (Search → Reader)**: The Search Agent returns a structured list of sources. The Reader Agent selects the highest-authority URL (e.g., Wikipedia, Academic Journals, Tech Blogs) for a deep-dive scrape.
3.  **Handoff C (Reader → Writer)**: The Reader Agent provides the "raw signal"—the text content stripped of UI noise. The Writer Chain processes this data into a structured hierarchy (Introduction, Findings, Conclusion).
4.  **Handoff D (Writer → Critic)**: The completed draft is passed to the Critic. The Critic acts as an "adversarial agent," looking for logical fallacies or missing citations.
5.  **Handoff E (Critic → User)**: The UI renders the final report alongside the Critic's scorecard, giving the user full transparency into the research quality.

---

## 🛠️ Key Features

- **Autonomous Web Navigation**: Uses the Tavily API to bypass SEO noise and find high-authority sources.
- **Deep Scrape Technology**: Extracts the core signal from web pages, ignoring ads and boilerplate.
- **Cognitive Critique**: A dedicated Critic agent analyzes the draft for bias, depth, and clarity before finalizing.
- **Premium Real-Time UI**: A custom-built React dashboard with glassmorphism, terminal logs, and live agent tracking.
- **Blazing Fast Inference**: Optimized for Groq's Llama 4 Scout model, delivering full reports in under 30 seconds.

---

## 🧬 Agent Deep Dive

### 🔍 1. Search Agent
*   **Role**: Explorer & Strategist.
*   **Engine**: Llama 4 Scout + Tavily Search.
*   **Logic**: Breaks the user topic into multiple search queries to ensure 360-degree coverage of the subject.

### 📖 2. Reader Agent
*   **Role**: Data Miner.
*   **Engine**: Llama 4 Scout + BeautifulSoup.
*   **Logic**: Parses raw HTML from top-tier sources to build a local knowledge base for the writer.

### ✍️ 3. Writer Chain
*   **Role**: Synthesis Expert.
*   **Logic**: Structures data into a professional Markdown format, including Executive Summaries, Key Findings, and Cited Sources.

### ⚖️ 4. Critic Chain
*   **Role**: Quality Assurance.
*   **Logic**: Performs a "stress test" on the report. It assigns a score out of 10 and identifies gaps in reasoning or missing perspectives.

---

## 🚀 Installation & Setup

### 1. Environment Configuration
Create a `.env` file in the root directory:
```env
GROQ_API_KEY=your_groq_api_key
TAVILY_API_KEY=your_tavily_api_key
```

### 2. Backend Initialization
```bash
# Setup virtual environment
python -m venv .venv
source .venv/bin/activate  # Windows: .venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Start the FastAPI server
python main.py
```

### 3. Frontend Initialization
```bash
cd frontend
npm install
npm run dev
```

---

## 💻 Tech Stack
- **AI Orchestration**: LangChain & LangGraph
- **Inference**: Groq (Llama 4 Scout 17B)
- **API Framework**: FastAPI (Python)
- **Frontend**: React + Vite + Framer Motion
- **Icons & Styling**: Lucide-React & Custom CSS

---

## 🗺️ Roadmap
- [ ] **Parallel Scrapers**: Read 5+ sources simultaneously for deeper reports.
- [ ] **PDF Export**: One-click download for research papers.
- [ ] **Historical Archive**: Save and re-examine previous research sessions.
- [ ] **Human-in-the-loop**: Allow users to steer agents mid-search.

---

## 🛡️ License
Distributed under the MIT License. See `LICENSE` for more information.
