import prettierConfig from "eslint-config-prettier/flat";
import { describe, expect, test } from "vitest";

import { NATIVE_LIBRARIES } from "../lib/eslint";
import reactNative from "../lib/eslint/react-native";
import { packages } from "../lib/shared/react-native";
import { fixture, lintText, named } from "./helpers/lint.helper";

const CWD = fixture("cruise-react-native");

const preset = reactNative({ rootDir: CWD, project: false });
const lint = (file: string, code: string): Promise<(string | null)[]> =>
  lintText(preset, CWD, file, code);

const IMPORTS = ["no-restricted-imports"];
const lines = (...code: string[]): string => `${code.join("\n")}\n`;

describe("reactNative preset", () => {
  test("should stack the blocks in order, Prettier last", () => {
    const configs = reactNative({ rootDir: CWD });
    expect(configs.map(({ name }) => name)).toEqual(
      expect.arrayContaining([
        "handijit/ignores",
        "handijit/typescript",
        "handijit/type-checked",
        "handijit/react",
        "handijit/tests",
        "handijit/react-native/source",
        "handijit/react-native/pure",
        "handijit/react-native/services",
        "handijit/react-native/screens",
        "handijit/react-native/components",
        "handijit/react-native/ui",
        "handijit/react-native/native",
        "handijit/react-native/tests",
        "handijit/react-native/globals",
        "handijit/react-native/order",
        "handijit/scripts",
      ])
    );
    expect(configs.at(-1)).toBe(prettierConfig);
    expect(named(configs, "handijit/ignores").ignores).toEqual(
      expect.arrayContaining(["android/**", "ios/**", "vendor/**"])
    );
    expect(
      named(configs, "handijit/type-checked").languageOptions?.parserOptions
    ).toEqual({ project: "./tsconfig.json", tsconfigRootDir: CWD });
    expect(named(configs, "handijit/react").files).toEqual([
      "src/**/*.{ts,tsx}",
    ]);
    expect(named(configs, "handijit/tests").files).toEqual([
      "tests/**/*.{ts,tsx}",
    ]);
    expect(preset.map(({ name }) => name)).not.toContain(
      "handijit/type-checked"
    );
  });

  test("should honour every option", () => {
    const configs = reactNative({
      rootDir: CWD,
      project: ["./tsconfig.app.json"],
      source: "app",
      tests: ["spec/**/*.ts"],
      typed: ["app/**/*.ts"],
      ui: ["packages/ui/**/*.tsx"],
      interactive: [],
      native: ["app/device/**/*.ts"],
      nativeLibraries: [],
      relativeImports: true,
      ignores: ["fastlane/**"],
    });
    expect(named(configs, "handijit/ignores").ignores).toContain("fastlane/**");
    expect(named(configs, "handijit/type-checked").files).toEqual([
      "app/**/*.ts",
    ]);
    expect(named(configs, "handijit/react-native/pure").files).toEqual([
      "app/helpers/**/*.{ts,tsx}",
      "app/constants/**/*.{ts,tsx}",
      "app/types/**/*.{ts,tsx}",
      "app/enums/**/*.{ts,tsx}",
      "app/schemas/**/*.{ts,tsx}",
    ]);
    expect(named(configs, "handijit/react-native/ui").files).toEqual([
      "packages/ui/**/*.tsx",
    ]);
    expect(named(configs, "handijit/react-native/native").files).toEqual([
      "app/device/**/*.ts",
    ]);
    // No interactive list, no library list, relative imports allowed: tests keep the deep ban only.
    expect(named(configs, "handijit/react-native/tests").rules).toEqual({
      "no-restricted-imports": [
        "error",
        { patterns: [expect.objectContaining({ regex: "^react-native/" })] },
      ],
    });
    const source = named(configs, "handijit/react-native/source").rules?.[
      "no-restricted-imports"
    ] as [string, { patterns: { importNames?: string[] }[] }];
    expect(
      source[1].patterns.flatMap(({ importNames = [] }) => importNames)
    ).toEqual(["NativeModules", "TurboModuleRegistry"]);
  });

  test("should match a scope and exact names only", () => {
    const regex = new RegExp(
      `^${packages(["react-native-mmkv", "@react-native-firebase/*"])}(/|$)`
    );
    for (const name of [
      "react-native-mmkv",
      "react-native-mmkv/lib",
      "@react-native-firebase/app",
      "@react-native-firebase/messaging/lib",
    ]) {
      expect(regex.test(name)).toBe(true);
    }
    for (const name of [
      "react-native-mmkv-extra",
      "react-native",
      "@react-native-firebase",
      "@react-native-community/netinfo",
    ]) {
      expect(regex.test(name)).toBe(false);
    }
  });
});

describe("reactNative preset, native libraries", () => {
  const libraryRegex = (
    configs: ReturnType<typeof reactNative>
  ): string | undefined => {
    const rule = named(configs, "handijit/react-native/source").rules?.[
      "no-restricted-imports"
    ] as [string, { patterns: { regex?: string; message: string }[] }];
    return rule[1].patterns.find(({ message }) =>
      message.startsWith("Capability libraries")
    )?.regex;
  };

  test("should export the default list, frozen", () => {
    expect(NATIVE_LIBRARIES).toContain("react-native-mmkv");
    expect(Object.isFrozen(NATIVE_LIBRARIES)).toBe(true);
    expect(libraryRegex(reactNative({ rootDir: CWD }))).toBe(
      `^${packages(NATIVE_LIBRARIES)}(/|$)`
    );
  });

  test("should add extraNativeLibraries to the default or to a given list", () => {
    expect(
      libraryRegex(
        reactNative({
          rootDir: CWD,
          extraNativeLibraries: [
            "react-native-vision-camera",
            "react-native-mmkv",
          ],
        })
      )
    ).toBe(
      `^${packages([...NATIVE_LIBRARIES, "react-native-vision-camera"])}(/|$)`
    );
    expect(
      libraryRegex(
        reactNative({
          rootDir: CWD,
          nativeLibraries: [],
          extraNativeLibraries: ["@iyzico/*"],
        })
      )
    ).toBe(`^${packages(["@iyzico/*"])}(/|$)`);
  });

  test("should reject an extra library outside src/native", async () => {
    const configs = reactNative({
      rootDir: CWD,
      project: false,
      extraNativeLibraries: ["react-native-vision-camera"],
    });
    const code = lines(
      'import { Camera } from "react-native-vision-camera";',
      "",
      "export const camera = (): unknown => Camera;"
    );
    expect(
      await lintText(configs, CWD, "src/screens/Scan/index.tsx", code)
    ).toEqual(IMPORTS);
    expect(
      await lintText(configs, CWD, "src/native/camera.native.ts", code)
    ).toEqual([]);
  });
});

describe("reactNative preset, applied", () => {
  test("should accept a screen in the house order and reject another order", async () => {
    expect(
      await lint(
        "src/screens/HomeScreen/index.tsx",
        lines(
          'import { useState } from "react";',
          "",
          'import { View } from "react-native";',
          'import { SafeAreaView } from "react-native-safe-area-context";',
          "",
          'import Avatar from "@/components/cards/Avatar";',
          "",
          'import useUser from "@/hooks/useUser";',
          "",
          'import useProducts from "@/queries/products.query";',
          "",
          'import { selectCart } from "@/store/modules/cart";',
          "",
          'import type { Product } from "@/types/product.type";',
          "",
          'import { ROUTES } from "@/constants/routes.constants";',
          "",
          'import styles from "./styles";',
          "",
          "export const HomeScreen = (): unknown => {",
          "  const [open] = useState(false);",
          "  const product: Product | null = null;",
          "  return [open, product, View, SafeAreaView, Avatar, useUser, useProducts, selectCart, ROUTES, styles];",
          "};"
        )
      )
    ).toEqual([]);
    expect(
      await lint(
        "src/screens/Other/index.tsx",
        lines(
          'import { ROUTES } from "@/constants/routes.constants";',
          "",
          'import Avatar from "@/components/cards/Avatar";',
          "",
          "export const Other = (): unknown => [ROUTES, Avatar];"
        )
      )
    ).toContain("import-x/order");
    expect(
      await lint(
        "src/screens/Third/index.tsx",
        lines(
          'import { View } from "react-native";',
          'import { useState } from "react";',
          "",
          "export const Third = (): unknown => [View, useState];"
        )
      )
    ).toContain("import-x/order");
  });

  test("should keep raw interactive components in the UI layer", async () => {
    const button = lines(
      'import { Pressable } from "react-native";',
      "",
      "export const Button = (): unknown => Pressable;"
    );
    expect(await lint("src/screens/Home/index.tsx", button)).toEqual(IMPORTS);
    expect(await lint("src/components/cards/Card.tsx", button)).toEqual(
      IMPORTS
    );
    expect(await lint("src/components/ui/Button/index.tsx", button)).toEqual(
      []
    );
    expect(
      await lint(
        "src/screens/Home/index.tsx",
        lines(
          'import * as RN from "react-native";',
          "",
          "export const all = (): unknown => RN;"
        )
      )
      // A namespace import takes every restricted name: the interactive and the native modules.
    ).toEqual([...IMPORTS, ...IMPORTS]);
    expect(
      await lint(
        "src/screens/Home/index.tsx",
        lines(
          'import { Text, View } from "react-native";',
          "",
          "export const Label = (): unknown => [Text, View];"
        )
      )
    ).toEqual([]);
    for (const name of ["TouchableOpacity", "TextInput", "Switch", "Modal"]) {
      expect(
        await lint(
          "src/components/forms/Field.tsx",
          lines(
            `import { ${name} } from "react-native";`,
            "",
            `export const F = (): unknown => ${name};`
          )
        )
      ).toEqual(IMPORTS);
    }
    const custom = reactNative({
      rootDir: CWD,
      project: false,
      ui: ["src/design/**/*.tsx"],
    });
    expect(
      await lintText(custom, CWD, "src/design/Button.tsx", button)
    ).toEqual([]);
    expect(
      await lintText(custom, CWD, "src/components/ui/Button.tsx", button)
    ).toEqual(IMPORTS);
  });

  test("should ban deep react-native imports everywhere", async () => {
    const deep = lines(
      'import Platform from "react-native/Libraries/Utilities/Platform";',
      "",
      "export const os = (): unknown => Platform;"
    );
    for (const file of [
      "src/components/ui/Box.tsx",
      "src/native/device.ts",
      "tests/unit/a.test.ts",
    ]) {
      expect(await lint(file, deep)).toEqual(IMPORTS);
    }
  });

  test("should keep capability libraries and native modules in src/native", async () => {
    const storage = lines(
      'import { createMMKV } from "react-native-mmkv";',
      "",
      "export const storage = createMMKV();"
    );
    const module = lines(
      'import { TurboModuleRegistry } from "react-native";',
      "",
      'export const auth = TurboModuleRegistry.get("AuthSession");'
    );
    expect(await lint("src/native/storage.ts", storage)).toEqual([]);
    expect(await lint("src/native/auth-session.ts", module)).toEqual([]);
    for (const file of [
      "src/hooks/useStorage.ts",
      "src/services/clients/api.ts",
      "src/components/ui/Box.tsx",
    ]) {
      expect(await lint(file, storage)).toEqual(IMPORTS);
      expect(await lint(file, module)).toEqual(IMPORTS);
    }
    expect(
      await lint(
        "src/hooks/useOnline.ts",
        lines(
          'import NetInfo from "@react-native-community/netinfo";',
          "",
          "export const online = (): unknown => NetInfo;"
        )
      )
    ).toEqual(IMPORTS);
    expect(
      await lint(
        "src/hooks/usePush.ts",
        lines(
          'import messaging from "@react-native-firebase/messaging";',
          "",
          "export const push = (): unknown => messaging;"
        )
      )
    ).toEqual(IMPORTS);
    // A UI library is fine anywhere.
    expect(
      await lint(
        "src/components/cards/Icon.tsx",
        lines(
          'import Svg from "react-native-svg";',
          "",
          "export const Icon = (): unknown => Svg;"
        )
      )
    ).toEqual([]);
  });

  test("should keep the layers apart", async () => {
    expect(
      await lint(
        "src/helpers/price.helper.ts",
        lines(
          'import { Platform } from "react-native";',
          "",
          "export const os = (): unknown => Platform;"
        )
      )
    ).toEqual(IMPORTS);
    expect(
      await lint(
        "src/types/style.type.ts",
        lines(
          'import type { ViewStyle } from "react-native";',
          "",
          "export type Style = ViewStyle;"
        )
      )
    ).toEqual([]);
    expect(
      await lint(
        "src/constants/keys.constants.ts",
        lines(
          'import { useKeys } from "@/hooks/useKeys";',
          "",
          "export const keys = (): unknown => useKeys;"
        )
      )
    ).toEqual(IMPORTS);
    expect(
      await lint(
        "src/schemas/user.schema.ts",
        lines(
          'import { api } from "@/services/clients/api";',
          "",
          "export const user = (): unknown => api;"
        )
      )
    ).toEqual(IMPORTS);
    expect(
      await lint(
        "src/services/modules/user.ts",
        lines(
          'import Avatar from "@/components/cards/Avatar";',
          "",
          "export const user = (): unknown => Avatar;"
        )
      )
    ).toEqual(IMPORTS);
    const service = lines(
      'import userService from "@/services/modules/user";',
      "",
      "export const user = (): unknown => userService;"
    );
    for (const file of [
      "src/screens/Home/index.tsx",
      "src/components/cards/Card.tsx",
      "src/components/ui/Box.tsx",
    ]) {
      expect(await lint(file, service)).toEqual(IMPORTS);
    }
    expect(await lint("src/queries/user.query.ts", service)).toEqual([]);
  });

  test("should ban Node, the DOM and relative imports but ./styles", async () => {
    expect(
      await lint(
        "src/helpers/path.helper.ts",
        lines(
          'import { join } from "node:path";',
          "",
          'export const path = (): string => join("a", "b");'
        )
      )
    ).toEqual(IMPORTS);
    expect(
      await lint(
        "src/hooks/useTitle.ts",
        "export const title = (): unknown => document.title;\n"
      )
    ).toEqual(["no-restricted-globals"]);
    expect(
      await lint(
        "src/screens/Home/index.tsx",
        lines(
          'import { gap } from "../../helpers/gap.helper";',
          "",
          "export const g = (): unknown => gap;"
        )
      )
    ).toEqual(IMPORTS);
    expect(
      await lint(
        "src/components/ui/Box/index.tsx",
        lines(
          'import styles from "./styles";',
          "",
          "export const s = (): unknown => styles;"
        )
      )
    ).toEqual([]);
    expect(
      await lint(
        "tests/unit/b.test.ts",
        lines(
          'import { gap } from "../../src/helpers/gap.helper";',
          "",
          "export const g = (): unknown => gap;"
        )
      )
    ).toEqual(IMPORTS);
    expect(
      await lint(
        "src/helpers/log.helper.ts",
        'export const log = (): void => {\n  console.log("x");\n};\n'
      )
    ).toEqual(["no-console"]);
  });

  test("should apply the Rules of Hooks in the source", async () => {
    expect(
      await lint(
        "src/components/cards/Count.tsx",
        lines(
          'import { useState } from "react";',
          "",
          "export const Count = ({ on }: { on: boolean }): number => {",
          "  if (on) {",
          "    const [count] = useState(0);",
          "    return count;",
          "  }",
          "  return 0;",
          "};"
        )
      )
    ).toContain("react-hooks/rules-of-hooks");
  });
});
