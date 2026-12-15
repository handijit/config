#!/usr/bin/env node
// A package's smoke test installs its peers at the versions its lockfile holds (NPM_PACKAGE.md):
//   handijit-smoke-install <package root> [--tarball <file>] <name> [<name> …]
// run in the scratch project the smoke test made.
import { smokeInstall } from "../build/smoke-install.mjs";

const [root, ...rest] = process.argv.slice(2);
const extra = [];
const names = [];
for (let index = 0; index < rest.length; index += 1) {
  if (rest[index] === "--tarball") {
    extra.push(rest[index + 1]);
    index += 1;
  } else names.push(rest[index]);
}
if (root === undefined || names.length === 0) {
  console.error(
    "usage: handijit-smoke-install <package root> [--tarball <file>] <name> [<name> …]"
  );
  process.exit(2);
}
try {
  smokeInstall({ root, into: process.cwd(), names, extra });
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
}
