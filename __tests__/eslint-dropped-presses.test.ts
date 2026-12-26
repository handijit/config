import { RuleTester } from "eslint";
import tseslint from "typescript-eslint";
import { describe, expect, it, test } from "vitest";

import { app, library, pressedWork, reactNative } from "../lib/eslint";
import noDroppedPress from "../lib/eslint/dropped-presses";
import { fixture, lintText } from "./helpers/lint.helper";

RuleTester.describe = describe;
RuleTester.it = it;

const languageOptions = {
  parser: tseslint.parser as never,
  parserOptions: { ecmaFeatures: { jsx: true } },
};
const tester = new RuleTester({ languageOptions });
const dropped = (press: string) => ({ messageId: "dropped", data: { press } });

tester.run("no-dropped-press", noDroppedPress, {
  valid: [
    "const A = () => <WriteButton onClick={() => save()} />;",
    "const A = () => <WriteButton onClick={save} />;",
    "const A = () => <Button onClick={() => void 0} />;",
    "const A = () => <Button onClick />;",
    'const A = () => <Button onClick="x" />;',
    // The button says it itself.
    "const A = (p) => <Button {...p} isLoading={isBusy} onClick={() => void save()} />;",
    "const step = { label, isLoading, onClick: () => void save() };",
    "const { isWorking, start } = useWorking(); const a = { label, onSelect: () => void start(id, save) };",
    "const give = (work) => { setBusy(true); void work().catch(say).finally(() => setBusy(false)); }; const a = { label, onSelect: () => give(print) };",
    // Not a press: a field, a key, the page's own form.
    "const A = () => <Switch onChange={() => void save()} />;",
    "const A = () => <form onSubmit={() => void save()} />;",
    'const keys = [{ shortcut: "F2", label, run: () => void save() }];',
    "const task = { run: () => void save() };",
    "const { onClick } = props; const { onSelect: pick } = props;",
    "const a = { [key]: () => void save(), ...rest, onClick };",
    // The notice closes at the press.
    "toast.success(text, { action: { label, onClick: () => void undo() } });",
    "toast(text, { ...(step === null ? {} : { action: { label, onClick: () => void undo() } }) });",
    // What the handler only hands on, or cannot be followed.
    "const A = () => <Button onClick={() => later(() => void save())} />;",
    "let pay; const A = () => <Button onClick={pay} />;",
    "const { pay } = kit; const A = () => <Button onClick={pay} />;",
    "const A = () => <Button onClick={props.pay} />;",
    "const A = () => <Button onClick={make(save)} />;",
    "const turn = () => { turn(); }; const A = () => <Button onClick={turn} />;",
    "const pay = () => void save();",
  ],
  invalid: [
    {
      code: "const A = () => <Button onClick={() => void save()}>Kaydet</Button>;",
      errors: [dropped("onClick")],
    },
    {
      code: "const A = () => <Button onClick={() => { close(); void api?.save(); }} />;",
      errors: [dropped("onClick")],
    },
    {
      code: "const A = () => <Button onClick={function () { if (ok) void save(); }} />;",
      errors: [dropped("onClick")],
    },
    {
      // Another button's isLoading hides nothing.
      code: "const A = () => <><Button isLoading onClick={() => void a()} /><Button onClick={() => void b()} /></>;",
      errors: [dropped("onClick")],
    },
    {
      code: "const actions = [{ id, label, onSelect: () => void print(slip) }];",
      errors: [dropped("onSelect")],
    },
    {
      code: "const A = () => <StatementTable onPrint={() => void print()} onExport={() => void excel()} />;",
      errors: [dropped("onPrint"), dropped("onExport")],
    },
    {
      code: "const A = () => <DataTable onRowActivate={(row) => void print(row)} />;",
      errors: [dropped("onRowActivate")],
    },
    {
      code: "const row = { document: { label, onOpen: () => void print(slip) } };",
      errors: [dropped("onOpen")],
    },
    {
      code: "const action = { label, run: () => void issue() };",
      errors: [dropped("run")],
    },
    {
      // A page's row action is not a notice's.
      code: "const row = { action: { label, onClick: () => void done() } };",
      errors: [dropped("onClick")],
    },
    {
      code: "show(text, { action: { label, onClick: () => void done() } });",
      errors: [dropped("onClick")],
    },
    {
      // Written apart, and said once however many buttons have it.
      code: "const pay = (): void => void act(); const A = () => <><Button onClick={pay} /><Button onClick={() => pay()} /></>;",
      errors: [dropped("onClick")],
    },
    {
      code: "const A = () => { const pay = useCallback(() => { void act(); }, []); return <Button onClick={pay} />; };",
      errors: [dropped("onClick")],
    },
    {
      code: "const pay = React.useCallback(() => void act().then(say), []); const a = { label, onClick: pay };",
      errors: [dropped("onClick")],
    },
    {
      code: "const a = { label, onClick: () => void make(id)() };",
      errors: [dropped("onClick")],
    },
    {
      code: "function pay() { void act(); } const a = { label, onClick: pay };",
      errors: [dropped("onClick")],
    },
    {
      code: "const { start } = useTimer(); const a = { label, onClick: () => void start() };",
      errors: [dropped("onClick")],
    },
    {
      code: "const start = first; const a = { label, onClick: () => void start() };",
      errors: [dropped("onClick")],
    },
  ],
});

describe("where the rule is on", () => {
  const code =
    'export const A = () => <Button type="button" onClick={() => void save()} />;\n';
  const names = (configs: { name?: string }[]) =>
    configs.map(({ name }) => name);
  const lint = (text: string) =>
    lintText(
      [{ files: ["**/*.tsx"], languageOptions }, ...pressedWork()],
      fixture("next-app"),
      "src/a.tsx",
      text
    );

  test("a library's React files and an app's renderer, not React Native", () => {
    const rootDir = fixture("next-app");
    const own = "handijit/pressed-work";
    expect(
      names(library({ rootDir, react: ["lib/react/**/*.tsx"] } as never))
    ).toContain(own);
    expect(names(library({ rootDir } as never))).not.toContain(own);
    expect(names(app({ rootDir } as never))).toContain(own);
    expect(names(reactNative({ rootDir, project: false }))).not.toContain(own);
  });

  test("the building block reports, and a line is excused only with its reason", async () => {
    const off = "// eslint-disable-next-line handijit/no-dropped-press";
    const rule = "handijit/no-dropped-press";
    expect(await lint(code)).toEqual([rule]);
    expect(await lint(`${off} -- each press adds one\n${code}`)).toEqual([]);
    expect(await lint(`${off}\n${code}`)).toEqual([rule]);
    // Another rule's comment is not this one's: ESLint alone says that it is unused.
    expect(await lint("// eslint-disable-next-line no-console\n")).toEqual([
      null,
    ]);
  });
});
