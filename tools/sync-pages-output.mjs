import {
  cpSync,
  existsSync,
  readdirSync,
  rmSync
} from "node:fs";
import path from "node:path";

const repositoryDir = path.resolve(".");
const publicDir = path.join(repositoryDir, "public");
const generatedTargets = [
  "404.html",
  "about",
  "archives",
  "atom.xml",
  "categories",
  "css",
  "debug",
  "experience",
  "experiments",
  "failures",
  "img",
  "index.html",
  "js",
  "journey",
  "knowledge",
  "lab",
  "lab-index.json",
  "llms.txt",
  "local-search.xml",
  "open-source",
  "page",
  "playground",
  "posts",
  "projects",
  "robots.txt",
  "sitemap.xml",
  "source-reading",
  "tags",
  // /tools/ 同时包含构建脚本，只清理明确的公开工具产物。
  "tools/index.html",
  "tools/licensing",
  "tools/assets",
  "tools/matter-pairing",
  "tools/bytes",
  "tools/power",
  "tools/firmware-diff",
  "tools/log-timeline",
  "tools/thread-dataset",
  "tools/serial",
  "tools/avatar",
  "tools/weather",
  "xml"
];

if (!existsSync(path.join(publicDir, "index.html"))) {
  throw new Error("public/index.html 不存在，请先运行 npm run check。");
}

for (const target of generatedTargets) {
  const destination = path.join(repositoryDir, target);
  if (existsSync(destination)) {
    rmSync(destination, { recursive: true, force: true });
  }
}

for (const entry of readdirSync(publicDir)) {
  cpSync(
    path.join(publicDir, entry),
    path.join(repositoryDir, entry),
    { recursive: true }
  );
}

console.log(
  `Pages output synchronized: ${readdirSync(publicDir).length} top-level entries.`
);
