import type { Rule, Scope } from "eslint";

// ESLint's own types know only ESTree, which has no JSX: one loose node covers what the rules read.
type Node = {
  type: string;
  parent?: Node;
  [key: string]: unknown;
};

const isFunction = ({ type }: Node): boolean =>
  type === "ArrowFunctionExpression" ||
  type === "FunctionExpression" ||
  type === "FunctionDeclaration";

/** The name of an object's property, of a JSX attribute or of the function called. */
const nameOf = (node: Node | undefined): string | undefined => {
  if (node?.type === "MemberExpression")
    return nameOf(node["property"] as Node);
  const name = node?.["name"] ?? node?.["value"];
  return typeof name === "string" ? name : undefined;
};

/** The variable a name stands for where it is written. */
const variableOf = (
  { sourceCode }: Rule.RuleContext,
  identifier: Node
): Scope.Variable | undefined => {
  let scope: Scope.Scope | null = sourceCode.getScope(
    identifier as unknown as Rule.Node
  );
  while (scope !== null) {
    const found = scope.set.get(identifier["name"] as string);
    if (found !== undefined) return found;
    scope = scope.upper;
  }
  return undefined;
};

/** What a rule says of a comment that turns it off without a reason. */
const reasonFor = (rule: string): string =>
  `Say why ${rule} is off here: ` + "`-- the reason` at the comment's end.";

/** Reports (`reason`) each comment that turns `rule` off and does not say why after ` -- `. */
const askForReasons = (context: Rule.RuleContext, rule: string): void => {
  for (const comment of context.sourceCode.getAllComments())
    if (
      /^\s*eslint-disable/u.test(comment.value) &&
      comment.value.includes(rule) &&
      !/\s--\s+\S/u.test(comment.value)
    )
      context.report({
        loc: comment.loc as NonNullable<typeof comment.loc>,
        messageId: "reason",
      });
};

export type { Node };
export { askForReasons, isFunction, nameOf, reasonFor, variableOf };
