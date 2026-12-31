import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...await walk(full));
    else if (entry.isFile() && /\.m?js$/.test(entry.name)) files.push(full);
  }
  return files;
}
const files = await walk(path.join(root, "src"));
assert.ok(files.length > 0, "No JavaScript source modules were discovered");
const missing = [];
let relativeImports = 0;
for (const file of files) {
  const source = await readFile(file, "utf8");
  for (const match of source.matchAll(/(?:import|export)\s+(?:[\s\S]*?\s+from\s+)?["']([^"']+)["']/g)) {
    const specifier = match[1];
    if (!specifier.startsWith(".")) continue;
    relativeImports++;
    const target = path.resolve(path.dirname(file), specifier);
    try {
      const info = await stat(target);
      assert.ok(info.isFile(), `Import does not resolve to a file: ${path.relative(root,file)} -> ${specifier}`);
    } catch {
      missing.push(`${path.relative(root,file)} -> ${specifier}`);
    }
  }
}
assert.ok(relativeImports > 0, "No relative module imports were inspected");
assert.deepEqual(missing, [], "Broken relative imports detected");
console.log(`Validated relative imports in ${files.length} source modules.`);
