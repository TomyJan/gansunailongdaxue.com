import assert from "node:assert/strict";
import { cp, mkdtemp, readFile, rm, symlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { execFileSync } from "node:child_process";
import { renderDiscovery, renderPage } from "../scripts/site-config.mjs";
import { fileURLToPath } from "node:url";

const root = new URL("../", import.meta.url);
const commit = "1234567890abcdef1234567890abcdef12345678";

test("发现文件使用正式站点地址并列出真实公开页面", () => {
  const files = renderDiscovery({}, commit);
  assert.match(files["robots.txt"], /^User-agent: \*/m);
  assert.match(files["robots.txt"], /^User-agent: Bingbot\nAllow: \/$/m);
  assert.match(files["robots.txt"], /^User-agent: Google-Extended\nAllow: \/$/m);
  assert.match(files["robots.txt"], /^User-agent: OAI-SearchBot\nAllow: \/$/m);
  assert.match(files["robots.txt"], /^User-agent: GPTBot\nAllow: \/$/m);
  assert.match(files["robots.txt"], /^User-agent: ClaudeBot\nAllow: \/$/m);
  assert.match(files["robots.txt"], /^Sitemap: https:\/\/xn--psszg58cy52cu6lj57b\.com\/sitemap\.xml$/m);
  assert.match(files["sitemap.xml"], /<loc>https:\/\/xn--psszg58cy52cu6lj57b\.com\/<\/loc>/);
  assert.match(files["sitemap.xml"], /<loc>https:\/\/xn--psszg58cy52cu6lj57b\.com\/terms\/<\/loc>/);
  assert.match(files["sitemap.xml"], /<loc>https:\/\/xn--psszg58cy52cu6lj57b\.com\/privacy\/<\/loc>/);
  assert.match(files["llms.txt"], /^# 甘肃奶龙大学$/m);
  assert.match(files["llms.txt"], /\[首页\]\(https:\/\/xn--psszg58cy52cu6lj57b\.com\/\)/);
  assert.match(files["llms.txt"], /\[隐私政策\]\(https:\/\/xn--psszg58cy52cu6lj57b\.com\/privacy\/\)/);
  const sitemapURLs = [...files["sitemap.xml"].matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, url]) => url);
  const llmsPageURLs = [...files["llms.txt"].matchAll(/\]\((https:\/\/xn--psszg58cy52cu6lj57b\.com\/(?:|terms\/|privacy\/))\)/g)].map(([, url]) => url);
  assert.deepEqual(new Set(llmsPageURLs), new Set(sitemapURLs));
});

test("发现文件可以独立切换站点地址且不泄露构建或运行时秘密", () => {
  const files = renderDiscovery(
    { SITE_URL: "https://frog.example/", SITE_NAME: "甘肃奶蛙大学" },
    commit,
  );
  for (const content of Object.values(files)) {
    assert.ok(content.includes("https://frog.example/"));
    assert.ok(!content.includes(commit));
    assert.ok(!content.includes("UMAMI_SHARE_URL"));
  }
  assert.match(files["llms.txt"], /^# 甘肃奶蛙大学$/m);
});

test("正式页面 canonical 与路由一致，首页 JSON-LD 与可见站点名称一致", async () => {
  const siteName = "奶蛙 <大学>";
  for (const [path, expected] of [
    ["index.html", "https://xn--psszg58cy52cu6lj57b.com/"],
    ["terms/index.html", "https://xn--psszg58cy52cu6lj57b.com/terms/"],
    ["privacy/index.html", "https://xn--psszg58cy52cu6lj57b.com/privacy/"],
  ]) {
    const source = await readFile(new URL(`../public/${path}`, import.meta.url), "utf8");
    const html = renderPage(source, { SITE_NAME: siteName }, commit, {}, path);
    assert.ok(html.includes(`<link rel="canonical" href="${expected}" />`));
    assert.ok(!html.includes("__CANONICAL_URL__"));
    if (path === "index.html") {
      const json = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1];
      assert.equal(JSON.parse(json).name, siteName);
      assert.equal(JSON.parse(json).url, "https://xn--psszg58cy52cu6lj57b.com/");
    }
  }
});

test("SITE_URL 仅接受无路径、凭据和查询参数的正式 HTTPS 源", () => {
  for (const SITE_URL of [
    "http://example.com/",
    "https://user:pass@example.com/",
    "https://example.com/path/",
    "https://example.com/?preview=1",
  ]) {
    assert.throws(() => renderDiscovery({ SITE_URL }));
  }
});

test("构建产物包含三个根目录发现文件", async () => {
  const sandbox = await mkdtemp(join(tmpdir(), "nailong-discovery-"));
  try {
    await symlink(
      fileURLToPath(new URL("node_modules", root)),
      join(sandbox, "node_modules"),
      "junction",
    );
    for (const directory of ["public", "scripts"]) {
      await cp(new URL(directory, root), join(sandbox, directory), { recursive: true });
    }
    execFileSync(process.execPath, ["scripts/build.mjs"], {
      cwd: sandbox,
      env: { ...process.env, WORKERS_CI_COMMIT_SHA: commit },
      stdio: "pipe",
    });
    for (const path of ["robots.txt", "sitemap.xml", "llms.txt"]) {
      const content = await readFile(join(sandbox, "dist", path), "utf8");
      assert.ok(content.length > 20);
    }
  } finally {
    await rm(sandbox, { recursive: true, force: true });
  }
});
