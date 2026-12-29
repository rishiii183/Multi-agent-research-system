"""Scripted local demonstration. All plans and prices here are fictional."""
from research_graph import Audit, Draft, Finding, Plan, Review, build_research_agent

TOPIC = "Which fictional hosting plan costs less for an always-on app?"
FIRST = "Ember and Cedar hosting prices"
FOLLOWUP = "Cedar always-on monthly price"
EMBER = "Ember includes always-on hosting for $12 per month."
CEDAR = "Cedar charges $18 per month for always-on hosting."


def search(query):
    if query == FIRST:
        return [{"url": "https://ember.example/pricing", "title": "Ember pricing", "content": EMBER},
                {"url": "https://cedar.example/starter", "title": "Cedar starter plan", "content": "Cedar starts at $8 per month on a plan that sleeps when idle."}]
    return [{"url": "https://cedar.example/always-on", "title": "Cedar always-on plan", "content": CEDAR}]


def decide(schema, instruction, data):
    if schema is Plan:
        return Plan(questions=["What does each provider charge for continuous operation?"], query=FIRST)
    if schema is Review:
        covered = any(s["excerpt"] == CEDAR for s in data["sources"])
        return Review(gaps=[] if covered else ["Cedar's always-on price is missing."], next_query="" if covered else FOLLOWUP)
    if schema is Draft:
        findings = [Finding(claim="Ember costs $12 per month for continuous operation.", source_id="S1", quote=EMBER)]
        if any(s["excerpt"] == CEDAR for s in data["sources"]):
            findings.append(Finding(claim="Cedar costs $18 per month for continuous operation.", source_id="S3", quote=CEDAR))
        return Draft(findings=findings, limitations=[])
    return Audit(unsupported=[], note="The listed monthly rates apply to continuous operation.")


def demo_graph(max_searches=3):
    return build_research_agent(decide, search, max_searches)
