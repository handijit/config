import type { Rule } from "eslint";

/** The elements that submit the form around them unless told otherwise. */
const BUTTONS = new Set(["button", "Button", "WriteButton"]);

// ESLint's own types know only ESTree, which has no JSX: the few JSX nodes the rule reads.
type Opening = {
  name: { type: string; name?: string; property?: { name: string } };
  attributes: { type: string; name?: { name: unknown } }[];
};

/**
 * A button says its `type`. HTML's default is `submit`: one inside a form that only opens or
 * picks something would save the form as well. A `Button` with an `href` is a link. A spread does
 * not count: nobody sees whether it brings a type.
 */
const buttonHasType: Rule.RuleModule = {
  meta: {
    type: "problem",
    docs: { description: "A button says whether it submits its form." },
    messages: {
      missing:
        'Without a `type` a <{{name}}> submits the form around it: write type="button", or type="submit" when that is what it does.',
    },
    schema: [],
  },
  create: (context) => ({
    JSXOpeningElement(node: Rule.Node) {
      const { name: element, attributes } = node as unknown as Opening;
      const name = element.property?.name ?? element.name;
      if (typeof name !== "string" || !BUTTONS.has(name)) return;
      const has = (attribute: string): boolean =>
        attributes.some(({ name: own }) => own?.name === attribute);
      if (has("type") || (name !== "button" && has("href"))) return;
      context.report({ node, messageId: "missing", data: { name } });
    },
  }),
};

export default buttonHasType;
