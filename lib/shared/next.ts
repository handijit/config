// The layer model of a Next.js app (NEXT_FRONTEND.md section 2), read by both Next presets so ESLint
// and dependency-cruiser enforce the same folders.

/** The pure folders: no services, actions, UI, hooks, store, Next or React as values. */
const NEXT_PURE = ["helpers", "constants", "types", "enums", "schemas"];

/** The folders a pure folder may not reach. */
const NEXT_NOT_PURE = [
  "services",
  "actions",
  "app",
  "components",
  "containers",
  "layouts",
  "providers",
  "hooks",
  "store",
];

/** The UI a service never reaches; hooks and providers run in the browser, actions call services. */
const NEXT_UI = [
  "app",
  "components",
  "containers",
  "layouts",
  "providers",
  "hooks",
  "actions",
];

export { NEXT_NOT_PURE, NEXT_PURE, NEXT_UI };
