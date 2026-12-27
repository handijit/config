// `@handijitcom/config/eslint`: the three presets and the building blocks they are made of. No logic
// here; this list is the entry's public contract.
import app from "./eslint/app";
import type { AppOptions } from "./eslint/app";
import {
  buttonTypes,
  ignores,
  plannerStatistics,
  formReads,
  pressedWork,
  prettier,
  publicApi,
  react,
  scripts,
  tests,
  typeChecked,
  typescript,
} from "./eslint/blocks";
import type {
  FilesOption,
  TypeCheckedOptions,
  TypeScriptOptions,
} from "./eslint/blocks";
import { GENERATED, SCRIPT_FILES, TYPESCRIPT_FILES } from "./eslint/globs";
import { layer } from "./eslint/layers";
import type { Environment, LayerOptions, ZodPolicy } from "./eslint/layers";
import library from "./eslint/library";
import { liveRegions } from "./eslint/live-regions";
import type { LibraryLayer, LibraryOptions } from "./eslint/library";
import { patterns, restrictGlobals, restrictImports } from "./eslint/patterns";
import type { ImportPattern, RestrictedGlobal } from "./eslint/patterns";
import reactNative from "./eslint/react-native";
import { NATIVE_LIBRARIES } from "./shared/react-native";
import type { ReactNativeOptions } from "./eslint/react-native";

export {
  app,
  buttonTypes,
  GENERATED,
  ignores,
  layer,
  library,
  liveRegions,
  NATIVE_LIBRARIES,
  patterns,
  plannerStatistics,
  formReads,
  pressedWork,
  prettier,
  publicApi,
  react,
  reactNative,
  restrictGlobals,
  restrictImports,
  SCRIPT_FILES,
  scripts,
  tests,
  typeChecked,
  typescript,
  TYPESCRIPT_FILES,
};
export type {
  AppOptions,
  Environment,
  FilesOption,
  ImportPattern,
  LayerOptions,
  LibraryLayer,
  LibraryOptions,
  ReactNativeOptions,
  RestrictedGlobal,
  TypeCheckedOptions,
  TypeScriptOptions,
  ZodPolicy,
};
