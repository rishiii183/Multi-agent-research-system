from langchain_groq import ChatGroq # Fixed: Changed from GroqClient
from langgraph.prebuilt import create_react_agent # Fixed: Correct way to build agents
from langchain_core.prompts import ChatPromptTemplate
from langchain_core.output_parsers import StrOutputParser
from tools import web_search, scrape_url
import os
from dotenv import load_dotenv

load_dotenv()

# Model setup - Using a valid Groq model name
groq_api_key = os.getenv("GROQ_API_KEY") or "gsk_placeholder"
llm = ChatGroq(
    model="llama-3.3-70b-versatile", 
    temperature=0,
    api_key=groq_api_key
)

# --- AGENT BUILDERS ---

def build_search_agent():
    """Builds an agent that uses the web_search tool."""
    prompt = (
        "You are an expert search assistant. Use the web_search tool to find info. "
        "IMPORTANT: Use the standard tool-calling format. Do NOT output XML tags like <function>."
    )
    return create_react_agent(llm, tools=[web_search], prompt=prompt)

def build_reader_agent():
    """Builds an agent that uses the scrape_url tool."""
    prompt = (
        "You are a deep-reading assistant. Use the scrape_url tool to extract content. "
        "IMPORTANT: Use the standard tool-calling format. Do NOT output XML tags like <function>."
    )
    return create_react_agent(llm, tools=[scrape_url], prompt=prompt)

# --- WRITER CHAIN ---

writer_prompt = ChatPromptTemplate.from_messages([
    ("system", "You are an expert research writer. Write clear, structured and insightful reports."),
    ("human", """Write a detailed research report on the topic below.

Topic: {topic}

Research Gathered:
{research}

Structure the report as:
- Introduction
- Key Findings (minimum 3 well-explained points)
- Conclusion
- Sources (list all URLs found in the research)

Be detailed, factual and professional."""),
])

writer_chain = writer_prompt | llm | StrOutputParser()

# --- CRITIC CHAIN ---

critic_prompt = ChatPromptTemplate.from_messages([
     ("system", "You are a sharp and constructive research critic. Be honest and specific."),
    ("human", """Review the research report below and evaluate it strictly.

Report:
{report}

Respond in this exact format:

Score: X/10

Strengths:
- ...
- ...

Areas to Improve:
- ...
- ...

One line verdict:
..."""),
])

critic_chain = critic_prompt | llm | StrOutputParser()