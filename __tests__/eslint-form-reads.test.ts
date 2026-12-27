import { RuleTester } from "eslint";
import tseslint from "typescript-eslint";
import { describe, expect, it, test } from "vitest";

import { app, formReads, library, reactNative } from "../lib/eslint";
import formWaitsForItsReads from "../lib/eslint/form-reads";
import { fixture, lintText } from "./helpers/lint.helper";

RuleTester.describe = describe;
RuleTester.it = it;

const languageOptions = {
  parser: tseslint.parser as never,
  parserOptions: { ecmaFeatures: { jsx: true } },
};
const tester = new RuleTester({ languageOptions });
const unread = (line = 1) => ({ messageId: "unread", line });
/** A component with these statements, answering this. */
const component = (body: string, drawn: string): string =>
  `const A = (p) => { ${body} return ${drawn}; };`;

tester.run("form-waits-for-its-reads", formWaitsForItsReads, {
  valid: [
    component(
      "const plan = useLoad(read, [id]);",
      "<WriteFormDialog reads={[plan]} />"
    ),
    component(
      "const plan = useLoad<Plan>(read, []) as Load<Plan>; const b = kit.useLoad(read, []);",
      "<><h1 /><WriteFormDialog reads={[plan, ...(isOn ? [b] : [])]}><input /></WriteFormDialog></>"
    ),
    // The list written apart, kept in an object, given in a spread or made on the spot.
    component(
      "const plan = useLoad(read, []); const reads = useMemo(() => [plan], [plan]);",
      "<WriteFormDialog reads={reads} />"
    ),
    component(
      "const kit = { plan: useLoad(read, []) };",
      "<WriteFormDialog reads={[kit.plan]} />"
    ),
    component(
      "const plan = useLoad(read, []);",
      "<WriteFormDialog {...p} {...(isOn ? { reads: [plan], size } : {})} />"
    ),
    component("", "<WriteFormDialog reads={[useLoad(read, [])]} />"),
    component(
      "const { error, isLoading, reload } = useLoad(read, []);",
      "<WriteFormDialog reads={[{ error, isLoading, reload }]} />"
    ),
    // A name that is not a variable's, one without a value and one that names itself.
    component(
      "let late; const own = [own]; const plan = useLoad(read, []);",
      "<WriteFormDialog reads={[plan, late, own, p.more, outside]} />"
    ),
    // One of two dialogs is enough.
    component(
      "const plan = useLoad(read, []);",
      "isNew ? <WriteFormDialog /> : <WriteFormDialog reads={[plan]} />"
    ),
    // The other forms, and a wizard's steps: written in place, apart, or one by one.
    component(
      "const plan = useLoad(read, []);",
      "<NewRecordPage reads={[plan]} />"
    ),
    component(
      "const plan = useLoad(read, []); const car = useLoad(read, []);",
      "<Wizard reads={[plan]} steps={[{ id: 'car', reads: [car] }, { id: 'end' }]} />"
    ),
    component(
      "const car = useLoad(read, []); const first = { id: 'car', reads: [car] }; const steps = useMemo(() => [first], []);",
      "<Wizard steps={steps} />"
    ),
    component(
      "const files = useLoad(read, []);",
      "<Wizard isWrite={false} steps={[{ id: 'file' }]} />"
    ),
    // It writes nothing.
    component(
      "const forms = useLoad(read, []);",
      "<WriteFormDialog isWrite={false} />"
    ),
    // No form, or another component's.
    component("const rows = useLoad(read, []);", "<Table rows={rows.data} />"),
    "const Page = () => { const rows = useLoad(read, []); return <Edit rows={rows} />; }; const Edit = () => <WriteFormDialog />;",
    "const usePlan = () => useLoad(read, []); const A = () => { const plan = usePlan(); return <WriteFormDialog />; };",
    "const plan = useLoad(read, []); const dialog = <WriteFormDialog />;",
  ],
  invalid: [
    {
      code: component(
        "const cars = useLoad(read, [kind]);",
        "<NewRecordPage onSave={() => save(cars.data)} />"
      ),
      errors: [
        {
          message: /`reads` of the component's `NewRecordPage`/u as never,
          line: 1,
        },
      ],
    },
    {
      // Only what a step names as `reads` counts, not what it draws.
      code: component(
        "const cars = useLoad(read, [kind]);\nconst fee = useLoad(read, []);",
        "<Wizard steps={[{ id: 'car', reads: [fee], render: () => cars.data }]} />"
      ),
      errors: [unread(1)],
    },
    {
      // The finish writes nothing, a step does.
      code: component(
        "const cars = useLoad(read, []);",
        "<Wizard isWrite={false} steps={[{ id: 'car', isWrite: true }]} />"
      ),
      errors: [unread()],
    },
    {
      code: component(
        "const plan = useLoad(read, [id]);",
        "<WriteFormDialog onSubmit={() => save(plan.data)} />"
      ),
      errors: [unread()],
    },
    {
      code: component(
        "const plan = useLoad(read, []);\nconst kits = useLoad(read, []);",
        "<WriteFormDialog reads={[plan]} />"
      ),
      errors: [unread(2)],
    },
    {
      // A read made from another one stands for itself alone.
      code: component(
        "const plan = useLoad(read, []);\nconst fee = useLoad(() => price(plan.data), [plan.data]);",
        "<WriteFormDialog reads={[fee]} />"
      ),
      errors: [unread(1)],
    },
    {
      code: component(
        "const { data } = useLoad(read, []);",
        "<WriteFormDialog isWrite reads={[]} />"
      ),
      errors: [unread()],
    },
    {
      // Only a written `false` says that nothing is written.
      code: component(
        "const plan = useLoad(read, []);",
        "<WriteFormDialog isWrite={p.isWrite} {...{ size: 1 }} />"
      ),
      errors: [unread()],
    },
    {
      // Drawn by a function of the component's own.
      code: "function A() { const plan = useLoad(read, []); const form = () => <WriteFormDialog />; return form(); }",
      errors: [unread()],
    },
    {
      // Another variable of the same name is not the read.
      code: component(
        "const plan = useLoad(read, []); const form = (plan) => <WriteFormDialog reads={[plan]} />;",
        "form(1)"
      ),
      errors: [unread()],
    },
    {
      code: component("useLoad(read, []);", "<WriteFormDialog />"),
      errors: [unread()],
    },
  ],
});

describe("where the rule is on", () => {
  const code =
    "export const A = () => {\n  const plan = useLoad(read, []);\n  return <WriteFormDialog />;\n};\n";
  const names = (configs: { name?: string }[]) =>
    configs.map(({ name }) => name);
  const lint = (text: string) =>
    lintText(
      [{ files: ["**/*.tsx"], languageOptions }, ...formReads()],
      fixture("next-app"),
      "src/a.tsx",
      text
    );

  test("a library's React files and an app's renderer, not React Native", () => {
    const rootDir = fixture("next-app");
    const own = "handijit/form-reads";
    expect(
      names(library({ rootDir, react: ["lib/react/**/*.tsx"] } as never))
    ).toContain(own);
    expect(names(library({ rootDir } as never))).not.toContain(own);
    expect(names(app({ rootDir } as never))).toContain(own);
    expect(names(reactNative({ rootDir, project: false }))).not.toContain(own);
  });

  test("the building block reports, and a line is excused only with its reason", async () => {
    const rule = "handijit/form-waits-for-its-reads";
    const off = (reason: string) =>
      code.replace(
        "  const plan",
        `  // eslint-disable-next-line ${rule}${reason}\n  const plan`
      );
    expect(await lint(code)).toEqual([rule]);
    expect(await lint(off(" -- only the title's count"))).toEqual([]);
    expect(await lint(off(""))).toEqual([rule]);
  });
});
