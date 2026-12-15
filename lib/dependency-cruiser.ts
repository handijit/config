import type {
  IConfiguration,
  ICruiseOptions,
  IRegularForbiddenRuleType,
} from "dependency-cruiser";

import {
  NATIVE_LIBRARIES,
  nativeLibraryList,
  NOT_PURE,
  packages,
  PURE,
  UI,
} from "./shared/react-native";
import { NEXT_NOT_PURE, NEXT_PURE, NEXT_UI } from "./shared/next";

/** Where a layer's code runs; the same model as the ESLint layers. */
type Environment = "shared" | "main" | "preload" | "renderer";

/** A layer of a package, located by a regular expression over paths. */
type LibraryLayer = {
  /** Default `^lib/<name>(\.tsx?$|/)`. */
  path?: string;
  /** Where the layer's code runs. */
  environment: Environment;
};

/** Options of the `library` preset. */
type LibraryOptions = {
  /** The source directory. Default `lib`. */
  source?: string;
  /** The test directory. Default `__tests__`. */
  tests?: string;
  /** The tsconfig whose paths resolve aliases. Default `tsconfig.json`. */
  tsConfig?: string;
  /** The package's layers by name. */
  layers?: Record<string, LibraryLayer>;
  /** Paths (regular expressions) that may stand alone, such as an entry without imports. */
  entries?: string[];
};

/** Options of the `app` preset; each layer is a regular expression over paths. */
type AppOptions = {
  /** Default `^src/main/`. */
  main?: string;
  /** Default `^src/preload/`. */
  preload?: string;
  /** Default `^src/renderer/`. */
  renderer?: string;
  /** Default `^src/shared/`. */
  shared?: string;
  /** Default `^src/shared/(constants|types)/`: all preload may take from shared. */
  sharedForPreload?: string;
  /**
   * The tsconfig whose paths resolve every alias (@main, @, @shared). Default `tsconfig.json`:
   * the app's root one, which spells the paths out, since dependency-cruiser reads them
   * through tsconfig-paths, which does not understand `${configDir}`.
   */
  tsConfig?: string;
  /** Paths (regular expressions) that may stand alone. */
  entries?: string[];
};

/** Options of the `reactNative` preset. */
type ReactNativeOptions = {
  /** The source directory; the layers are its folders (REACT_NATIVE_APP.md section 3). Default `src`. */
  source?: string;
  /**
   * The capability libraries only `<source>/native` may import; `@scope/*` names a scope. Default
   * `NATIVE_LIBRARIES`. Replaces the list; to add to it, use `extraNativeLibraries`.
   */
  nativeLibraries?: readonly string[];
  /** Capability libraries added to `nativeLibraries` (the app's own: a camera, a payment SDK). */
  extraNativeLibraries?: readonly string[];
  /**
   * The tsconfig whose paths resolve the `@/*` alias. Default `tsconfig.json`; it spells the
   * paths out, since dependency-cruiser reads them through tsconfig-paths, which does not
   * understand `${configDir}`.
   */
  tsConfig?: string;
  /** Paths (regular expressions) that may stand alone. */
  entries?: string[];
};

/** Options of the `nextApp` preset. */
type NextAppOptions = {
  /** The source directory; the layers are its folders (NEXT_FRONTEND.md section 2). Default `src`. */
  source?: string;
  /**
   * The tsconfig whose paths resolve the `@/*` alias. Default `tsconfig.json`, which spells the
   * paths out (dependency-cruiser does not understand `${configDir}`).
   */
  tsConfig?: string;
  /**
   * Paths (regular expressions) that may stand alone, besides the route tree (`<source>/app/`) and
   * the root files Next loads by name (`proxy`, `middleware`, `instrumentation`).
   */
  entries?: string[];
};

const ELECTRON = "(^|/)node_modules/electron/|^electron(/|$)";
const REACT = "(^|/)node_modules/react(-dom)?/|^react(-dom)?(/|$)";
/**
 * The `/preload` entries of the house packages a program's preload has to use (today the bridge
 * and channel helpers of `@handijitcom/electron`). By the house rule (NPM_PACKAGE.md section 23)
 * such an entry imports only `electron`, so it is bundled into the one file the sandboxed preload
 * is. Any `@handijitcom/*` package qualifies, so a package that gains a preload entry later needs
 * no release of this one.
 */
const HOUSE_PRELOAD_ENTRIES =
  "(^|/)node_modules/@handijitcom/[^/]+/build/preload\\.|^@handijitcom/[^/]+/preload$";
const NPM: NonNullable<IRegularForbiddenRuleType["to"]["dependencyTypes"]> = [
  "npm",
  "npm-dev",
  "npm-peer",
  "npm-optional",
  "npm-bundled",
  "npm-no-pkg",
];

const forbid = (
  name: string,
  comment: string,
  from: IRegularForbiddenRuleType["from"],
  to: IRegularForbiddenRuleType["to"]
): IRegularForbiddenRuleType => ({
  name,
  comment,
  severity: "error",
  from,
  to,
});

/** Rules every codebase obeys, whatever its shape. */
const common = (entries: string[]): IRegularForbiddenRuleType[] => [
  forbid(
    "no-circular",
    "A cycle makes load order matter and the modules impossible to understand alone. " +
      "A cycle through type-only imports leaves no trace at run time and is allowed.",
    {},
    { circular: true, viaOnly: { dependencyTypesNot: ["type-only"] } }
  ),
  forbid(
    "no-orphans",
    "A module nothing imports and that imports nothing is dead, or an entry to list.",
    {
      orphan: true,
      pathNot: [
        "(^|/)\\.[^/]+\\.(js|cjs|mjs|ts|json)$",
        "\\.d\\.(c|m)?ts$",
        "(^|/)tsconfig[^/]*\\.json$",
        "(^|/)[^/]+\\.config\\.(js|cjs|mjs|ts|cts|mts)$",
        ...entries,
      ],
    },
    {}
  ),
  forbid(
    "not-to-unresolvable",
    "An import that does not resolve fails at run time.",
    {},
    { couldNotResolve: true }
  ),
  forbid(
    "no-non-package-json",
    "A package the manifest does not list works only by accident of hoisting.",
    {},
    { dependencyTypes: ["npm-no-pkg", "npm-unknown"] }
  ),
];

const EXTENSIONS = [".ts", ".tsx", ".mts", ".cts", ".mjs", ".js", ".json"];

/** How Node and the bundlers of the web and Electron resolve. */
const NODE = {
  exclude: "\\.(css|scss|svg|png|json)$",
  conditionNames: ["import", "require", "node", "default", "types"],
  extensions: EXTENSIONS,
};

/**
 * How Metro resolves: the `react-native` condition first, platform files (`.ios.tsx`,
 * `.android.tsx`, `.native.tsx`) before the plain one, and the assets `require` takes.
 */
const METRO = {
  exclude: "\\.(css|scss|svg|png|jpe?g|gif|webp|ttf|otf|mp3|mp4|lottie|json)$",
  conditionNames: ["react-native", "import", "require", "default", "types"],
  extensions: [
    ...[".ios", ".android", ".native"].flatMap((platform) => [
      `${platform}.ts`,
      `${platform}.tsx`,
    ]),
    ...EXTENSIONS,
  ],
};

/** How Next resolves, with the stylesheets, images and fonts a page imports left out. */
const NEXT = {
  ...NODE,
  exclude:
    "\\.(css|scss|sass|svg|png|jpe?g|gif|webp|avif|ico|woff2?|ttf|otf|json)$|\\.d\\.ts$",
};

/** The resolution settings: TypeScript paths, `exports` maps, type-only imports marked. */
const options = (
  tsConfig: string,
  { exclude, conditionNames, extensions } = NODE
): ICruiseOptions => ({
  doNotFollow: { path: "node_modules" },
  exclude: { path: exclude },
  moduleSystems: ["es6", "cjs"],
  tsPreCompilationDeps: "specify",
  tsConfig: { fileName: tsConfig },
  enhancedResolveOptions: {
    exportsFields: ["exports"],
    conditionNames,
    extensions,
    mainFields: ["module", "main", "types", "typings"],
  },
  skipAnalysisNotInRules: true,
});

/** What each environment may not reach, as rules from a path. */
const environmentRules = (
  name: string,
  path: string,
  environment: Environment
): IRegularForbiddenRuleType[] => {
  const rules: IRegularForbiddenRuleType[] = [];
  if (environment !== "main") {
    rules.push(
      forbid(
        `${name}-not-to-node`,
        `${name} must run without Node.`,
        { path },
        { dependencyTypes: ["core"] }
      )
    );
  }
  if (environment === "shared" || environment === "renderer") {
    rules.push(
      forbid(
        `${name}-not-to-electron`,
        `${name} must run without Electron.`,
        { path },
        { path: ELECTRON, dependencyTypesNot: ["type-only"] }
      )
    );
  }
  if (environment !== "renderer") {
    rules.push(
      forbid(
        `${name}-not-to-react`,
        `${name} renders nothing.`,
        { path },
        { path: REACT, dependencyTypesNot: ["type-only"] }
      )
    );
  }
  return rules;
};

/**
 * The preset for an `@handijitcom/*` npm package: no cycles, no orphans, nothing unresolvable,
 * the source never importing the tests or a dev-only dependency, and the layer rules.
 * Run it over the source: `depcruise lib`.
 */
const library = ({
  source = "lib",
  tests = "__tests__",
  tsConfig = "tsconfig.json",
  layers = {},
  entries = [],
}: LibraryOptions = {}): IConfiguration => {
  const located = Object.entries(layers).map(([name, layer]) => ({
    name,
    environment: layer.environment,
    path: layer.path ?? `^${source}/${name}(\\.tsx?$|/)`,
  }));
  const sealed = located.filter(({ environment }) => environment !== "shared");
  return {
    forbidden: [
      ...common(entries),
      forbid(
        "not-to-test",
        "The published code cannot reach the tests: they are not in the tarball.",
        { path: `^${source}/` },
        { path: `^${tests}/` }
      ),
      forbid(
        "not-to-dev-dep",
        "A consumer does not install dev dependencies; a type-only import or a peer is fine.",
        { path: `^${source}/` },
        {
          dependencyTypes: ["npm-dev"],
          dependencyTypesNot: ["type-only", "npm-peer"],
        }
      ),
      ...located.flatMap(({ name, path, environment }) => [
        ...environmentRules(name, path, environment),
        ...sealed
          .filter((other) => other.name !== name)
          .map((other) =>
            forbid(
              `${name}-not-to-${other.name}`,
              "Each layer is its own entry; share code through a shared layer instead. " +
                "An import by the package's published name, which tsconfig paths point back " +
                "at the source, is how one entry builds on another and stays external.",
              { path },
              {
                path: other.path,
                dependencyTypesNot: ["aliased-tsconfig-paths"],
              }
            )
          ),
      ]),
    ],
    options: options(tsConfig),
  };
};

/**
 * The preset for an Electron desktop program, the layer rules of ELECTRON_APP.md section 4:
 * the renderer reaches only itself and shared; preload only `electron` and shared constants
 * and types; main never the renderer; shared stays pure. Run it over `src`.
 */
const app = ({
  main = "^src/main/",
  preload = "^src/preload/",
  renderer = "^src/renderer/",
  shared = "^src/shared/",
  sharedForPreload = "^src/shared/(constants|types)/",
  tsConfig = "tsconfig.json",
  entries = [],
}: AppOptions = {}): IConfiguration => ({
  forbidden: [
    ...common(entries),
    ...environmentRules("renderer", renderer, "renderer"),
    forbid(
      "renderer-not-to-main-or-preload",
      "The renderer is a web page: it reaches main only through window.desktop.",
      { path: renderer },
      { path: [main, preload] }
    ),
    ...environmentRules("preload", preload, "preload"),
    forbid(
      "preload-not-to-main-or-renderer",
      "preload is the bridge, bundled on its own.",
      { path: preload },
      { path: [main, renderer] }
    ),
    forbid(
      "preload-only-shared-constants-and-types",
      "Schemas and business logic stay in main; preload stays small.",
      { path: preload },
      { path: shared, pathNot: sharedForPreload }
    ),
    forbid(
      "preload-only-electron",
      "A sandboxed preload can require only electron and the house packages' preload entries.",
      { path: preload },
      {
        dependencyTypes: NPM,
        dependencyTypesNot: ["type-only"],
        pathNot: [ELECTRON, HOUSE_PRELOAD_ENTRIES],
      }
    ),
    forbid(
      "main-not-to-renderer-or-preload",
      "main never runs the page's or the bridge's code.",
      { path: main },
      { path: [renderer, preload] }
    ),
    ...environmentRules("main", main, "main"),
    ...environmentRules("shared", shared, "shared"),
    forbid(
      "shared-not-to-processes",
      "shared runs everywhere, so it depends on no process's code.",
      { path: shared },
      { path: [main, preload, renderer] }
    ),
  ],
  options: options(tsConfig),
});

// No quantifier inside a repeated group: dependency-cruiser refuses an unsafe regular expression.
const REACT_AND_NATIVE =
  "(^|/)node_modules/(react|react-native|react-native-[^/]+|@react-native/[^/]+|@react-native-[^/]+/[^/]+)/|" +
  "^(react|react-native|react-native-[^/]+)(/|$)|^(@react-native/|@react-native-[^/]+/)";

/**
 * The preset for a bare React Native app, the layer rules of REACT_NATIVE_APP.md section 3:
 * helpers, constants, types, enums and schemas stay pure (React and React Native as types only,
 * no other layer); services reach no UI; components and screens reach no service; capability
 * libraries only from `src/native`; no Node; no deep `react-native/*` import. Resolution follows
 * Metro: the `react-native` condition and platform files. Run it over `src`.
 */
const reactNative = ({
  source = "src",
  nativeLibraries: baseLibraries = NATIVE_LIBRARIES,
  extraNativeLibraries = [],
  tsConfig = "tsconfig.json",
  entries = [],
}: ReactNativeOptions = {}): IConfiguration => {
  const nativeLibraries = nativeLibraryList(
    baseLibraries,
    extraNativeLibraries
  );
  const folders = (names: string[]): string =>
    `^${source}/(${names.join("|")})/`;
  const libraries = packages(nativeLibraries);
  return {
    forbidden: [
      ...common(entries),
      forbid(
        "pure-not-to-react",
        "helpers, constants, types, enums and schemas stay pure: React and React Native as types only.",
        { path: folders(PURE) },
        { path: REACT_AND_NATIVE, dependencyTypesNot: ["type-only"] }
      ),
      forbid(
        "pure-not-to-app-layers",
        "helpers, constants, types, enums and schemas reach no other layer of the app.",
        { path: folders(PURE) },
        { path: folders(NOT_PURE) }
      ),
      forbid(
        "services-not-to-ui",
        "Services render nothing; the UI calls them through query hooks.",
        { path: folders(["services"]) },
        { path: folders(UI) }
      ),
      forbid(
        "ui-not-to-services",
        "Components and screens take data from query hooks and props, never from a service.",
        { path: folders(["components", "screens"]) },
        { path: folders(["services"]) }
      ),
      ...(nativeLibraries.length === 0
        ? []
        : [
            forbid(
              "native-libraries-only-in-native",
              "Capability libraries are used only through their wrapper in src/native.",
              { path: `^${source}/`, pathNot: folders(["native"]) },
              {
                path: `(^|/)node_modules/${libraries}/|^${libraries}(/|$)`,
                dependencyTypesNot: ["type-only"],
              }
            ),
          ]),
      forbid(
        "not-to-node",
        "React Native has no Node.",
        { path: `^${source}/` },
        { dependencyTypes: ["core"] }
      ),
      forbid(
        "not-to-deep-react-native",
        "Only react-native's root is public; a deep import into Libraries or src is a type error since 0.87.",
        { path: `^${source}/` },
        {
          path: "(^|/)node_modules/react-native/(Libraries|src)/|^react-native/(Libraries|src)/",
        }
      ),
    ],
    options: options(tsConfig, METRO),
  };
};

const NEXT_FRAMEWORK =
  "(^|/)node_modules/(next|react|react-dom)/|^(next|react|react-dom)(/|$)";

/**
 * The preset for a Next.js app, the layer rules of NEXT_FRONTEND.md section 2: helpers,
 * constants, types, enums and schemas stay pure (no app layer, Next and React as types only);
 * services reach no UI; components reach no service; actions stay thin, without UI; hooks and
 * providers, which run in the browser, reach no service. Type-only imports never count. Run it
 * over the source: `depcruise src`.
 */
const nextApp = ({
  source = "src",
  tsConfig = "tsconfig.json",
  entries = [],
}: NextAppOptions = {}): IConfiguration => {
  const folders = (names: string[]): string =>
    `^${source}/(${names.join("|")})/`;
  const value = { dependencyTypesNot: ["type-only" as const] };
  return {
    forbidden: [
      ...common([
        `^${source}/app/`,
        `^${source}/(proxy|middleware|instrumentation(-client)?)\\.ts$`,
        ...entries,
      ]),
      forbid(
        "pure-not-to-app-layers",
        "helpers, constants, types, enums and schemas reach no service, action, UI, hook or store.",
        { path: folders(NEXT_PURE) },
        { path: folders(NEXT_NOT_PURE), ...value }
      ),
      forbid(
        "pure-not-to-framework",
        "helpers, constants, types, enums and schemas stay pure: Next and React as types only.",
        { path: folders(NEXT_PURE) },
        { path: NEXT_FRAMEWORK, ...value }
      ),
      forbid(
        "services-not-to-ui",
        "Services know nothing about the UI.",
        { path: folders(["services"]) },
        { path: folders(NEXT_UI), ...value }
      ),
      forbid(
        "components-not-to-services",
        "Components take data from pages, containers or props, never from a service.",
        { path: folders(["components"]) },
        { path: folders(["services"]), ...value }
      ),
      forbid(
        "actions-not-to-ui",
        "Actions stay thin (validate, call a service, revalidate) and import no UI.",
        { path: folders(["actions"]) },
        {
          path: folders([
            "app",
            "components",
            "containers",
            "layouts",
            "providers",
          ]),
          ...value,
        }
      ),
      forbid(
        "client-not-to-services",
        "Hooks and providers run in the browser; services run on the server only.",
        { path: folders(["hooks", "providers"]) },
        { path: folders(["services"]), ...value }
      ),
    ],
    options: options(tsConfig, NEXT),
  };
};

export type {
  AppOptions,
  Environment,
  LibraryLayer,
  LibraryOptions,
  NextAppOptions,
  ReactNativeOptions,
};
export { app, library, NATIVE_LIBRARIES, nextApp, reactNative };
