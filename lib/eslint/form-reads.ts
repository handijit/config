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

/** app-kit's forms that take `reads`. */
const FORMS = ["WriteFormDialog", "NewRecordPage", "Wizard"];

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

/** `isWrite={false}`: the form only prints or picks. */
const writesNothing = (attribute: Node): boolean =>
  nameOf(attribute["name"] as Node | undefined) === "isWrite" &&
  ((attribute["value"] as Node | null)?.["expression"] as Node | undefined)?.[
    "value"
  ] === false;

/** A property of this name in an object, a wizard's step for one. */
const isPropertyOf = (node: Node, name: string): boolean =>
  node.type === "Property" && nameOf(node["key"] as Node) === name;

/**
 * A form waits for what it reads. app-kit's `useLoad` keeps the last value on the screen while the
 * next is on its way: a dialog saved in between writes the last customer's rows under the new one,
 * and one whose read failed writes what never arrived. So in a component that draws a
 * `WriteFormDialog`, a `NewRecordPage` or a `Wizard`, every `useLoad` it calls stands in the `reads`
 * of one, or of a wizard's step.
 */
const formWaitsForItsReads: Rule.RuleModule = {
  meta: {
    type: "problem",
    docs: { description: "A form waits for what its component reads." },
    messages: {
      unread:
        "This read is not in the `reads` of the component's `{{ form }}`: the form can be saved before it arrives, with the last choice's data, or after it failed. Keep `useLoad`'s answer whole and give it (`reads={[plan]}`, app-kit 8.27). The form writes nothing from it? Disable the rule on the line and say why after ` -- `.",
      reason: reasonFor(RULE),
    },
    schema: [],
  },
  create: (context) => {
    const { sourceCode } = context;
    const loads: Node[] = [];
    const forms: Node[] = [];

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

    /** What the form is given as `reads`: by its own attribute, in a spread or in a wizard's step. */
    const readsOf = (form: Node): Set<Node> => {
      const found = new Set<Node>();
      const collectFrom = (node: Node): void => {
        if (isPropertyOf(node, "reads")) collect(node["value"] as Node, found);
      };
      for (const attribute of form["attributes"] as Node[]) {
        if (attribute.type === "JSXSpreadAttribute")
          visit(attribute["argument"] as Node, collectFrom);
        else if (nameOf(attribute["name"] as Node) === "reads")
          collect(attribute, found);
      }
      stepsOf(form).forEach(collectFrom);
      return found;
    };

    /** What a wizard's `steps` are written with; nothing for the other forms. */
    const stepsOf = (form: Node): Set<Node> => {
      const found = new Set<Node>();
      for (const attribute of form["attributes"] as Node[])
        if (nameOf(attribute["name"] as Node | undefined) === "steps")
          collect(attribute, found);
      return found;
    };

    /** Whether the form can write: a wizard that finishes without writing may still have a step that does. */
    const isWriting = (form: Node): boolean =>
      !(form["attributes"] as Node[]).some(writesNothing) ||
      [...stepsOf(form)].some((node) => isPropertyOf(node, "isWrite"));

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
          FORMS.includes(String(nameOf(node["name"] as Node))) &&
          isWriting(node)
        )
          forms.push(node);
      },
      "Program:exit"() {
        const drawn = forms.map((form) => ({
          name: nameOf(form["name"] as Node) as string,
          within: functionsAround(form),
          reads: readsOf(form),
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
          const [first] = own;
          if (
            first &&
            !own.some(({ reads }) => reads.has(kept) || reads.has(load))
          )
            context.report({
              node: load as unknown as Rule.Node,
              messageId: "unread",
              data: { form: first.name },
            });
        }
      },
    };
  },
};

export default formWaitsForItsReads;
