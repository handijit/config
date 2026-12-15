// What the ESLint and dependency-cruiser React Native presets share: one model of an RN app's
// layers (REACT_NATIVE_APP.md section 3), so both tools reject the same import.

/**
 * The raw interactive components of `react-native` that only the generic UI layer may import:
 * everything else draws through that layer.
 */
const INTERACTIVE = [
  "Pressable",
  "TouchableOpacity",
  "TextInput",
  "Switch",
  "Modal",
];

/**
 * The capability libraries of the house stack that only `src/native` may import: storage, secure
 * storage, permissions, push, network state, the file system. A UI library (svg, Reanimated,
 * Gesture Handler, FlashList, safe area) is fine anywhere. `@scope/*` names a whole scope.
 */
const NATIVE_LIBRARIES: readonly string[] = Object.freeze([
  "react-native-mmkv",
  "react-native-nitro-modules",
  "react-native-keychain",
  "react-native-permissions",
  "@react-native-firebase/*",
  "@react-native-community/netinfo",
  "@dr.pogodin/react-native-fs",
]);

/** The capability libraries a preset forbids outside `native`: its list plus the app's extras. */
const nativeLibraryList = (
  base: readonly string[],
  extra: readonly string[]
): readonly string[] => [...new Set([...base, ...extra])];

/** The directories under the source that stay pure: no React, no React Native, no app layers. */
const PURE = ["helpers", "constants", "types", "enums", "schemas"];

/** The directories that draw or hold the app together: what services may not reach. */
const UI = ["app", "navigation", "screens", "components"];

/**
 * The app's own code a pure file may not reach: everything that renders, fetches, stores or
 * touches the device.
 */
const NOT_PURE = [...UI, "services", "queries", "store", "hooks", "native"];

const escape = (text: string): string =>
  text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * A regular-expression group matching any of the package names; a name `@scope/*` matches every
 * package of the scope. The caller adds what may follow (a subpath, the end).
 */
const packages = (names: readonly string[]): string =>
  `(${names
    .map((name) =>
      name.endsWith("/*") ? `${escape(name.slice(0, -1))}[^/]+` : escape(name)
    )
    .join("|")})`;

export {
  INTERACTIVE,
  NATIVE_LIBRARIES,
  nativeLibraryList,
  NOT_PURE,
  packages,
  PURE,
  UI,
};
