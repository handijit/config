import { isAbsolute } from "node:path";

import typescript from "@rollup/plugin-typescript";
import { dts } from "rollup-plugin-dts";

// One build per entry, no shared chunks: each published file stands alone. `vitest.mjs` finds
// `vitest-setup.mjs` and `vitest-coverage.mjs` next to it at run time.
const ENTRIES = {
  eslint: "./lib/eslint.ts",
  prettier: "./lib/prettier.ts",
  "prettier-app": "./lib/prettier-app.ts",
  vitest: "./lib/vitest.ts",
  "vitest-setup": "./lib/vitest-setup.ts",
  "dependency-cruiser": "./lib/dependency-cruiser.ts",
  // The Next.js app preset (1.4): its own entry, since it imports the optional eslint-config-next.
  "eslint-next": "./lib/eslint-next.ts",
  // A smoke test's peers at the lockfile's versions (1.1, `handijit-smoke-install`).
  "smoke-install": "./lib/smoke-install.ts",
};

// Files Vitest loads by path from `vitest.mjs`, not entries: built next to it, no declarations.
const INTERNAL = {
  "vitest-coverage": "./lib/vitest-coverage.ts",
};

// Every bare import (the plugins this package depends on, its peers, `node:*`) stays an import.
const external = (id) =>
  !id.startsWith(".") && !id.startsWith("\0") && !isAbsolute(id);

const javascript = (name, input) => ({
  input,
  external,
  output: {
    file: `./build/${name}.mjs`,
    format: "es",
    sourcemap: true,
  },
  // TypeScript alone compiles to the tsconfig target; no Babel anywhere.
  plugins: [typescript({ tsconfig: "./tsconfig.json" })],
});

export default [
  ...Object.entries(ENTRIES).flatMap(([name, input]) => [
    javascript(name, input),
    {
      // ESM only (section 7): one declaration file per entry, as `.d.mts`.
      input,
      external,
      output: { file: `./build/${name}.d.mts`, format: "es" },
      plugins: [dts({ tsconfig: "./tsconfig.json" })],
    },
  ]),
  ...Object.entries(INTERNAL).map(([name, input]) => javascript(name, input)),
];
