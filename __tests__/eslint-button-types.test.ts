import { RuleTester } from "eslint";
import tseslint from "typescript-eslint";
import { describe, expect, it, test } from "vitest";

import { app, buttonTypes, library, reactNative } from "../lib/eslint";
import buttonHasType from "../lib/eslint/button-types";
import { fixture, lintText } from "./helpers/lint.helper";

RuleTester.describe = describe;
RuleTester.it = it;

const tester = new RuleTester({
  languageOptions: {
    parser: tseslint.parser,
    parserOptions: { ecmaFeatures: { jsx: true } },
  },
});
const missing = (name: string) => [{ messageId: "missing", data: { name } }];

tester.run("button-has-type", buttonHasType, {
  valid: [
    'const A = () => <button type="button">x</button>;',
    'const A = () => <Button type="submit">x</Button>;',
    "const A = ({ type }) => <WriteButton {...p} type={type}>x</WriteButton>;",
    'const A = () => <Button href="/x">x</Button>;',
    "const A = () => <IconButton label='x' />;",
    "const A = () => <svg:button />;",
    "const A = () => <Ui.Menu />;",
  ],
  invalid: [
    {
      // The duplicate notice: "Bunu kullan" in a form saved the form.
      code: "const A = () => <Button onClick={use}>Bunu kullan</Button>;",
      errors: missing("Button"),
    },
    {
      code: 'const A = () => <button href="/x">x</button>;',
      errors: missing("button"),
    },
    {
      code: "const A = (p) => <WriteButton {...p}>x</WriteButton>;",
      errors: missing("WriteButton"),
    },
    {
      code: "const A = () => <Ui.Button>x</Ui.Button>;",
      errors: missing("Button"),
    },
    {
      code: 'const A = () => <Button startIcon={<Icon type="x" />}>x</Button>;',
      errors: missing("Button"),
    },
  ],
});

describe("where the rule is on", () => {
  const code = "export const A = () => <Button>x</Button>;\n";
  const names = (configs: { name?: string }[]) =>
    configs.map(({ name }) => name);

  test("a library's React files and an app's renderer, not React Native", () => {
    const rootDir = fixture("next-app");
    expect(
      names(library({ rootDir, react: ["lib/react/**/*.tsx"] } as never))
    ).toContain("handijit/button-types");
    expect(names(library({ rootDir } as never))).not.toContain(
      "handijit/button-types"
    );
    expect(names(app({ rootDir } as never))).toContain("handijit/button-types");
    expect(names(reactNative({ rootDir, project: false }))).not.toContain(
      "handijit/button-types"
    );
  });

  test("the building block reports on its own", async () => {
    const found = await lintText(
      [
        {
          files: ["**/*.tsx"],
          languageOptions: {
            parser: tseslint.parser as never,
            parserOptions: { ecmaFeatures: { jsx: true } },
          },
        },
        ...buttonTypes(),
      ],
      fixture("next-app"),
      "src/a.tsx",
      code
    );
    expect(found).toEqual(["handijit/button-has-type"]);
  });
});
