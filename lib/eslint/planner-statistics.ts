import type { Rule } from "eslint";

/** `ANALYZE` as a statement of its own, and SQLite's own way of running it. */
const STATISTICS = /(?:^|;)\s*ANALYZE\b|\bPRAGMA\s+(?:\w+\.)?optimize\b/i;

/**
 * No code and no test gives SQLite its planner statistics. No program collects them, so a volume
 * test that does measures plans its users never get.
 */
const noPlannerStatistics: Rule.RuleModule = {
  meta: {
    type: "problem",
    docs: { description: "SQLite plans without statistics, as in a program." },
    messages: {
      statistics:
        "No program collects SQLite's planner statistics, so what is measured with them is not what a user gets: write the query so that it finds its index without them.",
    },
    schema: [],
  },
  create: (context) => {
    const check = (node: Rule.Node, text: unknown): void => {
      if (typeof text === "string" && STATISTICS.test(text))
        context.report({ node, messageId: "statistics" });
    };
    return {
      Literal: (node) => {
        check(node, node.value);
      },
      TemplateElement: (node) => {
        check(node, node.value.raw);
      },
    };
  },
};

export default noPlannerStatistics;
