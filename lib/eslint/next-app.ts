import type { Linter } from "eslint";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";
import importX from "eslint-plugin-import-x";

import { NEXT_NOT_PURE, NEXT_PURE } from "../shared/next";
import { ignores, prettier, tests } from "./blocks";
import { TYPESCRIPT_FILES } from "./globs";
import { liveRegions } from "./live-regions";
import { restrictImports } from "./patterns";
import type { ImportPattern } from "./patterns";

/** The internal groups of the import order (NEXT_FRONTEND.md section 5), in their order. */
type NextOrderGroup = "components" | "hooks" | "services" | "store" | "types";

/** Options of the `nextApp` preset. Every glob is relative to the directory of `eslint.config.*`. */
type NextAppOptions = {
  /** The directory `eslint.config.*` lives in: pass `import.meta.dirname`. */
  rootDir: string;
  /** The source directory; the layers are its folders (NEXT_FRONTEND.md section 2). Default `src`. */
  source?: string;
  /** The unit and end-to-end tests. Default `tests/**` and `e2e/**`. */
  tests?: string[];
  /**
   * The tsconfig(s), relative to `rootDir`, for the type-aware promise rules. Default `false`
   * (off): eslint-config-next lints without type information.
   */
  project?: string | string[] | false;
  /** The files linted with type information when `project` is set. Default: the source and the tests. */
  typed?: string[];
  /** The specifiers the import order counts as the app's own code. Default `^@/`. */
  internal?: string;
  /** Patterns added to an import-order group, such as a workspace package's screens. */
  orderGroups?: Partial<Record<NextOrderGroup, string[]>>;
  /** The `console` methods the source may call. Default `warn`, `error` and `info`. */
  allowConsole?: string[];
  /** Keep relative imports legal. The house rule bans them, except `./index.module.scss`. */
  relativeImports?: boolean;
  /** Reject raw controls and text elements for their `@handijitcom/ui` component. Default `true`. */
  uiFirst?: boolean;
  /** Glob patterns to ignore besides the generated output. */
  ignores?: string[];
};

/** What a Next app generates or reports, besides the shared generated output. */
const NEXT_GENERATED = [
  ".next/**",
  "next-env.d.ts",
  "playwright-report/**",
  "test-results/**",
];

const RELATIVE: ImportPattern = {
  group: ["./*", "../*", "!./index.module.scss"],
  message:
    "Import through the @/* alias; only a component's own ./index.module.scss is relative.",
};

const PURE_LAYERS: ImportPattern = {
  regex: `^@/(${NEXT_NOT_PURE.join("|")})(/|$)`,
  allowTypeImports: true,
  message:
    "helpers, constants, types, enums and schemas stay pure: no services, actions, UI, hooks or store.",
};

const PURE_FRAMEWORK: ImportPattern = {
  regex: "^(next|react|react-dom)(/.*)?$",
  allowTypeImports: true,
  message:
    "helpers, constants, types, enums and schemas stay pure: Next and React as types only.",
};

const UI_FIRST =
  'Use the @handijitcom/ui component instead of a raw element (TASARIM §13, "ui önce").';

/** TASARIM section 13: every visible control and every text element comes from `@handijitcom/ui`. */
const RAW_ELEMENTS: Linter.RuleEntry = [
  "error",
  {
    selector:
      "JSXOpeningElement[name.name=/^(button|select|textarea|table|dialog)$/]",
    message: UI_FIRST,
  },
  {
    // A hidden input is data, not a control.
    selector:
      "JSXOpeningElement[name.name='input']:not(:has(JSXAttribute[name.name='type'][value.value='hidden']))",
    message: UI_FIRST,
  },
  {
    selector: "JSXOpeningElement[name.name=/^(h[1-6]|p)$/]",
    message:
      "Use @handijitcom/ui Heading (h1-h6) or Text (p) instead of a raw text element (one type scale).",
  },
];

const BASE_GROUPS: Record<NextOrderGroup, string> = {
  components: "@/{components,containers,layouts,providers}/**",
  hooks: "@/hooks/**",
  services: "@/{services,actions}/**",
  store: "@/store/**",
  types: "@/{types,enums,schemas}/**",
};

/**
 * The order of NEXT_FRONTEND.md section 5: external, Next.js, components, hooks, services and
 * actions, store, types, the rest of the app's code (helpers, constants), the stylesheet last.
 * One pattern per group (extra ones joined in braces), so each group is one block of imports.
 */
const webOrder = (
  extra: Partial<Record<NextOrderGroup, string[]>>
): Linter.RuleEntry => [
  "error",
  {
    groups: [
      "builtin",
      "external",
      "internal",
      ["parent", "sibling", "index"],
      "object",
      "unknown",
    ],
    pathGroups: [
      { pattern: "**/*.{css,scss}", group: "index", position: "after" },
      { pattern: "next{,/**}", group: "external", position: "after" },
      ...Object.entries(BASE_GROUPS).map(([group, base]) => {
        const more = extra[group as NextOrderGroup] ?? [];
        return {
          pattern: more.length === 0 ? base : `{${[base, ...more].join(",")}}`,
          group: "internal",
          position: "before",
        };
      }),
    ],
    pathGroupsExcludedImportTypes: ["builtin"],
    "newlines-between": "always",
  },
];

/**
 * The preset for a Next.js app (NEXT_FRONTEND.md sections 2, 5 and 11): eslint-config-next's
 * core-web-vitals and typescript configs, then the house rules: type-only imports, `x == null`,
 * the section 5 import order and no duplicate imports (eslint-plugin-import-x, which runs on
 * ESLint 9 and 10), aliases instead of relative imports, the pure layer, no `console.log`,
 * `@handijitcom/ui` before raw elements, no `Alert` inside another `role="alert"`, focused-test
 * detection, and Prettier last. Every rule it adds is an error, never a warning, so
 * `eslint --max-warnings 0` reads the same either way.
 */
const nextApp = ({
  rootDir,
  source = "src",
  tests: testFiles = ["tests/**/*.{ts,tsx}", "e2e/**/*.ts"],
  project = false,
  typed = [`${source}/**/*.{ts,tsx}`, ...testFiles],
  internal = "^@/",
  orderGroups = {},
  allowConsole = ["warn", "error", "info"],
  relativeImports = false,
  uiFirst = true,
  ignores: extraIgnores = [],
}: NextAppOptions): Linter.Config[] => {
  const relative = relativeImports ? [] : [RELATIVE];
  const pure = NEXT_PURE.map((folder) => `${source}/${folder}/**`);
  const typeChecked: Linter.Config[] =
    project === false
      ? []
      : [
          {
            // The parser and the plugin come from eslint-config-next's typescript config;
            // registering them again would clash with its instance of typescript-eslint.
            name: "handijit/next/type-checked",
            files: typed,
            languageOptions: {
              parserOptions: { project, tsconfigRootDir: rootDir },
            },
            rules: {
              "@typescript-eslint/no-floating-promises": "error",
              "@typescript-eslint/no-misused-promises": "error",
              "@typescript-eslint/await-thenable": "error",
            },
          },
        ];
  return [
    ...ignores([...NEXT_GENERATED, ...extraIgnores]),
    ...nextVitals,
    ...nextTypescript,
    {
      name: "handijit/next",
      files: TYPESCRIPT_FILES,
      plugins: { "import-x": importX },
      settings: { "import-x/internal-regex": internal },
      rules: {
        "@typescript-eslint/consistent-type-imports": "error",
        // NEXT_FRONTEND.md section 11: `x == null` covers null and undefined.
        eqeqeq: ["error", "always", { null: "never" }],
        // A service is a default-exported object (section 5); eslint.config.mjs exports an array.
        "import/no-anonymous-default-export": "off",
        // eslint-plugin-import's order crashes on ESLint 10 when it reports; import-x's does not.
        "import/order": "off",
        "import-x/order": webOrder(orderGroups),
        "import-x/no-duplicates": ["error", { "prefer-inline": true }],
        // The App Router has no pages directory; the rule only reports it, on every run.
        "@next/next/no-html-link-for-pages": "off",
      },
    },
    {
      name: "handijit/next/source",
      files: [`${source}/**`],
      rules: {
        "no-console": ["error", { allow: allowConsole }],
        ...restrictImports(relative),
      },
    },
    {
      name: "handijit/next/pure",
      files: pure,
      rules: restrictImports([...relative, PURE_LAYERS, PURE_FRAMEWORK]),
    },
    ...(uiFirst
      ? [
          {
            name: "handijit/next/ui-first",
            files: [`${source}/**/*.tsx`],
            rules: { "no-restricted-syntax": RAW_ELEMENTS },
          },
        ]
      : []),
    // Not a no-restricted-syntax selector: an app's own list would replace it, or it the app's.
    ...liveRegions({ files: [`${source}/**/*.tsx`] }),
    ...typeChecked,
    ...tests({ files: testFiles }),
    ...prettier(),
  ];
};

export type { NextAppOptions, NextOrderGroup };
export default nextApp;
