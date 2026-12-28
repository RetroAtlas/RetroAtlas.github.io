import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, globSync, readFileSync } from "node:fs";
import { dirname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const site = fileURLToPath(new URL("../../public/", import.meta.url));
const read = (path) => readFileSync(join(site, path), "utf8");
const modules = globSync("js/**/*.js", { cwd: site });
const imports = new Map(
  modules.map((path) => [
    path,
    [...read(path).matchAll(/^import\s(?:[^"']*?from\s)?["'](\.[^"']+)["']/gms)].map((found) =>
      normalize(join(dirname(path), found[1])),
    ),
  ]),
);

test("the page's imports resolve, run one way and are all reached from the boot", () => {
  const done = new Set();
  const visit = (path, trail) => {
    assert.ok(!trail.includes(path), `a cycle: ${[...trail, path].join(" > ")}`);
    if (done.has(path)) return;
    assert.ok(imports.has(path), `${trail.at(-1)} imports ${path}, which is not there`);
    for (const next of imports.get(path)) visit(next, [...trail, path]);
    done.add(path);
  };
  visit("js/main.js", []);
  assert.deepEqual([...done].toSorted(), modules.toSorted());
});

test("every name a module imports is one its source exports", () => {
  const missing = [];
  for (const path of modules)
    for (const [, names, from] of read(path).matchAll(
      /^import\s*\{([^}]*)\}\s*from\s*["'](\.[^"']+)["']/gm,
    )) {
      const source = read(join(dirname(path), from));
      for (const name of names.split(",").map((part) => part.trim().split(/\s+as\s+/)[0]))
        if (
          name &&
          !new RegExp(
            `^export (?:async )?(?:const|let|function\\*?|class) ${name.replace("$", "\\$")}(?![\\w$])`,
            "m",
          ).test(source)
        )
          missing.push(`${path}: ${name} from ${from}`);
    }
  assert.deepEqual(missing, []);
});

test("every file the page links is served", () => {
  const linked = [
    ...read("index.html").matchAll(/\b(?:href|src)="(?!https?:|mailto:|#|data:)([^"?#]+)/g),
  ];
  assert.ok(linked.length > 0);
  for (const [, path] of linked) assert.ok(existsSync(join(site, path)), `${path} is not there`);
});

test("no address stands whole in the source, out of reach of scrapers", () => {
  for (const path of ["index.html", ...modules])
    assert.doesNotMatch(read(path), /[\w.+-]+@[\w-]+\.[a-z]{2,}/i, path);
});
