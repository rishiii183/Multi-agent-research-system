# ResearchOS: Multi-Agent Intelligence Pipeline

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Model: Llama 3.3 70B](https://img.shields.io/badge/Model-Llama_3.3_70B-blueviolet)](https://groq.com)
[![Stack: FastAPI + React](https://img.shields.io/badge/Stack-FastAPI_%2B_React-38bdf8)](https://fastapi.tiangolo.com)

**ResearchOS** is a multi-agent ecosystem designed to perform autonomous, high-fidelity research. By leveraging the low-latency inference of **Groq** and **Llama 3.3 70B Versatile**, it orchestrates a workforce of AI agents to search, read, synthesize, and critique complex topics in real-time.

---

## System Architecture

ResearchOS uses a **Directed Acyclic Graph (DAG)** workflow powered by **LangGraph**. Unlike simple chat bots, this system breaks down research into distinct cognitive phases:

```mermaid
graph TD
    A[User Topic] -->|Topic String| B[Search Agent]
    B -->|Search Results & URLs| C[Reader Agent]
    C -->|Scraped Content & Full Text| D[Writer Chain]
    D -->|Markdown Draft| E[Critic Chain]
    E -->|Final Score & Feedback| F[Final Report]
    E -.->|Rejection & Improvements| D
```

---

## Pipeline Execution Sequence

ResearchOS operates on a strict **State-Passing Architecture**. Each step enriches the project's mental state before handing it off to the next specialist:

1. **Handoff A (Topic -> Search)**: The User provides a raw topic. The Search Agent identifies intent and executes optimized search queries.
2. **Handoff B (Search -> Reader)**: The Search Agent returns a structured list of sources. The Reader Agent selects top URLs for a deep-dive scrape.
3. **Handoff C (Reader -> Writer)**: The Reader Agent provides clean text content stripped of UI noise. The Writer Chain processes this data into a structured report hierarchy.
4. **Handoff D (Writer -> Critic)**: The completed draft is passed to the Critic. The Critic acts as an adversarial agent to verify facts and assess report quality.
5. **Handoff E (Critic -> User)**: The UI renders the final report alongside the Critic's scorecard.

---

## Key Features

- **Autonomous Web Navigation**: Uses the Tavily API to find high-authority sources.
- **Deep Scrape Technology**: Extracts core signal from web pages, ignoring ads and boilerplate.
- **Cognitive Critique**: A dedicated Critic agent analyzes the draft for depth, clarity, and factual alignment before finalizing.
- **Real-Time UI**: Custom React dashboard with live agent tracking and execution visualizers.
- **Fast Inference**: Optimized for Groq's low latency Llama 3.3 70B model.

---

## Agent Deep Dive

### 1. Search Agent
- **Role**: Explorer & Strategist.
- **Engine**: Llama 3.3 70B Versatile + Tavily Search.
- **Logic**: Executes web searches to gather key sources for the topic.

### 2. Reader Agent
- **Role**: Data Miner.
- **Engine**: Llama 3.3 70B Versatile + BeautifulSoup.
- **Logic**: Parses raw HTML from top sources to extract clean text data.

### 3. Writer Chain
- **Role**: Synthesis Expert.
- **Logic**: Structures data into Markdown format, including Executive Summaries, Key Findings, and Cited Sources.

### 4. Critic Chain
- **Role**: Quality Assurance.
- **Logic**: Evaluates the report, assigning a score out of 10 and identifying strengths and areas to improve.

---

## Installation & Setup

### 1. Environment Configuration
Create a `.env` file in the backend directory:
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

## Tech Stack
- **AI Orchestration**: LangChain & LangGraph
- **Inference**: Groq (Llama 3.3 70B Versatile)
- **API Framework**: FastAPI (Python)
- **Frontend**: React + Vite + Framer Motion
- **Icons & Styling**: Lucide-React & Custom CSS

---

## License
Distributed under the MIT License.
