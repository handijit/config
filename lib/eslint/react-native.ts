import type { Linter } from "eslint";
import importX from "eslint-plugin-import-x";

import {
  INTERACTIVE,
  NATIVE_LIBRARIES,
  nativeLibraryList,
  NOT_PURE,
  packages,
  PURE,
  UI,
} from "../shared/react-native";
import {
  ignores,
  prettier,
  react,
  scripts,
  tests,
  typeChecked,
  typescript,
} from "./blocks";
import {
  globalsWith,
  patterns,
  restrictGlobals,
  restrictImports,
} from "./patterns";
import type { ImportPattern } from "./patterns";

/** Options of the `reactNative` preset. Every glob is relative to the directory of `eslint.config.*`. */
type ReactNativeOptions = {
  /** The directory `eslint.config.*` lives in: pass `import.meta.dirname`. */
  rootDir: string;
  /**
   * The tsconfig(s), relative to `rootDir`, whose program covers the app and its tests, for the
   * type-aware rules. `false` turns those rules off. Default `./tsconfig.json`.
   */
  project?: string | string[] | false;
  /** The source directory; the layers are its folders (REACT_NATIVE_APP.md section 3). Default `src`. */
  source?: string;
  /** The unit tests. Default `tests/**`. */
  tests?: string[];
  /** The files linted with type information. Default: the source and the tests. */
  typed?: string[];
  /** The generic UI layer, the only place raw interactive components are imported. Default `<source>/components/ui/**`. */
  ui?: string[];
  /** The raw interactive components of `react-native`. Default Pressable, TouchableOpacity, TextInput, Switch, Modal. */
  interactive?: string[];
  /** The wrappers around capability libraries and own native modules. Default `<source>/native/**`. */
  native?: string[];
  /**
   * The capability libraries only `native` may import; `@scope/*` names a scope. Default
   * `NATIVE_LIBRARIES`, the house stack's. Replaces the list; to add to it, use `extraNativeLibraries`.
   */
  nativeLibraries?: readonly string[];
  /** Capability libraries added to `nativeLibraries` (the app's own: a camera, a payment SDK). */
  extraNativeLibraries?: readonly string[];
  /** Keep relative imports legal. The house rule bans them, except a component's own `./styles`. */
  relativeImports?: boolean;
  /** Glob patterns to ignore besides the generated output and the native projects. */
  ignores?: string[];
};

/** The native projects: Gradle and Xcode output, CocoaPods and Bundler, nothing to lint. */
const NATIVE_PROJECTS = ["android/**", "ios/**", "vendor/**"];

const RELATIVE: ImportPattern = {
  group: ["./*", "../*", "!./styles"],
  message:
    "Import through the @/* alias; only a component's own ./styles is relative.",
};

const DEEP: ImportPattern = {
  regex: "^react-native/",
  message:
    "Only react-native's root is public; a deep import is a type error since 0.87 and breaks on upgrade.",
};

const NATIVE_MODULES: ImportPattern = {
  regex: "^react-native$",
  importNames: ["NativeModules", "TurboModuleRegistry"],
  message:
    "Own native modules are reached only through their wrapper in src/native.",
};

const alias = (folders: string[], message: string): ImportPattern => ({
  regex: `^@/(${folders.join("|")})(/|$)`,
  message,
});

// A type from React Native (a style or an image source type) costs nothing at run time.
const REACT_AND_NATIVE: ImportPattern = {
  regex:
    "^(react|react-native|react-native-[^/]+|@react-native(-[^/]+)?/[^/]+)(/.*)?$",
  allowTypeImports: true,
  message:
    "helpers, constants, types, enums and schemas stay pure: no React, no React Native.",
};

const PURE_LAYERS = alias(
  NOT_PURE,
  "helpers, constants, types, enums and schemas stay pure: they reach no other layer of the app."
);
const NO_UI = alias(
  UI,
  "Services render nothing; the UI calls them through query hooks."
);
const NO_SERVICES = alias(
  ["services"],
  "Components and screens take data from query hooks and props, never from a service."
);

/** The order of REACT_NATIVE_APP.md section 6. */
const order = (libraries: string[]): Linter.RuleEntry => [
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
      ...libraries.map((pattern) => ({
        pattern,
        group: "external" as const,
        position: "after" as const,
      })),
      {
        pattern: "@/{components,screens}/**",
        group: "internal",
        position: "before",
      },
      { pattern: "@/hooks/**", group: "internal", position: "before" },
      {
        pattern: "@/{services,queries}/**",
        group: "internal",
        position: "before",
      },
      { pattern: "@/store/**", group: "internal", position: "before" },
      {
        pattern: "@/{types,enums,schemas}/**",
        group: "internal",
        position: "before",
      },
    ],
    pathGroupsExcludedImportTypes: ["builtin"],
    "newlines-between": "always",
  },
];

/** `react-native` and the libraries named after it, ordered right after the other packages. */
const RN_LIBRARIES = ["react-native{,-*}{,/**}", "@react-native{,-*}/**"];

/**
 * The preset for a bare React Native app (REACT_NATIVE_APP.md sections 3, 6 and 17): the
 * TypeScript base (no `console`), type-aware promise rules, the Rules of Hooks, the layer rules
 * (pure helpers, constants, types, enums and schemas; services without UI; components and screens
 * without services), no deep `react-native/*` import, raw interactive components only in the UI
 * layer, capability libraries and native modules only in `src/native`, no Node and no DOM, the
 * `@/*` alias instead of relative imports, the import order, focused-test detection, and
 * Prettier last.
 */
const reactNative = ({
  rootDir,
  project = "./tsconfig.json",
  source = "src",
  tests: testFiles = ["tests/**/*.{ts,tsx}"],
  typed = [`${source}/**/*.{ts,tsx}`, ...testFiles],
  ui = [`${source}/components/ui/**/*.{ts,tsx}`],
  interactive = INTERACTIVE,
  native = [`${source}/native/**/*.{ts,tsx}`],
  nativeLibraries: baseLibraries = NATIVE_LIBRARIES,
  extraNativeLibraries = [],
  relativeImports = false,
  ignores: extraIgnores = [],
}: ReactNativeOptions): Linter.Config[] => {
  const nativeLibraries = nativeLibraryList(
    baseLibraries,
    extraNativeLibraries
  );
  const relative = relativeImports ? [] : [RELATIVE];
  const files = (folders: string[]): string[] =>
    folders.map((folder) => `${source}/${folder}/**/*.{ts,tsx}`);
  const raw: ImportPattern[] =
    interactive.length === 0
      ? []
      : [
          {
            regex: "^react-native$",
            importNames: interactive,
            message:
              "Draw through the UI layer; only it imports raw interactive components.",
          },
        ];
  const libraries: ImportPattern[] =
    nativeLibraries.length === 0
      ? []
      : [
          {
            regex: `^${packages(nativeLibraries)}(/|$)`,
            message:
              "Capability libraries are used only through their wrapper in src/native.",
          },
        ];
  // Flat config replaces a rule's options, so each group of files gets the whole list it obeys;
  // a later object wins for the files it shares with an earlier one.
  const everywhere = [patterns.node, DEEP, ...relative];
  const restrict = (
    name: string,
    groupFiles: string[],
    list: ImportPattern[]
  ): Linter.Config => ({
    name: `handijit/react-native/${name}`,
    files: groupFiles,
    rules: restrictImports(list),
  });
  const app = [...everywhere, NATIVE_MODULES, ...libraries, ...raw];
  return [
    ...ignores([...NATIVE_PROJECTS, ...extraIgnores]),
    ...typescript({ rootDir }),
    ...(project === false
      ? []
      : typeChecked({ files: typed, project, rootDir })),
    ...react({ files: [`${source}/**/*.{ts,tsx}`] }),
    ...tests({ files: testFiles }),
    restrict("source", [`${source}/**/*.{ts,tsx}`], app),
    restrict("pure", files(PURE), [...app, REACT_AND_NATIVE, PURE_LAYERS]),
    restrict("services", files(["services"]), [...app, NO_UI]),
    restrict("screens", files(["screens"]), [...app, NO_SERVICES]),
    restrict("components", files(["components"]), [...app, NO_SERVICES]),
    restrict("ui", ui, [
      ...everywhere,
      NATIVE_MODULES,
      ...libraries,
      NO_SERVICES,
    ]),
    restrict("native", native, [...everywhere, ...raw]),
    restrict("tests", testFiles, [DEEP, ...relative]),
    {
      name: "handijit/react-native/globals",
      files: [`${source}/**/*.{ts,tsx}`],
      rules: restrictGlobals([
        ...globalsWith(["window", "document"], "React Native has no DOM."),
        ...globalsWith(["Buffer"], "React Native has no Node."),
      ]),
    },
    {
      name: "handijit/react-native/order",
      files: [`${source}/**/*.{ts,tsx}`],
      plugins: { "import-x": importX },
      settings: { "import-x/internal-regex": "^@/" },
      rules: { "import-x/order": order(RN_LIBRARIES) },
    },
    ...scripts(),
    ...prettier(),
  ];
};

export type { ReactNativeOptions };
export default reactNative;
