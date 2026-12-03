export const defaults = {
  SITE_NAME: "甘肃奶龙大学",
  SITE_URL: "https://xn--psszg58cy52cu6lj57b.com/",
  STICKER_TXT: "奶龙出没",
  GO_BTN_TXT: "GO",
  GO_BTN_TGT: "https://www.lut.edu.cn/",
  UMAMI_SCRIPT_URL: "https://umami.amoe.cc/script.js",
  UMAMI_SITE_ID: "ee3cbb93-6ca4-4164-8a6c-4bb22b80675d",
  GROUP_NAME: "兰理",
  GROUP_LINK: "https://qm.qq.com/q/AjLVv044nu",
};

function escapeHTML(value) {
  const entities = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  };
  return value.replace(/[&<>"']/g, (character) => entities[character]);
}

function siteURL(value) {
  const url = new URL(value);
  if (
    url.protocol !== "https:" || url.username || url.password ||
    url.pathname !== "/" || url.search || url.hash
  ) {
    throw new Error("SITE_URL must be an HTTPS origin without path or credentials");
  }
  return `${url.href.replace(/\/+$/, "")}/`;
}

export function renderPage(template, env, commit, images = {}, path = "") {
  const config = Object.fromEntries(
    Object.entries(defaults).map(([name, fallback]) => [
      name,
      env[name]?.trim() || fallback,
    ]),
  );
  const showGroup = config.GROUP_NAME !== "-" && config.GROUP_LINK !== "-";
  config.SITE_URL = siteURL(config.SITE_URL);
  for (const name of [
    "GO_BTN_TGT",
    "UMAMI_SCRIPT_URL",
    ...(showGroup ? ["GROUP_LINK"] : []),
  ]) {
    let url;
    try {
      url = new URL(config[name]);
    } catch {
      throw new Error(`${name} must be an absolute HTTP(S) URL`);
    }
    if (
      !["http:", "https:"].includes(url.protocol) ||
      url.username ||
      url.password
    )
      throw new Error(`${name} must be an HTTP(S) URL without credentials`);
    config[name] = url.href;
  }
  config.COMMIT_SHORT = commit.slice(0, 7);
  const canonicalPath =
    path === "index.html"
      ? ""
      : path.replace(/index\.html$/, "").replace(/^\//, "");
  config.CANONICAL_URL = new URL(canonicalPath, config.SITE_URL).href;
  config.SITE_SCHEMA = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: config.SITE_NAME,
    url: config.SITE_URL,
    inLanguage: "zh-CN",
  }).replace(/[<>&]/g, (character) =>
    ({ "<": "\\u003c", ">": "\\u003e", "&": "\\u0026" })[character],
  );
  config.FAVICON_PATH = images.faviconPath || "/favicon.ico";
  config.GO_BTN_CLASS =
    Array.from(config.GO_BTN_TXT).length > 2 ? " go--label" : "";
  // 先处理模板区块，再转义替换，避免把用户文案解释成模板指令。
  return template
    .replace(
      /<!-- GROUP_START -->([\s\S]*?)<!-- GROUP_END -->/g,
      (_, content) => (showGroup ? content : ""),
    )
    .replace(/__([A-Z_]+)__/g, (token, name) => {
      if (!Object.hasOwn(config, name)) return token;
      return name === "SITE_SCHEMA" ? config[name] : escapeHTML(config[name]);
    });
}

export function renderDiscovery(env = {}) {
  const site = siteURL(env.SITE_URL?.trim() || defaults.SITE_URL);
  const name = env.SITE_NAME?.trim() || defaults.SITE_NAME;
  const pages = [
    ["首页", site],
    ["用户协议", `${site}terms/`],
    ["隐私政策", `${site}privacy/`],
  ];
  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.map(([, url]) => `  <url>\n    <loc>${url}</loc>\n  </url>`).join("\n")}\n</urlset>\n`;
  const llms = `# ${name}\n\n> 一个轻量的趣味导航站，提供学校相关网站入口、社群入口和少量互动内容。本站不是任何学校的官方网站，也不提供办学、招生或教务服务。\n\nBase URL: ${site}\n\n本站公开页面由普通 HTML 提供，页面的主要文字内容无需执行 JavaScript 即可读取。外部学校网站、群聊、统计服务和媒体资源由各自提供方负责，链接目标和可用性可能变化。\n\n## 公开页面\n\n- [首页](${site}): 站点介绍和主入口。\n- [用户协议](${site}terms/): 站点性质、外部链接、合理使用和内容权利说明。\n- [隐私政策](${site}privacy/): 访问统计、浏览器本地记录和外部服务说明。\n\n## 机器可读入口\n\n- [robots.txt](${site}robots.txt): 公开抓取规则和 sitemap 入口。\n- [sitemap.xml](${site}sitemap.xml): 允许索引的公开页面清单。\n\n## 内容边界\n\n- 本站不要求注册、登录、学号、密码或验证码。\n- 主按钮会打开配置的外部目标站点；外部服务的规则和隐私政策优先适用。\n- 首页校徽按钮可能播放趣味音频；音频为可选交互，不代表学校或官方服务。\n- 该文件是辅助发现入口，不代表任何搜索引擎或模型一定会收录、引用或排名。\n`;
  const robots = `# Public pages and rendering resources are crawlable; robots.txt is not access control.\nUser-agent: *\nAllow: /\n\n# Search and indexing crawlers.\nUser-agent: Googlebot\nAllow: /\nUser-agent: Bingbot\nAllow: /\nUser-agent: OAI-SearchBot\nAllow: /\nUser-agent: Claude-SearchBot\nAllow: /\nUser-agent: PerplexityBot\nAllow: /\n\n# Model-training crawlers; the current public policy allows them.\nUser-agent: GPTBot\nAllow: /\nUser-agent: ClaudeBot\nAllow: /\nUser-agent: Google-Extended\nAllow: /\n\n# User-requested page retrieval.\nUser-agent: ChatGPT-User\nAllow: /\nUser-agent: Claude-User\nAllow: /\nUser-agent: Perplexity-User\nAllow: /\n\nSitemap: ${site}sitemap.xml\n`;
  return { "robots.txt": robots, "sitemap.xml": sitemap, "llms.txt": llms };
}
