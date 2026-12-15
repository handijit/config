import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";

/** The part of an npm lockfile (v3) the pins are read from. */
type Lockfile = {
  readonly packages?: Readonly<Record<string, { readonly version?: string }>>;
};

/**
 * The exact versions a package's lockfile resolved for `names` ("react@19.2.1"): a smoke test
 * installs what the package was verified with, never a range, so it does not fail while npm still
 * serves a version just published elsewhere. Throws for a name the lockfile does not hold.
 */
const pinnedSpecs = (lock: Lockfile, names: readonly string[]): string[] =>
  names.map((name) => {
    const version = lock.packages?.[`node_modules/${name}`]?.version;
    if (version === undefined)
      throw new Error(
        `smoke-install: ${name} is not in the package's lockfile; add it to devDependencies`
      );
    return `${name}@${version}`;
  });

/** What `smokeInstall` runs a command with (node's `spawnSync`, replaced in a test). */
type Run = (
  command: string,
  args: readonly string[],
  options: { readonly cwd: string; readonly stdio: "inherit" }
) => { readonly status: number | null };

/**
 * Installs `names` into the scratch project `into` at the versions `root`'s lockfile holds
 * (`npm install --ignore-scripts` with exact specs). The tarball under test is passed among
 * `extra` as is.
 */
const smokeInstall = (
  {
    root,
    into,
    names,
    extra = [],
  }: {
    readonly root: string;
    readonly into: string;
    readonly names: readonly string[];
    readonly extra?: readonly string[];
  },
  run: Run = (command, args, options) =>
    spawnSync(command, [...args], {
      ...options,
      shell: process.platform === "win32",
    })
): void => {
  const lock = JSON.parse(
    readFileSync(join(root, "package-lock.json"), "utf8")
  ) as Lockfile;
  const result = run(
    "npm",
    [
      "install",
      "--ignore-scripts",
      "--no-audit",
      "--no-fund",
      "--loglevel=error",
      ...extra,
      ...pinnedSpecs(lock, names),
    ],
    { cwd: into, stdio: "inherit" }
  );
  if (result.status !== 0)
    throw new Error(
      `smoke-install: npm install ended with ${String(result.status)}`
    );
};

export type { Lockfile, Run };
export { pinnedSpecs, smokeInstall };
