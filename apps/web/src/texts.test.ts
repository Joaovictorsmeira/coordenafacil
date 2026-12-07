import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { expect, it } from "vitest";

it("keeps visible JSX text and labels in the Portuguese dictionary", async () => {
  const violations: string[] = [];
  async function visitDirectory(directory: string) {
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      const path = join(directory, entry.name);
      if (entry.isDirectory()) {
        await visitDirectory(path);
        continue;
      }
      if (!entry.name.endsWith(".tsx") || entry.name.includes(".test.")) continue;
      const source = ts.createSourceFile(
        path,
        await readFile(path, "utf8"),
        ts.ScriptTarget.Latest,
        true,
        ts.ScriptKind.TSX,
      );
      function visit(node: ts.Node) {
        if (ts.isJsxText(node) && /\p{L}/u.test(node.text.trim())) violations.push(path);
        if (
          ts.isJsxAttribute(node) &&
          [
            "label",
            "legend",
            "placeholder",
            "title",
            "alt",
            "aria-label",
            "confirmLabel",
            "children",
          ].includes(node.name.getText(source)) &&
          node.initializer &&
          ts.isStringLiteral(node.initializer) &&
          /\p{L}/u.test(node.initializer.text)
        )
          violations.push(path);
        if (
          ts.isJsxExpression(node) &&
          node.expression &&
          (ts.isStringLiteral(node.expression) ||
            ts.isNoSubstitutionTemplateLiteral(node.expression)) &&
          /\p{L}/u.test(node.expression.text)
        )
          violations.push(path);
        ts.forEachChild(node, visit);
      }
      visit(source);
    }
  }
  await visitDirectory(fileURLToPath(new URL("./", import.meta.url)));
  expect(violations).toEqual([]);
});
