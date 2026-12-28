import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const workflow = readFileSync(new URL("../../.github/workflows/ci.yml", import.meta.url), "utf8");
const jobs = new Map(
  workflow
    .slice(workflow.indexOf("\njobs:\n"))
    .split(/^ {2}(?=[\w-]+:$)/m)
    .slice(1)
    .map((job) => [job.slice(0, job.indexOf(":")), job]),
);
const deploy = jobs.get("deploy");

test("the deploy is the last job, waits on every other and runs on main alone", () => {
  const others = [...jobs.keys()].slice(0, -1);
  assert.equal([...jobs.keys()].at(-1), "deploy");
  const needs = deploy.match(/^ {4}needs: \[(.+)\]$/m)[1].split(/,\s*/);
  assert.deepEqual(needs.toSorted(), others.toSorted());
  assert.match(deploy, /^ {4}if: github\.ref == 'refs\/heads\/main'$/m);
});

test("the site is uploaded once, in a job of its own, so a deploy run again uploads nothing", () => {
  const uploads = [...jobs].filter(([, job]) => job.includes("actions/upload-pages-artifact@"));
  assert.deepEqual(
    uploads.map(([name]) => name),
    ["upload"],
  );
  assert.match(jobs.get("upload"), /^ {10}path: "public"$/m);
});

test("every job is bounded in time, and only the deploy may do more than read", () => {
  for (const [name, job] of jobs) {
    assert.match(job, /^ {4}timeout-minutes: [1-9]\d*$/m, `${name} has no bound`);
    if (name !== "deploy") assert.doesNotMatch(job, /: write$/m, `${name} may write`);
  }
  assert.match(workflow, /^permissions:\n {2}contents: read$/m);
});
