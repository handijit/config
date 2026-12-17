import { RuleTester } from "eslint";
import type { Linter } from "eslint";
import tseslint from "typescript-eslint";
import { describe, expect, it, test } from "vitest";

import { reactNative } from "../lib/eslint";
import { nextApp } from "../lib/eslint-next";
import { liveRegions, noAlertInLiveRegion } from "../lib/eslint/live-regions";
import { fixture, lintText } from "./helpers/lint.helper";

RuleTester.describe = describe;
RuleTester.it = it;

const tester = new RuleTester({
  languageOptions: {
    parser: tseslint.parser,
    parserOptions: { ecmaFeatures: { jsx: true } },
  },
});

const UI = 'import { Alert } from "@handijitcom/ui";\n';
const NATIVE = 'import { Alert } from "@handijitcom/ui-native";\n';
const double = (attribute: string, value: string, module: string) => ({
  messageId: "double",
  data: { attribute, value, module },
});

tester.run("no-alert-in-live-region", noAlertInLiveRegion, {
  valid: [
    // The Alert alone carries its own role.
    `${UI}const A = () => <Alert tone="danger">Kayıt başarısız.</Alert>;`,
    // A polite wrapper, or a role that is no live region.
    `${UI}const A = () => <div role="status"><Alert tone="danger">x</Alert></div>;`,
    `${UI}const A = () => <div aria-live="polite"><Alert>x</Alert></div>;`,
    // Not a direct child.
    `${UI}const A = () => <div role="alert"><section><Alert>x</Alert></section></div>;`,
    // Another Alert: a local one, or one from another package.
    `const Alert = () => null;\nconst A = () => <div role="alert"><Alert /></div>;`,
    'import { Alert } from "@acme/ui";\nconst A = () => <div role="alert"><Alert /></div>;',
    // A type-only import renders nothing.
    'import type { Alert } from "@handijitcom/ui";\nconst A = (B: typeof Alert) => <div role="alert"><B /></div>;',
    // A default import and an inline type-only one.
    'import Ui, { type Alert } from "@handijitcom/ui";\nconst A = (B: typeof Alert) => <div role="alert"><B /><Ui /></div>;',
    // Another member of a namespace import.
    'import * as Ui from "@handijitcom/ui";\nconst A = () => <div role="alert"><Ui.Text>x</Ui.Text></div>;',
    // A spread, a bare attribute or a namespaced child is not judged.
    `${UI}const A = (p: object) => <div {...p} role><Alert>x</Alert></div>;`,
    `${UI}const A = () => <div role="alert"><svg:g /></div>;`,
    // A dynamic role is not judged.
    `${UI}const A = (r: string) => <div role={r}><Alert>x</Alert></div>;`,
    // A consumer's own module list.
    {
      code: `${UI}const A = () => <div role="alert"><Alert>x</Alert></div>;`,
      options: [{ modules: ["@acme/ui"] }],
    },
  ],
  invalid: [
    {
      // The Hayrat Dolap case: an error message wrapped twice.
      code: `${UI}const A = ({ error }: { error?: string }) => (\n  <div role="alert">\n    {error && <Alert tone="danger">{error}</Alert>}\n  </div>\n);`,
      errors: [double("role", "alert", "@handijitcom/ui")],
    },
    {
      code: `${UI}const A = () => <p aria-live="assertive"><Alert tone="warning">x</Alert></p>;`,
      errors: [double("aria-live", "assertive", "@handijitcom/ui")],
    },
    {
      code: `${UI}const A = () => <div role={"alert"}><Alert>x</Alert></div>;`,
      errors: [double("role", "alert", "@handijitcom/ui")],
    },
    {
      code: 'import { Alert as Notice } from "@handijitcom/ui";\nconst A = (ok: boolean) => <div role="alert">{ok ? null : <Notice>x</Notice>}</div>;',
      errors: [double("role", "alert", "@handijitcom/ui")],
    },
    {
      code: 'import * as Ui from "@handijitcom/ui";\nconst A = () => <div role="alert"><><Ui.Alert>x</Ui.Alert></></div>;',
      errors: [double("role", "alert", "@handijitcom/ui")],
    },
    {
      // A string import name.
      code: 'import { "Alert" as Notice } from "@handijitcom/ui";\nconst A = () => <div role="alert"><Notice>x</Notice></div>;',
      errors: [double("role", "alert", "@handijitcom/ui")],
    },
    {
      code: `${NATIVE}const A = () => <View accessibilityLiveRegion="assertive"><Alert>x</Alert></View>;`,
      errors: [
        double(
          "accessibilityLiveRegion",
          "assertive",
          "@handijitcom/ui-native"
        ),
      ],
    },
    {
      code: `${NATIVE}const A = () => <View accessibilityRole="alert"><Alert>x</Alert></View>;`,
      errors: [double("accessibilityRole", "alert", "@handijitcom/ui-native")],
    },
    {
      code: 'import { Alert } from "@acme/ui";\nconst A = () => <div role="alert"><Alert>x</Alert></div>;',
      options: [{ modules: ["@acme/ui"] }],
      errors: [double("role", "alert", "@acme/ui")],
    },
  ],
});

const WRAPPED = [
  'import { Alert } from "@handijitcom/ui";',
  "",
  "export const Errors = ({ error }: { error: string }) => (",
  '  <div role="alert">',
  '    <Alert tone="danger">{error}</Alert>',
  "  </div>",
  ");",
  "",
].join("\n");

describe("liveRegions block", () => {
  test("should apply the rule to .tsx by default", () => {
    expect(liveRegions()).toEqual([
      expect.objectContaining({
        name: "handijit/live-regions",
        files: ["**/*.tsx"],
        rules: { "handijit/no-alert-in-live-region": "error" },
      }),
    ]);
  });

  test("should report in a Next app even when the app sets its own no-restricted-syntax", async () => {
    const CWD = fixture("next-app");
    const configs: Linter.Config[] = [
      ...nextApp({ rootDir: CWD }),
      {
        files: ["src/**/*.tsx"],
        rules: {
          "no-restricted-syntax": [
            "error",
            {
              selector: "JSXOpeningElement[name.name='marquee']",
              message: "No.",
            },
          ],
        },
      },
    ];
    expect(
      await lintText(configs, CWD, "src/components/Errors/index.tsx", WRAPPED)
    ).toContain("handijit/no-alert-in-live-region");
  });

  test("should report in a React Native app", async () => {
    const CWD = fixture("cruise-react-native");
    const code = [
      'import { View } from "react-native";',
      "",
      'import { Alert } from "@handijitcom/ui-native";',
      "",
      "export const Errors = ({ error }: { error: string }) => (",
      '  <View accessibilityRole="alert">',
      '    <Alert tone="danger">{error}</Alert>',
      "  </View>",
      ");",
      "",
    ].join("\n");
    expect(
      await lintText(
        reactNative({ rootDir: CWD, project: false }),
        CWD,
        "src/components/Errors/index.tsx",
        code
      )
    ).toContain("handijit/no-alert-in-live-region");
  });
});
