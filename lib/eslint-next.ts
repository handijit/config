// `@handijitcom/config/eslint/next`: the Next.js app preset (1.4). An entry of its own because it
// imports eslint-config-next, an optional peer a package or an Electron program never installs.
import nextApp from "./eslint/next-app";
import type { NextAppOptions, NextOrderGroup } from "./eslint/next-app";

export { nextApp };
export type { NextAppOptions, NextOrderGroup };
