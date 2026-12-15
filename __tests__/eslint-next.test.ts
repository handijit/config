import { ESLint } from "eslint";
import prettierConfig from "eslint-config-prettier/flat";
import nextVitals from "eslint-config-next/core-web-vitals";
import { describe, expect, test } from "vitest";

import { nextApp } from "../lib/eslint-next";
import { fixture, lintText, named } from "./helpers/lint.helper";

const CWD = fixture("next-app");

const preset = nextApp({ rootDir: CWD });
const lint = (file: string, code: string): Promise<(string | null)[]> =>
  lintText(preset, CWD, file, code);

const IMPORTS = ["no-restricted-imports"];
const lines = (...code: string[]): string => `${code.join("\n")}\n`;

type OrderOptions = { pathGroups: { pattern: string }[] };

const orderOf = (configs = preset): OrderOptions => {
  const entry = named(configs, "handijit/next").rules?.["import-x/order"];
  if (!Array.isArray(entry)) throw new Error("no import-x/order");
  return entry[1] as OrderOptions;
};

describe("nextApp preset", () => {
  test("should build on eslint-config-next and stack the house blocks, Prettier last", () => {
    expect(preset.slice(1, 1 + nextVitals.length)).toEqual(nextVitals);
    expect(preset.map(({ name }) => name)).toEqual(
      expect.arrayContaining([
        "handijit/ignores",
        "handijit/next",
        "handijit/next/source",
        "handijit/next/pure",
        "handijit/next/ui-first",
        "handijit/tests",
      ])
    );
    expect(preset.map(({ name }) => name)).not.toContain(
      "handijit/next/type-checked"
    );
    expect(preset.at(-1)).toBe(prettierConfig);
    expect(named(preset, "handijit/ignores").ignores).toEqual(
      expect.arrayContaining([".next/**", "next-env.d.ts", "coverage/**"])
    );
    expect(named(preset, "handijit/tests").files).toEqual([
      "tests/**/*.{ts,tsx}",
      "e2e/**/*.ts",
    ]);
  });

  test("should honour every option", () => {
    const configs = nextApp({
      rootDir: CWD,
      source: "app",
      tests: ["spec/**/*.ts"],
      project: "./tsconfig.json",
      typed: ["app/**/*.ts"],
      internal: "^@(/|acme/)",
      orderGroups: { components: ["@acme/core/screens/**"] },
      allowConsole: ["error"],
      relativeImports: true,
      uiFirst: false,
      ignores: ["vendor/**"],
    });
    const names = configs.map(({ name }) => name);
    expect(names).not.toContain("handijit/next/ui-first");
    expect(named(configs, "handijit/ignores").ignores).toContain("vendor/**");
    expect(named(configs, "handijit/next/type-checked")).toMatchObject({
      files: ["app/**/*.ts"],
      languageOptions: {
        parserOptions: { project: "./tsconfig.json", tsconfigRootDir: CWD },
      },
    });
    expect(named(configs, "handijit/next").settings).toEqual({
      "import-x/internal-regex": "^@(/|acme/)",
    });
    expect(orderOf(configs).pathGroups[2]?.pattern).toBe(
      "{@/{components,containers,layouts,providers}/**,@acme/core/screens/**}"
    );
    expect(orderOf().pathGroups[2]?.pattern).toBe(
      "@/{components,containers,layouts,providers}/**"
    );
    expect(named(configs, "handijit/next/source")).toEqual({
      name: "handijit/next/source",
      files: ["app/**"],
      rules: { "no-console": ["error", { allow: ["error"] }] },
    });
    expect(named(configs, "handijit/next/pure").files).toEqual([
      "app/helpers/**",
      "app/constants/**",
      "app/types/**",
      "app/enums/**",
      "app/schemas/**",
    ]);
    expect(named(configs, "handijit/tests").files).toEqual(["spec/**/*.ts"]);
  });

  test("should pass a page written to the house rules", async () => {
    expect(
      await lint(
        "src/app/page.tsx",
        lines(
          'import type { Metadata } from "next";',
          'import Link from "next/link";',
          "",
          'import Card from "@/components/Card";',
          "",
          'import { useSave } from "@/hooks/useSave";',
          "",
          'import { api } from "@/services/api.service";',
          "",
          'import { HOME } from "@/constants/routes.constants";',
          "",
          'import "./index.module.scss";',
          "",
          'export const metadata: Metadata = { title: "Home" };',
          "",
          "const Page = () => {",
          "  useSave();",
          '  console.warn("rendered");',
          "  return (",
          "    <Link href={HOME}>",
          "      {api}",
          "      <Card />",
          '      <input type="hidden" name="id" value="1" />',
          "    </Link>",
          "  );",
          "};",
          "",
          "export default Page;"
        )
      )
    ).toEqual([]);
  });

  test("should order imports as NEXT_FRONTEND.md section 5 does, on ESLint 9 and 10 alike", async () => {
    expect(
      await lint(
        "src/app/page.tsx",
        lines(
          'import { HOME } from "@/constants/routes.constants";',
          'import Card from "@/components/Card";',
          "",
          "export default () => `${HOME}${String(Card)}`;"
        )
      )
    ).toEqual(["import-x/order", "import-x/order"]);
    expect(
      await lint(
        "src/app/page.tsx",
        lines(
          'import { a } from "@/helpers/a.helper";',
          'import { b } from "@/helpers/a.helper";',
          "",
          "export const c = a + b;"
        )
      )
    ).toEqual(["import-x/no-duplicates", "import-x/no-duplicates"]);
  });

  test("should reject relative imports but a component's own stylesheet", async () => {
    expect(
      await lint(
        "src/components/Card/index.tsx",
        lines(
          'import { a } from "../a";',
          "",
          'import "./index.module.scss";',
          "",
          "export const b = a;"
        )
      )
    ).toEqual(IMPORTS);
    expect(
      await lint(
        "src/components/Card/index.tsx",
        lines('import "./other.module.scss";')
      )
    ).toEqual(IMPORTS);
  });

  test("should keep the pure layer pure, types excepted", async () => {
    expect(
      await lint(
        "src/helpers/a.helper.ts",
        lines(
          'import type { Metadata } from "next";',
          "",
          'import type { User } from "@/services/user.service";',
          "",
          "export const a = (user: User, metadata: Metadata) => `${user}${String(metadata)}`;"
        )
      )
    ).toEqual([]);
    for (const specifier of ["@/services/user.service", "@/store", "react"]) {
      expect(
        await lint(
          "src/constants/a.constants.ts",
          lines(`import a from "${specifier}";`, "", "export const b = a;")
        )
      ).toEqual(IMPORTS);
    }
    expect(
      await lint(
        "src/types/a.type.ts",
        lines('import a from "./a";', "", "export const b = a;")
      )
    ).toEqual(IMPORTS);
  });

  test("should hold the idioms: console, x == null, type imports, a default-exported object", async () => {
    expect(
      await lint("src/helpers/log.helper.ts", lines('console.log("x");'))
    ).toEqual(["no-console"]);
    expect(
      await lint(
        "src/helpers/a.helper.ts",
        lines("export const a = (x?: string | null) => x === null;")
      )
    ).toEqual(["eqeqeq"]);
    expect(
      await lint(
        "src/helpers/a.helper.ts",
        lines(
          'import { User } from "@/types/user.type";',
          "",
          'export const a: User = "a";'
        )
      )
    ).toEqual(["@typescript-eslint/consistent-type-imports"]);
    expect(
      await lint(
        "src/services/user.service.ts",
        lines("export default { get: () => 1 };")
      )
    ).toEqual([]);
    expect(await lint("scripts/print.mjs", lines('console.log("x");'))).toEqual(
      []
    );
  });

  test("should send raw controls and text elements to @handijitcom/ui", async () => {
    for (const element of [
      "<button />",
      '<input type="text" />',
      "<h2>Title</h2>",
      "<p>Text</p>",
    ]) {
      expect(
        await lint(
          "src/components/A/index.tsx",
          lines(`export const A = () => ${element};`)
        )
      ).toEqual(["no-restricted-syntax"]);
    }
    expect(
      await lintText(
        nextApp({ rootDir: CWD, uiFirst: false, relativeImports: true }),
        CWD,
        "src/components/A/index.tsx",
        lines(
          'import { a } from "../a";',
          "",
          "export const A = () => <button>{a}</button>;"
        )
      )
    ).toEqual([]);
  });

  test("should reject a focused test", async () => {
    expect(
      await lint(
        "tests/unit/a.test.ts",
        lines('import { test } from "vitest";', "", 'test.only("a", () => {});')
      )
    ).toEqual(["no-restricted-properties"]);
  });

  test("should run the type-aware promise rules without clashing with eslint-config-next", async () => {
    const eslint = new ESLint({
      cwd: CWD,
      overrideConfigFile: true,
      overrideConfig: nextApp({ rootDir: CWD, project: "./tsconfig.json" }),
    });
    const results = await eslint.lintFiles(["src"]);
    const found = results.flatMap(({ filePath, messages }) =>
      messages.map(
        ({ ruleId }) => `${filePath.slice(CWD.length)} ${String(ruleId)}`
      )
    );
    expect(found.toSorted()).toEqual([
      "src/constants/routes.constants.ts no-restricted-imports",
      "src/helpers/format.helper.ts no-restricted-imports",
      "src/hooks/useSave.ts @typescript-eslint/no-floating-promises",
    ]);
  });
});
