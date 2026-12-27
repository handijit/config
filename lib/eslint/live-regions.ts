import type { ESLint, Linter, Rule } from "eslint";

import buttonHasType from "./button-types";
import noDroppedPress from "./dropped-presses";
import formWaitsForItsReads from "./form-reads";
import noPlannerStatistics from "./planner-statistics";

/**
 * The modules whose `Alert` announces itself: `@handijitcom/ui`'s carries `role="alert"` in the
 * danger and warning tones, `@handijitcom/ui-native`'s is a live region in every tone.
 */
const UI_MODULES = ["@handijitcom/ui", "@handijitcom/ui-native"];

/** The attributes, with the values, that make an element an assertive live region (web and RN). */
const ASSERTIVE: Record<string, string> = {
  role: "alert",
  "aria-live": "assertive",
  accessibilityRole: "alert",
  accessibilityLiveRegion: "assertive",
};

// ESLint's own types know only ESTree, which has no JSX: the few JSX nodes the rule reads.
type Node = { type: string };
type Identifier = Node & { type: "JSXIdentifier"; name: string };
type MemberName = Node & {
  type: "JSXMemberExpression";
  object: Node;
  property: Identifier;
};
type Attribute = Node & {
  type: "JSXAttribute";
  name: Node & { name?: unknown };
  value: (Node & { value?: unknown; expression?: Node }) | null;
};
type Opening = Node & { name: Node; attributes: Node[] };
type Element = Node & {
  type: "JSXElement";
  openingElement: Opening;
  children: Node[];
};
type Fragment = Node & { type: "JSXFragment"; children: Node[] };
type Container = Node & { type: "JSXExpressionContainer"; expression: Node };
type Logical = Node & { type: "LogicalExpression"; right: Node };
type Conditional = Node & {
  type: "ConditionalExpression";
  consequent: Node;
  alternate: Node;
};
type Literal = Node & { type: "Literal"; value: unknown };
type ImportDeclaration = Node & {
  source: { value: string };
  importKind?: string;
  specifiers: (Node & {
    importKind?: string;
    imported: Node & { name?: string; value?: unknown };
    local: { name: string };
  })[];
};

/** A string attribute's value, written plain (`role="alert"`) or as `{"alert"}`. */
const stringValue = (attribute: Attribute): string | undefined => {
  const { value } = attribute;
  if (value === null) return undefined;
  const literal =
    value.type === "JSXExpressionContainer" ? value.expression : value;
  return literal?.type === "Literal" &&
    typeof (literal as Literal).value === "string"
    ? ((literal as Literal).value as string)
    : undefined;
};

/** The attribute that makes the element an assertive live region, if any. */
const assertiveAttribute = (opening: Opening): Attribute | undefined =>
  opening.attributes.find((node): node is Attribute => {
    if (node.type !== "JSXAttribute") return false;
    const attribute = node as Attribute;
    const name = attribute.name.name;
    return (
      typeof name === "string" &&
      ASSERTIVE[name] !== undefined &&
      stringValue(attribute) === ASSERTIVE[name]
    );
  });

/**
 * The elements a child renders directly: the element itself, through a fragment, an expression
 * container, `cond && <X />` and `cond ? <X /> : <Y />`.
 */
const rendered = (node: Node): Element[] => {
  switch (node.type) {
    case "JSXElement":
      return [node as Element];
    case "JSXFragment":
      return (node as Fragment).children.flatMap(rendered);
    case "JSXExpressionContainer":
      return rendered((node as Container).expression);
    case "LogicalExpression":
      return rendered((node as Logical).right);
    case "ConditionalExpression":
      return [
        ...rendered((node as Conditional).consequent),
        ...rendered((node as Conditional).alternate),
      ];
    default:
      return [];
  }
};

type Options = [{ modules?: string[] }?];

/**
 * `handijit/no-alert-in-live-region`: an assertive live region (`role="alert"`,
 * `aria-live="assertive"` or their React Native forms) whose direct child is the UI kit's
 * `Alert`. The Alert announces itself, so the wrapper makes a screen reader say it twice.
 */
const noAlertInLiveRegion: Rule.RuleModule = {
  meta: {
    type: "problem",
    docs: {
      description:
        "Disallow wrapping the UI kit's Alert, which announces itself, in another assertive live region.",
    },
    schema: [
      {
        type: "object",
        properties: {
          modules: { type: "array", items: { type: "string" } },
        },
        additionalProperties: false,
      },
    ],
    messages: {
      double:
        "{{attribute}}=\"{{value}}\" wraps {{module}}'s Alert, which announces itself: a screen reader reads it twice. Drop the wrapper's live region; pick the Alert's tone instead (danger and warning are announced at once).",
    },
  },
  create(context) {
    const [{ modules = UI_MODULES } = {}] = context.options as Options;
    // The local names `Alert` goes by (`import { Alert as A }`) and the namespaces it hangs on.
    const alerts = new Map<string, string>();
    const namespaces = new Map<string, string>();

    const alertModule = (name: Node): string | undefined => {
      if (name.type === "JSXIdentifier")
        return alerts.get((name as Identifier).name);
      if (name.type !== "JSXMemberExpression") return undefined;
      const member = name as MemberName;
      return member.object.type === "JSXIdentifier" &&
        member.property.name === "Alert"
        ? namespaces.get((member.object as Identifier).name)
        : undefined;
    };

    return {
      ImportDeclaration(node) {
        const declaration = node as unknown as ImportDeclaration;
        const source = declaration.source.value;
        if (!modules.includes(source) || declaration.importKind === "type")
          return;
        for (const specifier of declaration.specifiers) {
          if (specifier.type === "ImportNamespaceSpecifier") {
            namespaces.set(specifier.local.name, source);
          } else if (
            specifier.type === "ImportSpecifier" &&
            specifier.importKind !== "type" &&
            (specifier.imported.name ?? specifier.imported.value) === "Alert"
          ) {
            alerts.set(specifier.local.name, source);
          }
        }
      },
      JSXElement(node: Rule.Node) {
        const element = node as unknown as Element;
        const attribute = assertiveAttribute(element.openingElement);
        if (attribute === undefined) return;
        const module = element.children
          .flatMap(rendered)
          .map((child) => alertModule(child.openingElement.name))
          .find((found) => found !== undefined);
        if (module === undefined) return;
        context.report({
          node: attribute as unknown as Rule.Node,
          messageId: "double",
          data: {
            attribute: String(attribute.name.name),
            value: ASSERTIVE[String(attribute.name.name)],
            module,
          },
        });
      },
    };
  },
};

/** The package's own ESLint rules, as a plugin named `handijit`. One object, so configs share it. */
const plugin: ESLint.Plugin = {
  meta: { name: "@handijitcom/config" },
  rules: {
    "button-has-type": buttonHasType,
    "form-waits-for-its-reads": formWaitsForItsReads,
    "no-alert-in-live-region": noAlertInLiveRegion,
    "no-dropped-press": noDroppedPress,
    "no-planner-statistics": noPlannerStatistics,
  },
};

/**
 * No double announcement: the UI kit's `Alert` (from `@handijitcom/ui` or
 * `@handijitcom/ui-native`) is never the direct child of another `role="alert"` or
 * `aria-live="assertive"` element. A rule of its own, not a `no-restricted-syntax` selector, so it
 * never replaces a consumer's `no-restricted-syntax` list nor is replaced by it.
 */
const liveRegions = ({
  files = ["**/*.tsx"],
}: { files?: string[] } = {}): Linter.Config[] => [
  {
    name: "handijit/live-regions",
    files,
    plugins: { handijit: plugin },
    rules: { "handijit/no-alert-in-live-region": "error" },
  },
];

export { liveRegions, noAlertInLiveRegion, plugin };
