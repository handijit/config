import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import type {
  IConfiguration,
  IRegularForbiddenRuleType,
} from "dependency-cruiser";
import { afterAll, describe, expect, test } from "vitest";

import {
  app,
  library,
  NATIVE_LIBRARIES,
  nextApp,
  reactNative,
} from "../lib/dependency-cruiser";
import { packages } from "../lib/shared/react-native";
import { fixture } from "./helpers/lint.helper";

const DEPCRUISE = fileURLToPath(
  new URL("../node_modules/.bin/depcruise", import.meta.url)
);
const SCRATCH = mkdtempSync(join(tmpdir(), "handijit-config-cruise-"));

afterAll(() => {
  rmSync(SCRATCH, { recursive: true, force: true });
});

/** Runs the dependency-cruiser CLI over `source` of a fixture and returns the broken rules. */
const cruise = (
  config: IConfiguration,
  name: string,
  source: string
): string[] => {
  const configFile = join(SCRATCH, `${name}.json`);
  writeFileSync(configFile, JSON.stringify(config));
  const { stdout, stderr } = spawnSync(
    DEPCRUISE,
    [source, "--config", configFile, "--output-type", "json"],
    { cwd: fixture(name), encoding: "utf8" }
  );
  if (stdout === "") throw new Error(stderr);
  const result = JSON.parse(stdout) as {
    summary: { violations: { rule: { name: string } }[] };
  };
  return [
    ...new Set(result.summary.violations.map(({ rule }) => rule.name)),
  ].sort();
};

// Both presets write regular "from → to" rules only.
const rules = (config: IConfiguration): IRegularForbiddenRuleType[] =>
  (config.forbidden ?? []) as IRegularForbiddenRuleType[];

const names = (config: IConfiguration): string[] =>
  (config.forbidden ?? []).map(({ name }) => name ?? "");

const HOUSE_PRELOAD = (): RegExp => {
  const rule = rules(app()).find(
    ({ name }) => name === "preload-only-electron"
  );
  const pathNot = rule?.to.pathNot;
  if (!Array.isArray(pathNot)) throw new Error("no pathNot list");
  return new RegExp(pathNot[1] ?? "(?!)");
};

describe("dependency-cruiser library preset", () => {
  test("should hold the common rules and resolve like TypeScript", () => {
    const config = library();
    expect(names(config)).toEqual([
      "no-circular",
      "no-orphans",
      "not-to-unresolvable",
      "no-non-package-json",
      "not-to-test",
      "not-to-dev-dep",
    ]);
    expect(config.options).toMatchObject({
      doNotFollow: { path: "node_modules" },
      tsPreCompilationDeps: "specify",
      tsConfig: { fileName: "tsconfig.json" },
      skipAnalysisNotInRules: true,
    });
    expect(
      config.forbidden?.every(({ severity }) => severity === "error")
    ).toBe(true);
  });

  test("should write the environment and seal rules of each layer", () => {
    const config = library({
      source: "src",
      tests: "test",
      tsConfig: "tsconfig.build.json",
      entries: ["^src/cli\\.ts$"],
      layers: {
        shared: { environment: "shared", path: "^src/(index\\.ts$|shared/)" },
        main: { environment: "main" },
        preload: { environment: "preload" },
        renderer: { environment: "renderer" },
      },
    });
    expect(names(config)).toEqual([
      "no-circular",
      "no-orphans",
      "not-to-unresolvable",
      "no-non-package-json",
      "not-to-test",
      "not-to-dev-dep",
      "shared-not-to-node",
      "shared-not-to-electron",
      "shared-not-to-react",
      "shared-not-to-main",
      "shared-not-to-preload",
      "shared-not-to-renderer",
      "main-not-to-react",
      "main-not-to-preload",
      "main-not-to-renderer",
      "preload-not-to-node",
      "preload-not-to-react",
      "preload-not-to-main",
      "preload-not-to-renderer",
      "renderer-not-to-node",
      "renderer-not-to-electron",
      "renderer-not-to-main",
      "renderer-not-to-preload",
    ]);
    const byName = new Map(rules(config).map((rule) => [rule.name, rule]));
    expect(byName.get("main-not-to-renderer")).toMatchObject({
      from: { path: "^src/main(\\.tsx?$|/)" },
      to: {
        path: "^src/renderer(\\.tsx?$|/)",
        dependencyTypesNot: ["aliased-tsconfig-paths"],
      },
    });
    expect(byName.get("not-to-test")).toMatchObject({
      from: { path: "^src/" },
      to: { path: "^test/" },
    });
    expect(byName.get("no-orphans")?.from.pathNot).toContain("^src/cli\\.ts$");
    expect(config.options?.tsConfig).toEqual({
      fileName: "tsconfig.build.json",
    });
  });

  test("should catch a layer reaching Node or another layer", () => {
    expect(
      cruise(
        library({
          layers: {
            shared: {
              environment: "shared",
              path: "^lib/(index\\.ts$|shared/)",
            },
            main: { environment: "main" },
            renderer: { environment: "renderer" },
          },
        }),
        "cruise-library",
        "lib"
      )
    ).toEqual(["renderer-not-to-main", "renderer-not-to-node"]);
  });
});

describe("dependency-cruiser app preset", () => {
  test("should hold the layer rules of ELECTRON_APP.md section 4", () => {
    expect(names(app())).toEqual([
      "no-circular",
      "no-orphans",
      "not-to-unresolvable",
      "no-non-package-json",
      "renderer-not-to-node",
      "renderer-not-to-electron",
      "renderer-not-to-main-or-preload",
      "preload-not-to-node",
      "preload-not-to-react",
      "preload-not-to-main-or-renderer",
      "preload-only-shared-constants-and-types",
      "preload-only-electron",
      "main-not-to-renderer-or-preload",
      "main-not-to-react",
      "shared-not-to-node",
      "shared-not-to-electron",
      "shared-not-to-react",
      "shared-not-to-processes",
    ]);
  });

  test("should let preload use the /preload entry of any @handijitcom package only", () => {
    const house = HOUSE_PRELOAD();
    for (const path of [
      "@handijitcom/electron/preload",
      "@handijitcom/subscription/preload",
      "node_modules/@handijitcom/electron/build/preload.mjs",
      "../node_modules/@handijitcom/electron/build/preload.cjs",
    ]) {
      expect(house.test(path)).toBe(true);
    }
    for (const path of [
      "@handijitcom/electron",
      "@handijitcom/electron/main",
      "@handijitcom/electron/preload/extra",
      "@handijit/electron/preload",
      "@other/electron/preload",
      "node_modules/@handijitcom/electron/build/main.mjs",
    ]) {
      expect(house.test(path)).toBe(false);
    }
  });

  test("should honour every option", () => {
    const config = app({
      main: "^app/main/",
      preload: "^app/preload/",
      renderer: "^app/page/",
      shared: "^app/common/",
      sharedForPreload: "^app/common/channels/",
      tsConfig: "tsconfig.paths.json",
      entries: ["^app/worker\\.ts$"],
    });
    const byName = new Map(rules(config).map((rule) => [rule.name, rule]));
    expect(byName.get("preload-only-shared-constants-and-types")).toMatchObject(
      {
        from: { path: "^app/preload/" },
        to: { path: "^app/common/", pathNot: "^app/common/channels/" },
      }
    );
    expect(byName.get("shared-not-to-processes")?.to.path).toEqual([
      "^app/main/",
      "^app/preload/",
      "^app/page/",
    ]);
    expect(byName.get("no-orphans")?.from.pathNot).toContain(
      "^app/worker\\.ts$"
    );
    expect(config.options?.tsConfig).toEqual({
      fileName: "tsconfig.paths.json",
    });
  });

  test("should catch each process reaching what it may not", () => {
    expect(cruise(app(), "cruise-app", "src")).toEqual([
      "preload-only-shared-constants-and-types",
      "renderer-not-to-main-or-preload",
      "shared-not-to-node",
    ]);
  });
});

describe("dependency-cruiser reactNative preset", () => {
  test("should hold the layer rules of REACT_NATIVE_APP.md section 3 and resolve like Metro", () => {
    const config = reactNative();
    expect(names(config)).toEqual([
      "no-circular",
      "no-orphans",
      "not-to-unresolvable",
      "no-non-package-json",
      "pure-not-to-react",
      "pure-not-to-app-layers",
      "services-not-to-ui",
      "ui-not-to-services",
      "native-libraries-only-in-native",
      "not-to-node",
      "not-to-deep-react-native",
    ]);
    expect(config.options?.enhancedResolveOptions).toMatchObject({
      conditionNames: ["react-native", "import", "require", "default", "types"],
    });
    expect(config.options?.enhancedResolveOptions?.extensions?.[0]).toBe(
      ".ios.ts"
    );
  });

  test("should honour every option", () => {
    const config = reactNative({
      source: "app",
      nativeLibraries: [],
      tsConfig: "tsconfig.paths.json",
      entries: ["^app/index\\.ts$"],
    });
    expect(names(config)).not.toContain("native-libraries-only-in-native");
    const byName = new Map(rules(config).map((rule) => [rule.name, rule]));
    expect(byName.get("services-not-to-ui")).toMatchObject({
      from: { path: "^app/(services)/" },
      to: { path: "^app/(app|navigation|screens|components)/" },
    });
    expect(byName.get("no-orphans")?.from.pathNot).toContain(
      "^app/index\\.ts$"
    );
    expect(config.options?.tsConfig).toEqual({
      fileName: "tsconfig.paths.json",
    });
  });

  test("should add extraNativeLibraries to the exported default list", () => {
    const target = (config: IConfiguration): string | undefined =>
      rules(config).find(
        ({ name }) => name === "native-libraries-only-in-native"
      )?.to.path as string | undefined;
    const list = (names: readonly string[]): string => {
      const group = packages(names);
      return `(^|/)node_modules/${group}/|^${group}(/|$)`;
    };
    expect(target(reactNative())).toBe(list(NATIVE_LIBRARIES));
    expect(
      target(
        reactNative({ extraNativeLibraries: ["react-native-vision-camera"] })
      )
    ).toBe(list([...NATIVE_LIBRARIES, "react-native-vision-camera"]));
    expect(
      target(
        reactNative({
          nativeLibraries: ["react-native-mmkv"],
          extraNativeLibraries: ["@iyzico/*", "react-native-mmkv"],
        })
      )
    ).toBe(list(["react-native-mmkv", "@iyzico/*"]));
  });

  test("should catch each layer reaching what it may not", () => {
    expect(cruise(reactNative(), "cruise-react-native", "src")).toEqual([
      "native-libraries-only-in-native",
      "not-to-deep-react-native",
      "not-to-node",
      "pure-not-to-app-layers",
      "pure-not-to-react",
      "services-not-to-ui",
      "ui-not-to-services",
    ]);
  });
});

describe("dependency-cruiser nextApp preset", () => {
  test("should hold the layer rules of NEXT_FRONTEND.md section 2", () => {
    const config = nextApp();
    expect(names(config)).toEqual([
      "no-circular",
      "no-orphans",
      "not-to-unresolvable",
      "no-non-package-json",
      "pure-not-to-app-layers",
      "pure-not-to-framework",
      "services-not-to-ui",
      "components-not-to-services",
      "actions-not-to-ui",
      "client-not-to-services",
    ]);
    expect(config.options?.exclude).toMatchObject({
      path: expect.stringContaining("woff2?"),
    });
  });

  test("should honour every option", () => {
    const config = nextApp({
      source: "app",
      tsConfig: "tsconfig.paths.json",
      entries: ["^app/standalone\\.ts$"],
    });
    const byName = new Map(rules(config).map((rule) => [rule.name, rule]));
    expect(byName.get("components-not-to-services")).toMatchObject({
      from: { path: "^app/(components)/" },
      to: { path: "^app/(services)/", dependencyTypesNot: ["type-only"] },
    });
    expect(byName.get("no-orphans")?.from.pathNot).toEqual(
      expect.arrayContaining([
        "^app/app/",
        "^app/(proxy|middleware|instrumentation(-client)?)\\.ts$",
        "^app/standalone\\.ts$",
      ])
    );
    expect(config.options?.tsConfig).toEqual({
      fileName: "tsconfig.paths.json",
    });
  });

  test("should catch each layer reaching what it may not, type-only imports and route files aside", () => {
    expect(cruise(nextApp(), "next-app", "src")).toEqual([
      "actions-not-to-ui",
      "client-not-to-services",
      "components-not-to-services",
      "pure-not-to-app-layers",
      "pure-not-to-framework",
      "services-not-to-ui",
    ]);
  });
});
