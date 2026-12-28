import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { platforms, search, sort } from "../../public/js/catalog.js";

const { maps } = JSON.parse(
  readFileSync(new URL("../../public/catalog.json", import.meta.url), "utf8"),
);
const STATUSES = ["live", "in-progress", "draft", "planned"];

test("every map in the catalog holds what the page and its readers need", () => {
  const ids = maps.map((map) => map.id);
  assert.equal(new Set(ids).size, ids.length, "an id is given once");
  for (const map of maps) {
    for (const key of ["id", "name", "franchise", "blurb"])
      assert.ok(map[key], `${map.id} has no ${key}`);
    assert.ok(["atlas", "external"].includes(map.hosting), `${map.id}: ${map.hosting}`);
    assert.match(map.started, /^\d{4}-\d{2}-\d{2}$/, map.id);
    if (map.status !== "planned") assert.equal(new URL(map.url).protocol, "https:");
    assert.ok(STATUSES.includes(map.status), `${map.id}: ${map.status}`);
    for (const { id, name, platform, status } of map.games) {
      assert.ok(id && name && platform, `${map.id}: a game wants its id, name and platform`);
      assert.ok([...STATUSES, "complete"].includes(status), `${id}: ${status}`);
    }
  }
});

test("the cards run most finished first, then oldest first", () => {
  const map = (name, status, started) => ({ name, status, started });
  const shuffled = [
    map("a", "planned", "2020-01-01"),
    map("b", "live", "2022-01-01"),
    map("c", "live", "2021-01-01"),
    map("d", "draft", "2019-01-01"),
  ];
  assert.deepEqual(
    sort(shuffled).map(({ name }) => name),
    ["c", "b", "d", "a"],
  );
});

test("each term of a search narrows it", () => {
  assert.equal(search(maps, " ").length, maps.length);
  for (const map of maps) {
    const [platform] = platforms(map);
    const found = search(maps, `${platform} ${map.name}`.toUpperCase());
    assert.deepEqual(found, [map]);
  }
  assert.deepEqual(search(maps, "no such map"), []);
});
