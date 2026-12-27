# @handijitcom/config

[![npm version](https://img.shields.io/npm/v/@handijitcom/config.svg)](https://www.npmjs.com/package/@handijitcom/config)
[![npm downloads](https://img.shields.io/npm/dm/@handijitcom/config.svg)](https://www.npmjs.com/package/@handijitcom/config)
[![license](https://img.shields.io/npm/l/@handijitcom/config.svg)](./LICENSE)

The tooling configuration Han Dijit's `@handijitcom/*` packages and Electron desktop programs
share, in one package: ESLint (flat config), Prettier, TypeScript base configs, Vitest presets
and dependency-cruiser rules, each as a **library** preset (an npm package) and an **app**
preset (an Electron program with main, preload and renderer), plus **React Native** presets
for a bare RN app (1.2) and **Next.js** presets for a web app (1.4).

> Ported from `@handijit/config` 1.0.1, which is deprecated with the rest of the `@handijit`
> scope. See [Migrating from `@handijit/config`](#migrating-from-handijitconfig).

- **One install.** The ESLint plugins the presets load are dependencies of this package; the
  tools themselves (ESLint, Prettier, TypeScript, Vitest, dependency-cruiser) are peers.
- **A few lines per repository.** A package's `eslint.config.mjs` names its layers, if it has
  any; an app's names nothing at all.
- **The layer rule, twice.** ESLint rejects the import as it is typed; dependency-cruiser
  rejects it again after resolving aliases, so a renderer that reaches `electron` or main's code
  fails `verify` either way.
- **Promise mistakes caught.** Type-aware rules reject a promise nobody awaits, a promise used
  as a condition, and `await` on a value.
- **Proved on fixtures.** The tests apply every preset with the real tools (ESLint, TypeScript 6
  and 7, dependency-cruiser) to small fixtures, clean code passing and each violation caught; the
  smoke test runs every tool through the published names from the packed tarball.

## Contents

- [Requirements](#requirements)
- [Installation](#installation)
- [A library (an `@handijitcom/*` package)](#a-library-an-handijitcom-package)
- [An app (an Electron desktop program)](#an-app-an-electron-desktop-program)
- [A React Native app (bare, Hermes)](#a-react-native-app-bare-hermes)
- [A Next.js app](#a-nextjs-app)
- [What the rules enforce, and why](#what-the-rules-enforce-and-why)
- [API](#api)
- [Adopting it in an existing package](#adopting-it-in-an-existing-package)
- [CI matrix](#ci-matrix)
- [Migrating from `@handijit/config`](#migrating-from-handijitconfig)
- [Contributing](#contributing)
- [Releasing](#releasing)
- [License](#license)

## Requirements

- Node.js 24 or later (ES modules only: every entry is an `.mjs` file with a `.d.mts`).
- ESLint 9.39 or later, or ESLint 10 (see [ESLint 9 and 10](#eslint-9-and-10)), Prettier 3,
  TypeScript 6 (the `typescript` name, see below) and, for the presets
  that use them, Vitest 5 with `@vitest/coverage-v8` and `jsdom`, and dependency-cruiser 18.
- Type checking runs on TypeScript 7 (`@typescript/native`); typescript-eslint and the Rollup
  plugins use the TypeScript 6 API. A repository therefore installs both:
  `"typescript": "npm:@typescript/typescript6@^6"` and `"@typescript/native": "npm:typescript@^7"`,
  and `npx tsc -v` prints 7.

| Entry                                    | Peers it needs                                                  |
| ---------------------------------------- | --------------------------------------------------------------- |
| `@handijitcom/config/eslint`             | `eslint`, `typescript`                                          |
| `@handijitcom/config/eslint/next`        | `eslint`, `typescript`, `eslint-config-next` 16.4+ (and `next`) |
| `@handijitcom/config/prettier`, `/app`   | `prettier`                                                      |
| `@handijitcom/config/tsconfig/*.json`    | `typescript` / `@typescript/native`                             |
| `@handijitcom/config/vitest`             | `vitest`, `@vitest/coverage-v8`, `jsdom`                        |
| `@handijitcom/config/dependency-cruiser` | `dependency-cruiser`                                            |

## Installation

```sh
npm install --save-dev @handijitcom/config eslint prettier \
  typescript@npm:@typescript/typescript6@^6 @typescript/native@npm:typescript@^7
# and what the repository uses of these:
npm install --save-dev vitest @vitest/coverage-v8 jsdom dependency-cruiser
```

## A library (an `@handijitcom/*` package)

`eslint.config.mjs`:

```js
import { library } from "@handijitcom/config/eslint";

export default library({ rootDir: import.meta.dirname });
```

A package with entries for different processes (like `@handijitcom/electron`) names its layers.
A layer's files default to `lib/<name>.ts` and `lib/<name>/**`:

```js
import { library } from "@handijitcom/config/eslint";

export default library({
  rootDir: import.meta.dirname,
  react: ["lib/*-react.ts", "lib/*-react/**/*.ts", "lib/*-ui/**/*.tsx"],
  layers: {
    shared: {
      environment: "shared",
      files: ["lib/index.ts", "lib/shared/**/*.ts", "lib/types/**/*.ts"],
    },
    main: { environment: "main" },
    preload: { environment: "preload" },
    renderer: { environment: "renderer" },
    "update-react": {
      environment: "renderer",
      restrict: [
        {
          group: ["@handijitcom/ui"],
          message: "The hook entry stays UI-free.",
        },
      ],
    },
  },
});
```

`package.json`:

```json
{
  "prettier": "@handijitcom/config/prettier",
  "scripts": {
    "lint": "eslint . --max-warnings 0 && prettier --check .",
    "architecture": "depcruise lib --config .dependency-cruiser.mjs",
    "typecheck": "tsc --noEmit -p tsconfig.json && tsc --noEmit -p tsconfig.test.json",
    "test": "vitest run --coverage"
  }
}
```

`tsconfig.json` (the preset includes `lib/` and `global.d.ts`; add `"types": ["node"]` for
code that runs in Node or Electron's main process):

```json
{
  "extends": "@handijitcom/config/tsconfig/library.json"
}
```

`tsconfig.test.json`:

```json
{
  "extends": "./tsconfig.json",
  "compilerOptions": { "noEmit": true, "types": ["node"] },
  "include": ["lib", "__tests__", "vitest.config.mts"]
}
```

`vitest.config.mts`:

```ts
import { library } from "@handijitcom/config/vitest";

export default library();
```

`.dependency-cruiser.mjs`:

```js
import { library } from "@handijitcom/config/dependency-cruiser";

export default library();
```

## An app (an Electron desktop program)

The layout of `ELECTRON_APP.md`: `src/main`, `src/preload`, `src/renderer/src`, `src/shared`,
`tests/unit`, with the aliases `@main/*`, `@/*` and `@shared/*`.

`eslint.config.mjs`:

```js
import { app } from "@handijitcom/config/eslint";

export default app({ rootDir: import.meta.dirname });
```

`package.json`:

```json
{
  "prettier": "@handijitcom/config/prettier/app",
  "scripts": {
    "lint": "eslint . --max-warnings 0 && prettier --check .",
    "architecture": "depcruise src --config .dependency-cruiser.mjs",
    "typecheck": "tsc --noEmit -p tsconfig.node.json && tsc --noEmit -p tsconfig.web.json",
    "test": "vitest run --coverage"
  }
}
```

`tsconfig.node.json` (main, preload and shared, which the preset includes, with their tests; the
preset declares the aliases):

```json
{
  "extends": "@handijitcom/config/tsconfig/electron-node.json",
  "include": [
    "src/main",
    "src/preload",
    "src/shared",
    "tests/unit/**/*.test.ts"
  ],
  "exclude": ["tests/unit/**/*.dom.test.ts"]
}
```

`tsconfig.web.json` (the renderer and shared, with the DOM tests):

```json
{
  "extends": "@handijitcom/config/tsconfig/electron-web.json",
  "include": ["src/renderer/src", "src/shared", "tests/unit/**/*.dom.test.ts"]
}
```

`tsconfig.json`, which dependency-cruiser reads to resolve the aliases. It spells the paths out
because dependency-cruiser reads them through `tsconfig-paths`, which does not understand
TypeScript's `${configDir}`:

```json
{
  "files": [],
  "references": [
    { "path": "./tsconfig.node.json" },
    { "path": "./tsconfig.web.json" }
  ],
  "compilerOptions": {
    "paths": {
      "@main/*": ["./src/main/*"],
      "@/*": ["./src/renderer/src/*"],
      "@shared/*": ["./src/shared/*"]
    }
  }
}
```

`vitest.config.mts`. The thresholds are required: an app's gate is the coverage it reached,
rounded down a little, and is never lowered:

```ts
import { app } from "@handijitcom/config/vitest";

export default app({
  rootDir: import.meta.dirname,
  thresholds: { lines: 82, functions: 84, branches: 72, statements: 80 },
});
```

`.dependency-cruiser.mjs`:

```js
import { app } from "@handijitcom/config/dependency-cruiser";

export default app();
```

A Next.js app has presets of its own: see [A Next.js app](#a-nextjs-app).

## A React Native app (bare, Hermes)

The layout of `REACT_NATIVE_APP.md` section 3: `src/` with `components/ui`, `screens`,
`services`, `queries`, `store`, `hooks`, `native`, `helpers`, `constants`, `types`, `enums`,
`schemas`, and unit tests in `tests/`, with the alias `@/*`. Tests run on Jest with
`@react-native/jest-preset`, so this package ships no Jest preset; its Vitest presets do not
apply to an RN app. The presets need no React Native package of their own and add no peer.

`eslint.config.mjs`:

```js
import { reactNative } from "@handijitcom/config/eslint";

export default reactNative({ rootDir: import.meta.dirname });
```

`package.json` (Prettier's app style is the web's and the desktop's):

```json
{
  "prettier": "@handijitcom/config/prettier/app",
  "scripts": {
    "lint": "eslint . --max-warnings 0 && prettier --check .",
    "architecture": "depcruise src --config .dependency-cruiser.mjs",
    "typecheck": "tsc --noEmit -p tsconfig.json"
  }
}
```

`tsconfig.json`. The preset declares `@/*` with `${configDir}`; the app spells it out again
because dependency-cruiser reads paths through `tsconfig-paths`, which does not understand
`${configDir}`. Babel's `module-resolver` declares the same alias for Metro. The preset has no
ambient types: React Native's globals come with its import, and the tests add Jest's:

```json
{
  "extends": "@handijitcom/config/tsconfig/react-native.json",
  "compilerOptions": {
    "types": ["jest"],
    "paths": { "@/*": ["./src/*"] }
  }
}
```

`.dependency-cruiser.mjs`:

```js
import { reactNative } from "@handijitcom/config/dependency-cruiser";

export default reactNative();
```

An app with capability libraries of its own (a camera, a payment SDK) adds them in both presets,
keeping the default list (`NATIVE_LIBRARIES`, exported by both entries):

```js
const extraNativeLibraries = ["react-native-vision-camera", "@iyzico/*"];

reactNative({ rootDir: import.meta.dirname, extraNativeLibraries }); // eslint.config.mjs
reactNative({ extraNativeLibraries }); // .dependency-cruiser.mjs
```

What `reactNative` enforces, in ESLint and again in dependency-cruiser on resolved paths:

| Files                                               | May not import                                                                                                                       |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| every file of `src`                                 | Node; `react-native/*` deep paths; relative paths but `./styles`                                                                     |
| everything but the UI layer (`src/components/ui`)   | `Pressable`, `TouchableOpacity`, `TextInput`, `Switch`, `Modal` from `react-native`                                                  |
| everything but `src/native`                         | capability libraries (MMKV, Nitro, Keychain, permissions, Firebase, NetInfo, file system); `NativeModules`, `TurboModuleRegistry`    |
| `helpers`, `constants`, `types`, `enums`, `schemas` | React and React Native (types only), `app`, `navigation`, `screens`, `components`, `services`, `queries`, `store`, `hooks`, `native` |
| `services`                                          | `app`, `navigation`, `screens`, `components`                                                                                         |
| `components` (the UI layer included), `screens`     | `services`                                                                                                                           |

Plus: `window`, `document` and `Buffer` are rejected in `src`; `no-console`; the Rules of Hooks
and the React Compiler's checks in `src`; focused tests rejected; the import order of section 6:
packages, then `react-native` and the libraries named after it, then `@/components` and
`@/screens`, `@/hooks`, `@/services` and `@/queries`, `@/store`, `@/types`, `@/enums` and
`@/schemas`, the rest of `@/*` (helpers, constants, theme, native...), and `./styles` last,
each group set off by a blank line. dependency-cruiser resolves like Metro: the `react-native`
condition, `.ios`, `.android` and `.native` files, and asset extensions left out.

## A Next.js app

The layout of `NEXT_FRONTEND.md` section 2: `src/` with `app`, `actions`, `components`,
`containers`, `layouts`, `providers`, `services`, `store`, `hooks`, `helpers`, `constants`,
`types`, `enums`, `schemas`, the alias `@/*`, and tests in `tests/` and `e2e/`. The ESLint preset
is its own entry, `@handijitcom/config/eslint/next`, because it imports `eslint-config-next`, an
optional peer: a package, an Electron program or an RN app never installs it.

```sh
npm install --save-dev @handijitcom/config eslint eslint-config-next prettier dependency-cruiser
```

`eslint.config.mjs`:

```js
import { nextApp } from "@handijitcom/config/eslint/next";

export default nextApp({ rootDir: import.meta.dirname });
```

`.dependency-cruiser.mjs`:

```js
import { nextApp } from "@handijitcom/config/dependency-cruiser";

export default nextApp();
```

`package.json`:

```json
{
  "prettier": "@handijitcom/config/prettier/app",
  "scripts": {
    "lint": "eslint . --max-warnings 0 && prettier --check .",
    "architecture": "depcruise src --config .dependency-cruiser.mjs"
  }
}
```

What `nextApp` adds on top of `eslint-config-next`'s `core-web-vitals` and `typescript` configs
(every rule an error, never a warning, so `--max-warnings 0` reads the same):

- `consistent-type-imports`, and `eqeqeq` with the `x == null` idiom (section 11).
- The import order of section 5, each group set off by a blank line: packages, then `next`, then
  `@/components`, `@/containers`, `@/layouts` and `@/providers`, `@/hooks`, `@/services` and
  `@/actions`, `@/store`, `@/types`, `@/enums` and `@/schemas`, the rest of `@/*` (helpers,
  constants), and the stylesheet last; no duplicate imports (`prefer-inline`). Both run on
  `eslint-plugin-import-x`, since `eslint-plugin-import`'s `import/order`, which
  `eslint-config-next` bundles, crashes on ESLint 10; `import/order` is turned off.
- In `src`: no relative import but a component's own `./index.module.scss`; `console` only for
  `warn`, `error` and `info`.
- The pure layer (`helpers`, `constants`, `types`, `enums`, `schemas`): no services, actions, UI,
  hooks or store, and Next and React as types only.
- "ui first" (`TASARIM.md` section 13): no raw `button`, `select`, `textarea`, `table`, `dialog`,
  `input` (a hidden one excepted), `h1`-`h6` or `p` in `src/**/*.tsx`.
- Focused tests rejected; Prettier last. `import/no-anonymous-default-export` is off (a service
  is a default-exported object) and `@next/next/no-html-link-for-pages` too (the App Router has
  no pages directory).

What `nextApp` enforces in dependency-cruiser, on resolved paths, besides no cycles, no orphans
(the route tree and `proxy`, `middleware`, `instrumentation` stand alone), nothing unresolvable
and no package missing from `package.json`; type-only imports never count:

| Files                                               | May not import                                                                                                                   |
| --------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `helpers`, `constants`, `types`, `enums`, `schemas` | `services`, `actions`, `app`, `components`, `containers`, `layouts`, `providers`, `hooks`, `store`; `next`, `react`, `react-dom` |
| `services`                                          | `app`, `components`, `containers`, `layouts`, `providers`, `hooks`, `actions`                                                    |
| `components`                                        | `services`                                                                                                                       |
| `actions`                                           | `app`, `components`, `containers`, `layouts`, `providers`                                                                        |
| `hooks`, `providers`                                | `services`                                                                                                                       |

An app with a workspace package of shared screens names it as its own code and puts its folders
in the order's groups; a rule of its own goes after the preset's:

```js
// eslint.config.mjs
export default [
  ...nextApp({
    rootDir: import.meta.dirname,
    internal: '^@(/|acme/)',
    orderGroups: {
      components: ['@acme/core/{screens,components}/**'],
      hooks: ['@acme/core/hooks/**'],
    },
  }),
  { rules: { '@typescript-eslint/consistent-type-definitions': ['error', 'type'] } },
];

// .dependency-cruiser.mjs
const config = nextApp();
config.forbidden.push({
  name: 'core-is-platform-free',
  severity: 'error',
  from: { path: 'packages/core/' },
  to: { path: '^src/' },
});
export default config;
```

### ESLint 9 and 10

Every preset runs on ESLint 9.39 and on ESLint 10; the test suite passes on 9.39.0, 9.39.5 and 10. `eslint-config-next` 16 works on both too, except `eslint-plugin-import`'s `import/order`
(and `dynamic-import-chunkname`), which call a `SourceCode` method ESLint 10 removed and crash
when they report; `nextApp` orders imports with `eslint-plugin-import-x` instead, so a Next app
can move to ESLint 10 with it.

## What the rules enforce, and why

**Every TypeScript file** (`typescript`): ESLint's and typescript-eslint's recommended rules;
`consistent-type-imports`, so a bundler can drop a type-only import; no `any`, which switches
the checker off; no `console`, since a library has no say over where its output goes and an app
logs through its logger.

**Type-aware** (`typeChecked`, on the source and the tests): `no-floating-promises` (a promise
nobody awaits loses its rejection), `no-misused-promises` (a promise as a condition is always
true; as a `void` callback its rejection is unhandled), `await-thenable`.

**A package's public surface** (`publicApi`, on `lib/`): explicit return types, so the published
declarations do not change by accident of inference.

**Layers.** Where code runs decides what it may reach:

| Environment | May not import                                                                                                  | May not use                                                                 |
| ----------- | --------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| `shared`    | Node (`node:*` and the bare built-in names), `electron`, React; Zod as a type only (library)                    | `Buffer`, `process`, `window`, `document`                                   |
| `main`      | React, the renderer's code                                                                                      | `window`, `document`                                                        |
| `preload`   | Node, React, Zod, main's and the renderer's code; in an app also shared code other than `constants` and `types` | `Buffer`, `setImmediate`, `clearImmediate` (a sandboxed preload lacks them) |
| `renderer`  | Node, `electron`, main's code (and Zod in a library)                                                            | `Buffer`, `process`, `require`, `__dirname`, `__filename`, `global`         |

In a library, a layer may not import another layer's directory either (only a `shared` layer is
open to all); an entry builds on another by the package's published name. dependency-cruiser
enforces the same model on resolved paths, plus: no cycles (type-only cycles are allowed), no
orphans, nothing unresolvable, no package missing from `package.json`, the source never
importing the tests, and a library never importing a dev-only dependency at run time. An app's
preload may import `electron` and the `/preload` entry of any `@handijitcom/*` package (such an
entry imports only `electron`), nothing else from npm.

**An app, additionally** (`ELECTRON_APP.md`): no relative imports but a component's own
stylesheet; only `services/desktop.service.ts` touches `window.desktop`, so tests mock one
module; no `ipcRenderer.sendSync`, which blocks the page; the import order (main, preload and
shared: Node and external, then `electron`, then `@main`, then `@shared`, alphabetised; the
renderer: the web order of `NEXT_FRONTEND.md` with `@shared` after the page's own code and the
stylesheet last); the Rules of Hooks and the React Compiler's checks in the renderer.

**No double announcement** (1.5; `liveRegions`, part of `react` and of the Next, React Native
and app presets): the `handijit/no-alert-in-live-region` rule rejects an element with
`role="alert"` or `aria-live="assertive"` (in React Native also `accessibilityRole="alert"` and
`accessibilityLiveRegion="assertive"`) whose direct child is the `Alert` of `@handijitcom/ui` or
`@handijitcom/ui-native`, imported under any name or through a namespace, also behind
`cond && <Alert />`, a ternary or a fragment. The Alert announces itself (danger and warning
with `role="alert"`), so the wrapper makes a screen reader read the message twice: drop the
wrapper's live region and pick the Alert's tone. It is a rule of the package's own plugin
(`handijit`), not a `no-restricted-syntax` selector, so an app's own `no-restricted-syntax` list
neither replaces it nor is replaced by it. Its option `modules` replaces the module list.

**A button says its type** (1.6; `buttonTypes`, part of the library preset's `react` files and of the
app preset's renderer): the `handijit/button-has-type` rule rejects a `<button>`, `<Button>` or
`<WriteButton>` without a `type`. HTML's default is `submit`, so a button in a form that only opens
or picks something would save the form too. A `Button` with an `href` is a link; a spread does not
count. The Next preset does not carry it; a web app adds `...buttonTypes({ files })`.

**A press waits for its work** (1.8; `pressedWork`, part of the library preset's `react` files and of the
app preset's renderer): the `handijit/no-dropped-press` rule rejects a handler that throws its promise
away (`onClick={() => void save()}`). The button neither says it is at work nor refuses a second press.
Answer the promise (`() => save()`) to a component that waits for it, or give the same element or action
`isLoading`; an `isLoading` nearby does not count. The rule reads the syntax tree: `onClick`, `onSelect`,
`onPrint`, `onExport`, `onRowActivate`, `onOpen`, `onSave`, `onSubmit` and the like, as an attribute or in an action's object, also
through a handler written apart (`const pay = (): void => void save()`) and the file's functions it calls.
A `.finally(…)` after the work lifts what the press put up, so it passes. The action of a notice (`toast.success(text, { action })`) is left alone: the notice closes at the press.
A button meant to be pressed again and again says so on its line, with the reason:

```ts
// eslint-disable-next-line handijit/no-dropped-press -- each press adds one more
```

Without a reason after `--` the comment itself is an error.

**A form waits for what it reads** (1.9; `formReads`, part of the library preset's `react` files and of the
app preset's renderer): in a component that draws app-kit's `WriteFormDialog`, `NewRecordPage` or
`Wizard` (the last two 1.10), the `handijit/form-waits-for-its-reads` rule asks for every `useLoad` in the form's `reads`
(`reads={[plan, accounts]}`, app-kit 8.27) or in those of a wizard's step. `useLoad` keeps the last value on the screen while the next
is on its way, so a form saved in between writes the last choice's data, and one whose read failed
writes what never arrived. The list may be a variable of its own (`const reads = [plan]`) or come in a
spread; with two forms one of them is enough. Keep the answer whole: a read taken apart
(`const { data } = useLoad(…)`) cannot be given. A form with `isWrite={false}` is left alone (a wizard, when no step of it writes), and
so are the reads of another component or hook. A read the form writes nothing from says so on its line:

```ts
// eslint-disable-next-line handijit/form-waits-for-its-reads -- only the title's count
```

Without a reason after `--` the comment itself is an error.

**No planner statistics** (1.7; `plannerStatistics`, part of the library preset's source and tests and
of the app preset): the `handijit/no-planner-statistics` rule rejects `ANALYZE` and `PRAGMA optimize`
in a string. No program collects SQLite's statistics, so a volume test that does measures plans its
users never get. A query finds its index without them.

**Tests**: `it.only`, `describe.only` and `test.only` are rejected, since a focused test silently
skips the rest of the suite.

**Scripts** (`*.mjs`, `*.cjs`, `*.js`): ESLint's recommended rules with Node and browser
globals.

**TypeScript** (`tsconfig/base.json`): `strict`, `noUncheckedIndexedAccess`, `noImplicitOverride`,
`noImplicitReturns`, `noFallthroughCasesInSwitch`, `noUnusedLocals`, `noUnusedParameters`,
`useUnknownInCatchVariables`, `isolatedModules`; ES2023, bundler resolution, no ambient `@types`.
`library.json` adds the DOM typings; `electron-node.json` has the Node types and no DOM,
`electron-web.json` the DOM and no Node types, so a misplaced `document` or `process` is a type
error as well. Nothing in them is an option TypeScript 7 removed.

**Vitest**: tests in node, `*.dom.test.*` in jsdom; mocks cleared and restored, stubbed globals
and environment variables undone after each test; real timers restored after each test by the
house setup file, even after a test that failed on fake ones. A library's coverage gate is
100 %, with barrels and type-only files left out. A run with coverage fails before any test when
the coverage include, less the excludes, matches no file: Vitest would otherwise report 0 of 0
lines as covered and pass the gate on source it never measured.

**Prettier**: the library style (double quotes, ES5 trailing commas, 80 columns, parenthesised
arrow parameters) is the default export of `@handijitcom/config/prettier`; the app style (single
quotes, every trailing comma, 100 columns, bare arrow parameters), which is also the web's and
`@handijitcom/ui`'s, is `@handijitcom/config/prettier/app`.

## API

### `@handijitcom/config/eslint`

Every function returns a `Linter.Config[]` except `layer`, which returns one config object.

`library(options)`, the package preset:

| Option    | Type                           | Default                       | Description                                                                |
| --------- | ------------------------------ | ----------------------------- | -------------------------------------------------------------------------- |
| `rootDir` | `string`                       | (required)                    | The directory of `eslint.config.*`: pass `import.meta.dirname`.            |
| `project` | `string \| string[] \| false`  | `"./tsconfig.test.json"`      | The program of the type-aware rules; `false` turns them off.               |
| `typed`   | `string[]`                     | the source and the tests      | The files linted with type information.                                    |
| `source`  | `string`                       | `"lib"`                       | The source directory (public-surface rule, layer defaults).                |
| `tests`   | `string[]`                     | `["__tests__/**/*.{ts,tsx}"]` | The test files.                                                            |
| `react`   | `string[] \| false`            | `false`                       | The files the React Hooks rules apply to.                                  |
| `layers`  | `Record<string, LibraryLayer>` | `{}`                          | `{ environment, files?, zod?: "forbid" \| "types" \| "allow", restrict? }` |
| `ignores` | `string[]`                     | `[]`                          | Ignored globs besides the generated output.                                |

A layer's `zod` defaults to `types` for shared, `allow` for main and `forbid` for preload and
renderer; `restrict` adds `no-restricted-imports` patterns to the same rule.

`app(options)`, the Electron app preset:

| Option            | Type                          | Default                                           |
| ----------------- | ----------------------------- | ------------------------------------------------- |
| `rootDir`         | `string`                      | (required)                                        |
| `project`         | `string \| string[] \| false` | `["./tsconfig.node.json", "./tsconfig.web.json"]` |
| `main`            | `string[]`                    | `["src/main/**/*.ts"]`                            |
| `preload`         | `string[]`                    | `["src/preload/**/*.ts"]`                         |
| `renderer`        | `string[]`                    | `["src/renderer/**/*.{ts,tsx}"]`                  |
| `shared`          | `string[]`                    | `["src/shared/**/*.ts"]`                          |
| `tests`           | `string[]`                    | `["tests/**/*.{ts,tsx}"]`                         |
| `typed`           | `string[]`                    | every layer and the tests                         |
| `desktopService`  | `string[]`                    | `["**/services/desktop.service.ts"]`              |
| `relativeImports` | `boolean`                     | `false` (relative imports banned)                 |
| `ignores`         | `string[]`                    | `[]`                                              |

`reactNative(options)`, the React Native app preset (1.2):

| Option                 | Type                          | Default                                                                                                       |
| ---------------------- | ----------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `rootDir`              | `string`                      | (required)                                                                                                    |
| `project`              | `string \| string[] \| false` | `"./tsconfig.json"`                                                                                           |
| `source`               | `string`                      | `"src"` (the layers are its folders)                                                                          |
| `tests`                | `string[]`                    | `["tests/**/*.{ts,tsx}"]`                                                                                     |
| `typed`                | `string[]`                    | the source and the tests                                                                                      |
| `ui`                   | `string[]`                    | `["<source>/components/ui/**/*.{ts,tsx}"]`                                                                    |
| `interactive`          | `string[]`                    | `["Pressable", "TouchableOpacity", "TextInput", "Switch", "Modal"]`                                           |
| `native`               | `string[]`                    | `["<source>/native/**/*.{ts,tsx}"]`                                                                           |
| `nativeLibraries`      | `string[]`                    | `NATIVE_LIBRARIES`, the house stack's capability libraries; `@scope/*` names a whole scope; replaces the list |
| `extraNativeLibraries` | `string[]`                    | `[]`; added to `nativeLibraries` (1.3)                                                                        |
| `relativeImports`      | `boolean`                     | `false` (relative imports banned but `./styles`)                                                              |
| `ignores`              | `string[]`                    | `[]` (besides the generated output and `android/`, `ios/`, `vendor/`)                                         |

`nextApp(options)`, the Next.js app preset, from `@handijitcom/config/eslint/next` (1.4):

| Option            | Type                                        | Default                                                                                |
| ----------------- | ------------------------------------------- | -------------------------------------------------------------------------------------- |
| `rootDir`         | `string`                                    | (required)                                                                             |
| `source`          | `string`                                    | `"src"` (the layers are its folders)                                                   |
| `tests`           | `string[]`                                  | `["tests/**/*.{ts,tsx}", "e2e/**/*.ts"]`                                               |
| `project`         | `string \| string[] \| false`               | `false` (the type-aware promise rules off)                                             |
| `typed`           | `string[]`                                  | the source and the tests                                                               |
| `internal`        | `string`                                    | `"^@/"`, the specifiers that are the app's own code                                    |
| `orderGroups`     | `Partial<Record<NextOrderGroup, string[]>>` | `{}`; patterns added to `components`, `hooks`, `services`, `store` or `types`          |
| `allowConsole`    | `string[]`                                  | `["warn", "error", "info"]`                                                            |
| `relativeImports` | `boolean`                                   | `false` (relative imports banned but `./index.module.scss`)                            |
| `uiFirst`         | `boolean`                                   | `true` (raw controls and text elements rejected)                                       |
| `ignores`         | `string[]`                                  | `[]` (besides the generated output, `.next/`, `next-env.d.ts`, the Playwright reports) |

Types: `NextAppOptions`, `NextOrderGroup`.

Building blocks, for a configuration of a different shape: `ignores(extra?)`,
`typescript({ rootDir, files? })`, `typeChecked({ files, project, rootDir })`,
`publicApi({ files? })`, `react({ files? })`, `liveRegions({ files? })` (1.5), `buttonTypes({ files? })` (1.6),
`plannerStatistics({ files? })` (1.7), `pressedWork({ files? })` (1.8), `formReads({ files? })` (1.9), `tests({ files? })`, `scripts({ files? })`,
`prettier()` (goes last), `layer({ name, files, environment, zod, restrict? })`; `patterns`
(`node`, `electron`, `react`, `zod`, `zodTypes`), `restrictImports(patterns)` and
`restrictGlobals(globals)` compose a rule for a layer of a consumer's own; `GENERATED`,
`SCRIPT_FILES` and `TYPESCRIPT_FILES` are the default globs. An `ImportPattern` may name
`importNames` to restrict some names of a module only. `NATIVE_LIBRARIES` (1.3) is the frozen
default list of the React Native capability libraries. Types: `AppOptions`, `ReactNativeOptions`,
`LibraryOptions`, `LibraryLayer`, `LayerOptions`, `Environment`, `ZodPolicy`, `ImportPattern`,
`RestrictedGlobal`, `FilesOption`, `TypeScriptOptions`, `TypeCheckedOptions`.

### `@handijitcom/config/prettier`, `@handijitcom/config/prettier/app`

The default export of `./prettier` is the library style, with `library` and `app` as named
exports; `./prettier/app` exports the app style as its default, so `package.json` can name it.

### `@handijitcom/config/tsconfig/*.json`

`base.json`, `library.json`, `electron-node.json`, `electron-web.json`, `react-native.json`
(1.2). Paths inside them use
`${configDir}`, so they resolve against the extending tsconfig's directory.

### `@handijitcom/config/vitest`

`library(options?)`: `source` (`"lib"`), `tests` (`"__tests__"`), `barrels` (files without
behaviour, left out of coverage; default `<source>/index.ts` and `<source>/types/**`),
`setupFiles` (run after the house one). `volume.test.ts` files run with `VOLUME=1` only.

`app(options)`: `thresholds` and `rootDir` (required), `tests` (`"tests/unit"`), `coverage`
(default the pure-logic layers: shared, main's services, the renderer's hooks, helpers and
store), `setupFiles`.

Both return a plain Vitest config; combine with the repository's own through `mergeConfig`.
`@handijitcom/config/vitest/setup` is the house setup file, which both load. Both also load a
global setup file that, when coverage is on, fails the run if `coverage.include` less
`coverage.exclude` matches no file.

### `@handijitcom/config/dependency-cruiser`

`library(options?)`: `source` (`"lib"`), `tests` (`"__tests__"`), `tsConfig` (`"tsconfig.json"`),
`layers` (by name: `{ environment, path? }`, `path` a regular expression defaulting to
`^<source>/<name>(\.tsx?$|/)`), `entries` (paths that may stand alone).

`app(options?)`: `main`, `preload`, `renderer`, `shared` (regular expressions, default
`^src/<layer>/`), `sharedForPreload` (`^src/shared/(constants|types)/`), `tsConfig`, `entries`.

`reactNative(options?)` (1.2): `source` (`"src"`), `nativeLibraries` (package names, `@scope/*`
for a scope; default `NATIVE_LIBRARIES`), `extraNativeLibraries` (1.3, added to the list),
`tsConfig` (`"tsconfig.json"`), `entries`. `NATIVE_LIBRARIES` (1.3) is exported here as well.

`nextApp(options?)` (1.4): `source` (`"src"`), `tsConfig` (`"tsconfig.json"`), `entries` (paths
that may stand alone besides `<source>/app/` and `proxy`, `middleware`, `instrumentation`).
Stylesheets, images, fonts and `.d.ts` files are left out of the graph. Type: `NextAppOptions`.

### `@handijitcom/config/smoke-install` and `handijit-smoke-install` (1.1)

A package's smoke test installs its peers at the versions its lockfile holds, never a range
(NPM_PACKAGE.md), so it neither tests something other than what `verify` saw nor fails while npm
still serves a version just published elsewhere. In the scratch project the smoke test made:

```sh
npx --prefix "$ROOT" handijit-smoke-install "$ROOT" --tarball "$TARBALL" react react-dom @handijitcom/ui
```

Every name must be in the package's lockfile (a peer is a dev dependency too). `pinnedSpecs(lock,
names)` and `smokeInstall({ root, into, names, extra })` are the same from a script.

## Adopting it in an existing package

Switching a package that carries this configuration by hand over to the presets, taking
`@handijitcom/utils` as the example:

1. **`package.json`**: add `@handijitcom/config` to `devDependencies` and drop `@eslint/js`,
   `eslint-config-prettier` and `typescript-eslint` (they come with this package). Keep `eslint`,
   `prettier`, `typescript`, `@typescript/native`, `vitest`, `@vitest/coverage-v8` and `jsdom`.
   Add `"prettier": "@handijitcom/config/prettier"`, and make `lint`
   `eslint . --max-warnings 0 && prettier --check .` (`NPM_PACKAGE.md` section 13).
2. **`.prettierrc`**: delete it; the library style is the same six options.
3. **`eslint.config.mjs`**:

   ```js
   import { library } from "@handijitcom/config/eslint";

   export default library({ rootDir: import.meta.dirname });
   ```

   A package with entries per process names them in `layers` and moves its extra patterns to
   `restrict` (see above); a single file allowed to print adds a block after the preset:
   `...library({ ... }), { files: ["lib/main/logger.ts"], rules: { "no-console": "off" } }`.

4. **`tsconfig.json`**: reduce it to what is the package's own:

   ```json
   {
     "extends": "@handijitcom/config/tsconfig/library.json",
     "compilerOptions": { "target": "ES2022", "lib": ["ES2022", "DOM"] }
   }
   ```

   The `compilerOptions` line keeps today's ES2022 API floor exactly; drop it to move to the
   preset's ES2023 (`NPM_PACKAGE.md` section 8). A package without the DOM (`tr`, `barcode`)
   writes `"lib": ["ES2022"]`; one with Node types (`electron`) adds `"types": ["node"]`, its
   `"jsx"` and its `paths`.

5. **`tsconfig.test.json`**: unchanged; it extends `./tsconfig.json`.
6. **`vitest.config.mts`** and **`vitest.setup.ts`**:

   ```ts
   import { library } from "@handijitcom/config/vitest";

   export default library({ setupFiles: ["./vitest.setup.ts"] });
   ```

   The house setup file already restores real timers, so `vitest.setup.ts` keeps only what is
   the package's own (`vi.resetModules()` in `utils`); a setup file that only restored timers
   (`tr`, `barcode`) is deleted along with the `setupFiles` option. Several barrels go to
   `barrels` (`api-client`, `electron`); aliases go through
   `mergeConfig(library({ ... }), { resolve: { alias } })`.

7. Optionally, `.dependency-cruiser.mjs` with `library()` and an `architecture` script in
   `verify`.

What changes in behaviour, all of it stricter: the type-aware promise rules and the
focused-test rule are new, plain JavaScript files (`scripts/*.mjs`, `rollup.config.mjs`) are now
linted with ESLint's recommended rules, and Vitest also undoes stubbed environment variables
(`unstubEnvs`). `project: false` turns the type-aware rules off while a package is being moved.

## CI matrix

Every `@handijitcom` repository verifies on two Node lines (`NPM_PACKAGE.md` section 14): the
**engines floor** (`engines.node` in `package.json`) and the **current Active LTS**. `ci.yml` runs on every pull request and every push to a branch other than
`master` (a push to `master` is verified by `publish.yml`):

```yaml
on:
  pull_request:
  push:
    branches-ignore: [master]
  workflow_dispatch:

jobs:
  verify:
    runs-on: ubuntu-latest
    timeout-minutes: 20
    strategy:
      fail-fast: false
      matrix:
        # The engines floor (package.json) and the current Active LTS.
        node-version: ["24", "26"]
    steps:
      - uses: actions/checkout@v7
      - uses: actions/setup-node@v7
        with:
          node-version: ${{ matrix.node-version }}
          cache: npm
      - run: npm ci --ignore-scripts
      - run: npm run verify
```

- The release job (`publish.yml`) runs once, on the Active LTS (`node-version: "26"`).
- Node moves an even-numbered line to Active LTS every October: Node 26 since October 2026,
  Node 28 from October 2027. The second entry follows it; the first moves only with a major
  release of the package, since raising the engines floor is a breaking change.
- If the floor and the Active LTS are the same line, the matrix has one entry.

This repository's own `.github/workflows/ci.yml` and `publish.yml` are the reference copies.

## Migrating from `@handijit/config`

| `@handijit/config` 1.0.1                                                            | `@handijitcom/config` 1.0.0                     |
| ----------------------------------------------------------------------------------- | ----------------------------------------------- |
| `@handijit/config/<entry>`                                                          | `@handijitcom/config/<entry>`, same entries     |
| preload may import `@handijit/{electron,auth,subscription,electron-update}/preload` | preload may import `@handijitcom/<any>/preload` |
| `tsconfig/library.json` includes `lib`                                              | includes `lib` and `global.d.ts`                |

Replace the name in `package.json`, in every config file that imports it and in every tsconfig
`extends`; nothing else changes.

## Contributing

```sh
npm install
npm run verify   # lint, architecture, typecheck, tests (100 % coverage), build, package lint, smoke test
```

- `lib/` is the source: `eslint/` (globs, blocks, patterns, layers, the four presets) behind the
  `eslint.ts` barrel and, for `next-app.ts`, the `eslint-next.ts` one, `prettier.ts`, `vitest.ts`, `vitest-setup.ts`, `vitest-coverage.ts` (the
  coverage guard, built next to `vitest.mjs` but not an entry), `dependency-cruiser.ts`, and
  `shared/react-native.ts` and `shared/next.ts`, the layer models both RN and both Next presets
  read.
  `tsconfig/` ships as written.
- The repository lints, formats, cruises and tests itself with its own presets, loaded from the
  source (through `jiti` where a tool reads plain JavaScript).
- `__tests__/fixtures` holds small inputs: ESLint runs on virtual files and one typed file,
  TypeScript 6 and 7 on two tsconfig fixtures, dependency-cruiser and the typed Next preset on a
  library, an Electron app, an RN app and a Next app that break rules on purpose. Unit tests only, no end-to-end tests (`NPM_PACKAGE.md` section 12).
- `scripts/smoke-test.sh` unpacks the packed tarball into a scratch library next to the installed
  tools and runs every tool through the published names, offline.

## Releasing

1. Add a `## [<version>] - <date>` section to `CHANGELOG.md`.
2. `npm version patch|minor|major`, then push to `master`.
3. `.github/workflows/publish.yml` checks that the version is not on npm yet, checks the npm
   token (`npm whoami`), reads the release notes from the changelog, runs `npm run verify` on
   the Active LTS, publishes with provenance using the repository secret `NPM_ACCESS_TOKEN`,
   tags `v<version>` and creates the GitHub Release. A push without a new version is a no-op.

## License

[MIT](./LICENSE)
