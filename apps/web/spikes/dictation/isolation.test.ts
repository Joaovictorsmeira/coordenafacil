import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, it } from "vitest";

it("keeps the development benchmark out of application imports and entry points", async () => {
  const root = fileURLToPath(new URL("../../", import.meta.url));
  const hits: string[] = [];
  async function visit(folder: string) {
    for (const entry of await readdir(folder, { withFileTypes: true })) {
      const path = join(folder, entry.name);
      if (entry.isDirectory()) await visit(path);
      else if (/\.(ts|tsx)$/.test(path) && !path.includes(".test.")) {
        const source = await readFile(path, "utf8");
        if (
          /\b(?:import|export)\s[^;]*["'][^"']*(?:spikes\/dictation|@huggingface\/transformers)[^"']*["']/s.test(
            source,
          )
        )
          hits.push(path);
      }
    }
  }
  await visit(join(root, "src"));
  expect(hits).toEqual([]);
  expect(await readFile(join(root, "index.html"), "utf8")).not.toContain("spikes/dictation");
});
