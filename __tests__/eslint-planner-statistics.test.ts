import { RuleTester } from "eslint";
import { describe, expect, it, test } from "vitest";

import { app, library, plannerStatistics } from "../lib/eslint";
import noPlannerStatistics from "../lib/eslint/planner-statistics";
import { fixture } from "./helpers/lint.helper";

RuleTester.describe = describe;
RuleTester.it = it;

const errors = [{ messageId: "statistics" }];

new RuleTester().run("no-planner-statistics", noPlannerStatistics, {
  valid: [
    'db.exec("COMMIT; PRAGMA wal_checkpoint(TRUNCATE)");',
    'db.prepare("SELECT * FROM lab_analyze WHERE id = ?");',
    'say("Never ANALYZE a program\'s file");',
    "const optimize = 400;",
    "// db.exec('ANALYZE')",
  ],
  invalid: [
    { code: 'db.exec("ANALYZE");', errors },
    // A volume test of the lots: the screen took two minutes in the program and passed here.
    { code: 'db.exec("COMMIT; ANALYZE");', errors },
    {
      code: "db.exec(`INSERT INTO a VALUES (${id});\n  analyze main.a;`);",
      errors,
    },
    { code: 'db.exec("PRAGMA optimize");', errors },
    { code: 'db.exec("PRAGMA main.optimize=0x10002");', errors },
  ],
});

describe("where the rule is on", () => {
  const filesOf = (configs: { name?: string; files?: unknown }[]) =>
    configs.find(({ name }) => name === "handijit/planner-statistics")?.files;

  test("a library's source and tests, and all of an app's TypeScript", () => {
    const rootDir = fixture("next-app");
    expect(filesOf(library({ rootDir }))).toEqual([
      "lib/**/*.{ts,tsx}",
      "__tests__/**/*.{ts,tsx}",
    ]);
    expect(filesOf(app({ rootDir }))).toEqual(filesOf(plannerStatistics()));
  });
});
