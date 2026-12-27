# Changelog

All notable changes to this package are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and the package follows [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.10.0] - 2026-12-27

### Changed

- `handijit/form-waits-for-its-reads` looks at app-kit's `NewRecordPage` and `Wizard` as well as `WriteFormDialog`. For a
  wizard a read in a step's own `reads` counts too, and `isWrite={false}` lifts the rule only when no step writes. The
  message names the form.

### Upgrading

- Needs `@handijitcom/app-kit` 8.27. A read a step is drawn or validated from goes into that step's `reads`, the others
  into the wizard's.

## [1.9.0] - 2026-12-27

### Added

- `handijit/form-waits-for-its-reads`: in a component that draws app-kit's `WriteFormDialog`, a `useLoad` that is not in
  the dialog's `reads` is an error, in a library's React files and an app's renderer. Such a form can be saved
  before the read arrives, with the last choice's data, or after it failed. A dialog with `isWrite={false}` and the
  reads of another component pass. The building block is `formReads`; the Next and React Native presets do not carry it.

### Upgrading

- Needs `@handijitcom/app-kit` 8.26: keep `useLoad`'s answer whole and give it, `reads={[plan, accounts]}`. For a read
  the form writes nothing from, `// eslint-disable-next-line handijit/form-waits-for-its-reads -- the reason`; the reason
  is required.

## [1.8.0] - 2026-12-26

### Added

- `handijit/no-dropped-press`: a press handler that throws its promise away (`onClick={() => void save()}`) is an
  error in a library's React files and an app's renderer. The button would neither say it is at work nor refuse a
  second press. It finds `onSelect`, `onPrint`, `onExport`, `onRowActivate` and the like too, and a handler written apart. An `isLoading`
  on the same element or action, app-kit's `useWorking().start`, a `.finally(…)` after the work and a notice's action
  pass. The building block is `pressedWork`; the Next and React Native presets do not carry it.

### Upgrading

- Answer the promise to a component that waits for it (`@handijitcom/app-kit` 8.25.2), or give the button `isLoading`.
  Where it is meant so, `// eslint-disable-next-line handijit/no-dropped-press -- the reason`; the reason is required.
  A test that searches the source text for dropped presses can go.

## [1.7.0] - 2026-12-25

### Added

- `handijit/no-planner-statistics`: `ANALYZE` or `PRAGMA optimize` in a string is an error in a library's source
  and tests and in an app. No program collects SQLite's statistics, so a volume test measured with them passes
  on plans its users never get. The building block is `plannerStatistics`.

### Upgrading

- A test that needs a file with statistics in it (a copy that must leave them out) turns the rule off for its own
  file in `eslint.config.*`.

## [1.6.1] - 2026-12-24

### Fixed

- `library()` of `@handijitcom/config/vitest` leaves `volume.test.ts` out of a run without `VOLUME=1`. A volume
  test asked for by name was skipped and the run passed; it now fails with "No test files found".

### Upgrading

- Only the exact file name `volume.test.ts` is left out: name a `VOLUME=1` test so, in a folder of its own if needed.

## [1.6.0] - 2026-12-22

### Added

- `handijit/button-has-type`: a `<button>`, `<Button>` or `<WriteButton>` without a `type` is an error in
  a library's React files and an app's renderer. It would submit the form around it. The building
  block is `buttonTypes`; the Next and React Native presets do not carry it.

## [1.5.0] - 2026-12-17

### Added

- `handijit/no-alert-in-live-region`, the package's first own ESLint rule (plugin `handijit`, no
  new dependency): an element with `role="alert"` or `aria-live="assertive"` (React Native:
  `accessibilityRole="alert"`, `accessibilityLiveRegion="assertive"`) whose direct child is the
  `Alert` of `@handijitcom/ui` or `@handijitcom/ui-native` is an error, since the Alert announces
  itself and a screen reader would read the message twice. Direct children seen through
  `cond && <Alert />`, a ternary and a fragment; aliased and namespace imports count, type-only
  imports do not. Option `modules`.
- `liveRegions({ files? })`, the building block that turns the rule on, exported by
  `@handijitcom/config/eslint`. `react()` includes it, so the library (with `react`), app
  (renderer) and React Native presets apply it; `nextApp` applies it to `src/**/*.tsx`. A rule of
  its own rather than a `no-restricted-syntax` selector, so it never overrides an app's own
  `no-restricted-syntax` list, nor is overridden by it.

## [1.4.0] - 2026-12-15

### Added

- Next.js app presets (`NEXT_FRONTEND.md` sections 2, 5 and 11).
  - `@handijitcom/config/eslint/next` (new entry): `nextApp(options)` (and the `NextAppOptions`
    and `NextOrderGroup` types). `eslint-config-next`'s `core-web-vitals` and `typescript`
    configs, then `consistent-type-imports`, `eqeqeq` with `x == null`, the section 5 import
    order and no duplicate imports on `eslint-plugin-import-x`, no relative import but
    `./index.module.scss`, the pure layer, `console` limited to `warn` / `error` / `info` in
    `src`, "ui first" (no raw controls or text elements, `TASARIM.md` section 13), focused-test
    detection, opt-in type-aware promise rules (`project`), Prettier last. Every added rule is
    an error. Options: `source`, `tests`, `project`, `typed`, `internal`, `orderGroups`,
    `allowConsole`, `relativeImports`, `uiFirst`, `ignores`.
  - `@handijitcom/config/dependency-cruiser`: `nextApp(options?)` (and the `NextAppOptions`
    type): the section 2 layer rules on resolved paths (pure folders, services without UI,
    components without services, thin actions, hooks and providers without services; type-only
    imports never count) besides no cycles, no orphans (the route tree and `proxy`,
    `middleware`, `instrumentation` excepted), nothing unresolvable and no unlisted package.
- `eslint-config-next` `^16.4.0` as an optional peer; only the new entry imports it, so a
  consumer that does not use it is unaffected.

### Changed

- The `eslint` peer accepts `^9.39.0 || ^10.0.0` (was `^10.14.0`): every preset passes the test
  suite on ESLint 9.39. A Next app, whose `eslint-config-next` bundles an `eslint-plugin-import`
  that crashes on ESLint 10 (`import/order`), can now install the package on ESLint 9.

## [1.3.0] - 2026-12-15

### Added

- `NATIVE_LIBRARIES`, the default list of React Native capability libraries (frozen), exported by
  `@handijitcom/config/eslint` and `@handijitcom/config/dependency-cruiser`.
- `extraNativeLibraries` in both `reactNative` presets: added to `nativeLibraries` (the default list
  unless given), so an app extends the list without copying it. `nativeLibraries` also takes a
  readonly array.

### Fixed

- `package.json`: the `bin` path without the leading `./`, as `npm pkg fix` writes it (npm corrected
  it at publish time and warned).

## [1.2.0] - 2026-12-15

### Added

- React Native presets for a bare RN app (`REACT_NATIVE_APP.md` sections 3, 6 and 17), built on
  typescript-eslint and the plugins the package already depends on; no new dependency or peer.
  - `@handijitcom/config/eslint`: `reactNative(options)` (and the `ReactNativeOptions` type).
    The layer rules (helpers, constants, types, enums and schemas pure; services without UI;
    components and screens without services), no deep `react-native/*` import, the raw
    interactive components (`Pressable`, `TouchableOpacity`, `TextInput`, `Switch`, `Modal`)
    only in the UI layer (`ui`, default `src/components/ui/**`), capability libraries and
    `NativeModules` / `TurboModuleRegistry` only in `src/native`, no Node and no DOM globals,
    the `@/*` alias instead of relative imports (a component's own `./styles` excepted), the RN
    import order, the Rules of Hooks, `no-console`, focused-test detection, Prettier last.
  - `@handijitcom/config/dependency-cruiser`: `reactNative(options?)` (and the
    `ReactNativeOptions` type), the same layer rules on resolved paths, resolving like Metro
    (the `react-native` condition, `.ios` / `.android` / `.native` files, asset extensions).
  - `@handijitcom/config/tsconfig/react-native.json`: strict with `noUncheckedIndexedAccess`
    (from the base), ES2023 without the DOM or Node types, `customConditions: ["react-native"]`,
    the `@/*` alias, `src` and `tests`.
- `ImportPattern` takes an optional `importNames`, to restrict some names of a module only.

## [1.1.0] - 2026-12-15

### Added

- `handijit-smoke-install` (bin) and `@handijitcom/config/smoke-install` (`pinnedSpecs`,
  `smokeInstall`): a package's smoke test installs its peers at the exact versions its
  `package-lock.json` holds, never a range, so a publish sweep no longer fails on npm's tarball
  lag. A name the lockfile does not hold is refused.

## [1.0.1] - 2026-11-27

### Fixed

- `@handijitcom/config/vitest`: a run with coverage no longer passes on 0 of 0
  files. Both presets load a global setup file that fails the run before any
  test when `coverage.include`, less `coverage.exclude`, matches no file (a
  wrong `source`, a mistyped glob, barrels that swallow the whole source).
  Vitest used to report such a run as `Unknown% ( 0/0 )` and let the 100 %
  gate through. A run without coverage is unaffected.

### Changed

- `ci.yml` also runs on every push to a branch other than `master`
  (`NPM_PACKAGE.md` section 14); the README's CI section shows the triggers.

## [1.0.0] - 2026-11-27

First release under the `@handijitcom` npm organization. The package is a port
of `@handijit/config` 1.0.1 (deprecated with the rest of the `@handijit` scope):
the source was recovered from the published source maps, and the presets, their
options and their rules are unchanged apart from the points below. The version
line restarts at 1.0.0.

### Changed

- Package name: `@handijit/config` → `@handijitcom/config`. Every import path
  keeps its shape (`@handijitcom/config/eslint`, `/prettier`, `/prettier/app`,
  `/vitest`, `/vitest/setup`, `/dependency-cruiser`, `/tsconfig/*.json`).
- `@handijitcom/config/dependency-cruiser`: the app preset's
  `preload-only-electron` rule lets the preload import the `/preload` entry of
  any `@handijitcom/*` package (today `@handijitcom/electron/preload`, which
  absorbed the old `auth` and `electron-update` packages). It used to list
  `@handijit/electron`, `auth`, `subscription` and `electron-update` by name.
  Any other package is still refused.
- `tsconfig/library.json` also includes `global.d.ts` next to `lib/`, as
  `NPM_PACKAGE.md` section 8 lays out; a package without one is unaffected.
- Dependencies raised to the current releases: `typescript-eslint` ^8.74.0,
  `eslint-config-prettier` ^10.1.9. The peer ranges are unchanged.

### Added

- The development files the tarball did not carry: unit tests for every preset
  (the rules each one writes, the options it honours, and ESLint, TypeScript 6
  and 7, and dependency-cruiser applying them to fixtures), a public surface
  test per entry, the tarball smoke test, the Rollup build, and the `ci.yml`
  (Node 24 and 26) and `publish.yml` workflows.
- README: adopting the presets in an existing package, and the CI matrix every
  `@handijitcom` repository uses.

[Unreleased]: https://github.com/handijit/config/compare/v1.5.0...HEAD
[1.5.0]: https://github.com/handijit/config/compare/v1.4.0...v1.5.0
[1.4.0]: https://github.com/handijit/config/compare/v1.3.0...v1.4.0
[1.3.0]: https://github.com/handijit/config/compare/v1.2.0...v1.3.0
[1.2.0]: https://github.com/handijit/config/compare/v1.1.0...v1.2.0
[1.1.0]: https://github.com/handijit/config/compare/v1.0.1...v1.1.0
[1.0.1]: https://github.com/handijit/config/compare/v1.0.0...v1.0.1
[1.0.0]: https://github.com/handijit/config/releases/tag/v1.0.0
