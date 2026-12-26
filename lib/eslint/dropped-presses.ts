import type { Rule, Scope } from "eslint";

// ESLint's own types know only ESTree, which has no JSX: one loose node covers what the rule reads.
type Node = {
  type: string;
  parent?: Node;
  [key: string]: unknown;
};

/** What a press is given as: a button's or a menu item's handler, a dialog's, a template action's. */
const PRESSES = new Set([
  "onClick",
  "onConfirm",
  "onExport",
  "onFinish",
  "onOpen",
  "onPay",
  "onPress",
  "onPrint",
  "onRemove",
  "onRestore",
  "onRowActivate",
  "onSave",
  "onSelect",
  "onSubmit",
]);

/** The package's rule, as a disabling comment names it. */
const RULE = "handijit/no-dropped-press";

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

const has = (members: unknown, name: string): boolean =>
  (members as Node[]).some(
    (member) => nameOf((member["key"] ?? member["name"]) as Node) === name
  );

/** What stands between a notice's `action` and its `toast.success(text, { … })`. */
const IN_OPTIONS = new Set([
  "ConditionalExpression",
  "LogicalExpression",
  "ObjectExpression",
  "Property",
  "SpreadElement",
]);

/** `toast.success(text, { action: { label, onClick } })`: the notice closes at the press. */
const isNoticeAction = (object: Node): boolean => {
  const property = object.parent as Node;
  if (nameOf(property["key"] as Node | undefined) !== "action") return false;
  let at = property;
  while (IN_OPTIONS.has(at.type)) at = at.parent as Node;
  if (at.type !== "CallExpression") return false;
  const callee = at["callee"] as Node;
  return nameOf((callee["object"] ?? callee) as Node) === "toast";
};

/**
 * No press throws its promise away. `onClick={() => void save()}` hides the work from the button:
 * nothing answers the press and a second one starts the work again. The handler answers the promise
 * (`() => save()`) to a component that waits for it, or the button says `isLoading` itself. A
 * handler written apart (`const pay = (): void => void save()`) and what a handler calls in the
 * same file count as the handler.
 */
const noDroppedPress: Rule.RuleModule = {
  meta: {
    type: "problem",
    docs: { description: "A press waits for the work it starts." },
    messages: {
      dropped:
        "The press ({{press}}) throws its promise away: the button does not say it is at work and takes a second press. Answer the promise (`() => work()`) to a component that waits for it (app-kit's `WriteButton`, with `isWrite={false}` for reading), or give the button `isLoading`. Meant so? Disable the rule on the line and say why after ` -- `.",
      reason:
        `Say why ${RULE} is off here: ` +
        "`-- the reason` at the comment's end.",
    },
    schema: [],
  },
  create: (context) => {
    const { sourceCode } = context;
    const reported = new Set<Node>();

    const variableOf = (identifier: Node): Scope.Variable | undefined => {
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
    const definitionOf = (identifier: Node): Node | undefined =>
      variableOf(identifier)?.defs[0]?.node as unknown as Node | undefined;

    /** The function an expression stands for, through a name and `useCallback`. */
    const functionOf = (node: Node | null | undefined): Node | undefined => {
      if (node === null || node === undefined) return undefined;
      if (isFunction(node)) return node;
      if (node.type === "CallExpression")
        return nameOf(node["callee"] as Node) === "useCallback"
          ? functionOf((node["arguments"] as Node[])[0])
          : undefined;
      if (node.type !== "Identifier") return undefined;
      const definition = definitionOf(node);
      if (definition === undefined) return undefined;
      if (isFunction(definition)) return definition;
      return definition.type === "VariableDeclarator" &&
        (definition["id"] as Node).type === "Identifier"
        ? functionOf(definition["init"] as Node)
        : undefined;
    };

    /**
     * The work is followed: by app-kit's `useWorking().start`, or by a `.finally(…)` that lifts what
     * the press put up (`setPrinting(false)`).
     */
    const isWaitedFor = (callee: Node): boolean => {
      if (callee.type === "MemberExpression")
        return nameOf(callee) === "finally";
      if (callee.type !== "Identifier") return false;
      const init = definitionOf(callee)?.["init"] as Node | null | undefined;
      return nameOf(init?.["callee"] as Node | undefined) === "useWorking";
    };

    /** The promises `node` throws away, in itself and in the file's functions it calls. */
    const droppedIn = (node: Node, seen: Set<Node>): Node[] => {
      const found: Node[] = [];
      const visit = (each: Node): void => {
        if (each.type === "UnaryExpression" && each["operator"] === "void") {
          const thrown = each["argument"] as Node;
          const call = (
            thrown.type === "ChainExpression" ? thrown["expression"] : thrown
          ) as Node;
          if (
            call.type === "CallExpression" &&
            !isWaitedFor(call["callee"] as Node)
          ) {
            found.push(each);
            return;
          }
        }
        if (each.type === "CallExpression") {
          const called = functionOf(each["callee"] as Node);
          if (called !== undefined) found.push(...droppedBy(called, seen));
        }
        for (const key of sourceCode.visitorKeys[each.type] as string[])
          for (const child of [each[key]].flat() as (Node | null)[])
            if (child && !isFunction(child)) visit(child);
      };
      visit(node);
      return found;
    };
    const droppedBy = (handler: Node, seen: Set<Node>): Node[] => {
      if (seen.has(handler)) return [];
      seen.add(handler);
      return droppedIn(handler["body"] as Node, seen);
    };

    const check = (press: string, value: Node): void => {
      const handler = functionOf(value);
      if (handler === undefined) return;
      for (const node of droppedBy(handler, new Set())) {
        if (reported.has(node)) continue;
        reported.add(node);
        context.report({
          node: node as unknown as Rule.Node,
          messageId: "dropped",
          data: { press },
        });
      }
    };

    return {
      Program() {
        for (const comment of sourceCode.getAllComments())
          if (
            /^\s*eslint-disable/u.test(comment.value) &&
            comment.value.includes(RULE) &&
            !/\s--\s+\S/u.test(comment.value)
          )
            context.report({
              loc: comment.loc as NonNullable<typeof comment.loc>,
              messageId: "reason",
            });
      },
      JSXAttribute(given: Rule.Node) {
        const node = given as unknown as Node;
        const press = nameOf(node["name"] as Node) as string;
        const element = node.parent as Node;
        const value = node["value"] as Node | null;
        if (
          !PRESSES.has(press) ||
          value?.type !== "JSXExpressionContainer" ||
          has(
            (element["attributes"] as Node[]).filter(
              ({ type }) => type === "JSXAttribute"
            ),
            "isLoading"
          ) ||
          // A form of the page's own submits; its button says it is at work.
          nameOf(element["name"] as Node) === "form"
        )
          return;
        check(press, value["expression"] as Node);
      },
      Property(given: Rule.Node) {
        const node = given as unknown as Node;
        const press = nameOf(node["key"] as Node);
        const object = node.parent as Node;
        if (press === undefined || object.type !== "ObjectExpression") return;
        const siblings = (object["properties"] as Node[]).filter(
          ({ type }) => type === "Property"
        );
        // A template's action is `{ label, run }`; a shortcut has no button.
        const isPress =
          PRESSES.has(press) ||
          (press === "run" &&
            has(siblings, "label") &&
            !has(siblings, "shortcut"));
        if (!isPress || has(siblings, "isLoading") || isNoticeAction(object))
          return;
        check(press, node["value"] as Node);
      },
    };
  },
};

export default noDroppedPress;
