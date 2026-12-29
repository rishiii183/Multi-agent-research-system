import unittest

from demo import FIRST, TOPIC, decide, demo_graph, search
from research_graph import Audit, Draft, Finding, Review, build_research_agent


class ResearchTests(unittest.TestCase):
    def run_graph(self, graph):
        return graph.invoke({"topic": TOPIC})["result"]

    def test_followup_improves_fixture_coverage(self):
        single = self.run_graph(demo_graph(1))
        adaptive = self.run_graph(demo_graph())
        self.assertEqual(len(single["findings"]), 1)
        self.assertTrue(single["limitations"])
        self.assertEqual(len(adaptive["findings"]), 2)
        self.assertEqual(len(adaptive["queries"]), 2)
        self.assertFalse(adaptive["limitations"])

    def test_no_evidence_and_repeated_query(self):
        def repeat(schema, instruction, data):
            if schema is Review:
                return Review(gaps=["Missing price"], next_query=FIRST)
            return decide(schema, instruction, data)
        result = self.run_graph(build_research_agent(repeat, lambda query: []))
        self.assertEqual(result["queries"], [FIRST])
        self.assertEqual(result["findings"], [])
        self.assertTrue(result["limitations"])

    def test_incorrect_and_unsupported_quotes_removed(self):
        def bad_draft(schema, instruction, data):
            if schema is Draft:
                return Draft(findings=[
                    Finding(claim="Wrong price", source_id="S1", quote="Invented text"),
                    Finding(claim="Wrong terms", source_id="S1", quote="Ember"),
                    Finding(claim="Unknown source", source_id="S9", quote="Ember")], limitations=[])
            if schema is Audit:
                return Audit(unsupported=[2], note="Claim 2 lacks support.")
            return decide(schema, instruction, data)
        result = self.run_graph(build_research_agent(bad_draft, search))
        self.assertEqual(result["findings"], [])
        self.assertIn("3 draft finding(s)", result["limitations"][-1])


if __name__ == "__main__":
    unittest.main()
