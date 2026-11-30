import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const pages = [
  ["index.html", [400, 600, 650, 700]],
  ["terms/index.html", [400, 700]],
  ["privacy/index.html", [400, 700]],
];

test("页面只加载 MiSans 实际使用的字重", async () => {
  for (const [page, fontWeights] of pages) {
    const html = await readFile(
      new URL(`../public/${page}`, import.meta.url),
      "utf8",
    );
    assert.doesNotMatch(html, /font\/misans\/misans\.css/);
    const actualWeights = [...html.matchAll(/misans\/(\d+)\.css/g)].map(
      ([, weight]) => Number(weight),
    );
    assert.deepEqual(actualWeights, fontWeights);
  }
});
