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
const graph = new Map();
let relativeImports = 0;
for (const file of files) {
  const source = await readFile(file, "utf8");
  const dependencies = [];
  for (const match of source.matchAll(/(?:import|export)\s+(?:[\s\S]*?\s+from\s+)?["']([^"']+)["']/g)) {
    const specifier = match[1];
    if (!specifier.startsWith(".")) continue;
    relativeImports++;
    const target = path.resolve(path.dirname(file), specifier);
    dependencies.push(target);
    try {
      const info = await stat(target);
      assert.ok(info.isFile(), `Import does not resolve to a file: ${path.relative(root,file)} -> ${specifier}`);
    } catch {
      missing.push(`${path.relative(root,file)} -> ${specifier}`);
    }
  }
  graph.set(file, dependencies);
}
assert.ok(relativeImports > 0, "No relative module imports were inspected");
assert.deepEqual(missing, [], "Broken relative imports detected");

const state = new Map();
const stack = [];
const cycles = [];
function visit(file) {
  const current = state.get(file) || 0;
  if (current === 2) return;
  if (current === 1) {
    const start = stack.indexOf(file);
    cycles.push([...stack.slice(start), file].map(item => path.relative(root, item)).join(" -> "));
    return;
  }
  state.set(file, 1);
  stack.push(file);
  for (const dependency of graph.get(file) || []) visit(dependency);
  stack.pop();
  state.set(file, 2);
}
for (const file of files) visit(file);
assert.deepEqual(cycles, [], "Circular source-module dependencies detected");
console.log(`Validated ${relativeImports} relative imports across ${files.length} source modules; no dependency cycles.`);
