import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, describe, expect, test, vi } from "vitest";

import { pinnedSpecs, smokeInstall } from "../lib/smoke-install";

const LOCK = {
  packages: {
    "": { version: "3.0.0" },
    "node_modules/react": { version: "19.2.1" },
    "node_modules/@handijitcom/ui": { version: "4.3.0" },
  },
};

const folders: string[] = [];
afterEach(() => {
  for (const folder of folders.splice(0))
    rmSync(folder, { recursive: true, force: true });
});

const root = (): string => {
  const folder = mkdtempSync(join(tmpdir(), "smoke-install-"));
  folders.push(folder);
  writeFileSync(join(folder, "package-lock.json"), JSON.stringify(LOCK));
  return folder;
};

describe("pinnedSpecs", () => {
  test("should pin each name to the lockfile's exact version", () => {
    expect(pinnedSpecs(LOCK, ["react", "@handijitcom/ui"])).toEqual([
      "react@19.2.1",
      "@handijitcom/ui@4.3.0",
    ]);
  });

  test("should refuse a name the lockfile does not hold", () => {
    expect(() => pinnedSpecs(LOCK, ["zod"])).toThrow(/zod is not in/);
    expect(() => pinnedSpecs({}, ["react"])).toThrow(/react is not in/);
  });
});

describe("smokeInstall", () => {
  test("should install the tarball and the pinned peers into the scratch project", () => {
    const run = vi.fn(() => ({ status: 0 }));
    const from = root();
    smokeInstall(
      { root: from, into: "/scratch", names: ["react"], extra: ["/t.tgz"] },
      run
    );
    expect(run).toHaveBeenCalledWith(
      "npm",
      [
        "install",
        "--ignore-scripts",
        "--no-audit",
        "--no-fund",
        "--loglevel=error",
        "/t.tgz",
        "react@19.2.1",
      ],
      { cwd: "/scratch", stdio: "inherit" }
    );
    smokeInstall({ root: from, into: "/scratch", names: ["react"] }, run);
    expect(run).toHaveBeenLastCalledWith(
      "npm",
      expect.not.arrayContaining(["/t.tgz"]),
      expect.anything()
    );
  });

  test("should fail when npm fails", () => {
    expect(() =>
      smokeInstall(
        { root: root(), into: "/scratch", names: ["react"] },
        () => ({
          status: 1,
        })
      )
    ).toThrow(/ended with 1/);
  });

  test("should run npm by default (no peers: an empty install in a scratch folder)", () => {
    const into = root();
    writeFileSync(
      join(into, "package.json"),
      '{"name":"scratch","private":true}'
    );
    expect(() => smokeInstall({ root: into, into, names: [] })).not.toThrow();
  });
});
