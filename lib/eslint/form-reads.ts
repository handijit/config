import type { Rule } from "eslint";

import {
  askForReasons,
  isFunction,
  nameOf,
  reasonFor,
  variableOf,
} from "./nodes";
import type { Node } from "./nodes";

/** The package's rule, as a disabling comment names it. */
const RULE = "handijit/form-waits-for-its-reads";

/** The functions around a node, the nearest first. */
const functionsAround = (node: Node): Node[] => {
  const found: Node[] = [];
  let at = node.parent;
  while (at) {
    if (isFunction(at)) found.push(at);
    at = at.parent;
  }
  return found;
};

/** `isWrite={false}`: the dialog only prints or picks. */
const writesNothing = (attribute: Node): boolean =>
  nameOf(attribute["name"] as Node | undefined) === "isWrite" &&
  ((attribute["value"] as Node | null)?.["expression"] as Node | undefined)?.[
    "value"
  ] === false;

/**
 * A form waits for what it reads. app-kit's `useLoad` keeps the last value on the screen while the
 * next is on its way: a dialog saved in between writes the last customer's rows under the new one,
 * and one whose read failed writes what never arrived. So in a component that draws a
 * `WriteFormDialog`, every `useLoad` it calls stands in a dialog's `reads`.
 */
const formWaitsForItsReads: Rule.RuleModule = {
  meta: {
    type: "problem",
    docs: { description: "A form dialog waits for what its component reads." },
    messages: {
      unread:
        "This read is not in the `reads` of the component's `WriteFormDialog`: the form can be saved before it arrives, with the last choice's data, or after it failed. Keep `useLoad`'s answer whole and give it (`reads={[plan]}`, app-kit 8.26). The form writes nothing from it? Disable the rule on the line and say why after ` -- `.",
      reason: reasonFor(RULE),
    },
    schema: [],
  },
  create: (context) => {
    const { sourceCode } = context;
    const loads: Node[] = [];
    const dialogs: Node[] = [];

    const visit = (node: Node, seen: (each: Node) => void): void => {
      seen(node);
      for (const key of sourceCode.visitorKeys[node.type] as string[])
        for (const child of [node[key]].flat() as (Node | null)[])
          if (child) visit(child, seen);
    };

    /** Adds what stands in an expression, and in the variables it names through what they are. */
    const collect = (expression: Node, found: Set<Node>): void =>
      visit(expression, (node) => {
        found.add(node);
        if (node.type !== "Identifier") return;
        const definition = variableOf(context, node)?.defs[0]
          ?.node as unknown as Node | undefined;
        if (definition?.type !== "VariableDeclarator" || found.has(definition))
          return;
        found.add(definition);
        const init = definition["init"] as Node | null;
        // What a read was made from is no read of the form's.
        if (init && !isLoad(init)) collect(init, found);
      });

    /** What the dialog is given as `reads`, by its own attribute or in a spread. */
    const readsOf = (dialog: Node): Set<Node> => {
      const found = new Set<Node>();
      for (const attribute of dialog["attributes"] as Node[]) {
        if (attribute.type === "JSXSpreadAttribute")
          visit(attribute["argument"] as Node, (node) => {
            if (
              node.type === "Property" &&
              nameOf(node["key"] as Node) === "reads"
            )
              collect(node["value"] as Node, found);
          });
        else if (nameOf(attribute["name"] as Node) === "reads")
          collect(attribute, found);
      }
      return found;
    };

    const isLoad = (node: Node): boolean =>
      node.type === "CallExpression" &&
      nameOf(node["callee"] as Node) === "useLoad";

    return {
      Program() {
        askForReasons(context, RULE);
      },
      CallExpression(given: Rule.Node) {
        const node = given as unknown as Node;
        if (isLoad(node)) loads.push(node);
      },
      JSXOpeningElement(given: Rule.Node) {
        const node = given as unknown as Node;
        if (
          nameOf(node["name"] as Node) === "WriteFormDialog" &&
          !(node["attributes"] as Node[]).some(writesNothing)
        )
          dialogs.push(node);
      },
      "Program:exit"() {
        const drawn = dialogs.map((dialog) => ({
          within: functionsAround(dialog),
          reads: readsOf(dialog),
        }));
        for (const load of loads) {
          const [component] = functionsAround(load);
          const own = drawn.filter(({ within }) =>
            within.includes(component as Node)
          );
          // The variable the answer is kept in, whatever is written around the call.
          let kept = load;
          while (kept.type !== "VariableDeclarator" && kept.parent)
            kept = kept.parent;
          if (
            own.length > 0 &&
            !own.some(({ reads }) => reads.has(kept) || reads.has(load))
          )
            context.report({
              node: load as unknown as Rule.Node,
              messageId: "unread",
            });
        }
      },
    };
  },
};

export default formWaitsForItsReads;
