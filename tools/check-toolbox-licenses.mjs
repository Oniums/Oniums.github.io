// Copyright (c) 2026 Oniums — MIT; see source/tools/licensing/LICENSE.txt.
// 在同步后检查，避免源码许可齐全但 Pages 发布副本漏带声明。
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';

const read = file => readFileSync(file, 'utf8');
const base = 'source/tools/licensing/';
const scope = JSON.parse(read(base + 'scope.json'));
const own = new Set(scope.sourceFiles.map(entry => entry.source));
const pages = ['matter-pairing', 'bytes', 'power', 'firmware-diff', 'log-timeline', 'thread-dataset', 'serial'];
assert.equal(scope.license, 'MIT');
assert.equal(own.size, scope.sourceFiles.length, '授权清单不得重复');
assert(!Object.hasOwn(JSON.parse(read('package.json')), 'license'), '不要声明全仓库 MIT');
assert.match(read('_config.butterfly.yml'), /license: CC BY-NC-SA 4\.0/);
assert.match(read('LICENSE'), /not a repository-wide license grant/);
const html = read(base + 'index.html');
for (const { source, published } of scope.sourceFiles) {
  assert(source.startsWith('source/tools/') && !/[*?]|\.\./.test(source), source);
  assert(!/\/(?:vendor|avatar|weather)\/|\/(?:avatar|weather|explore)[-.]/.test(source), source);
  assert.notEqual(source, 'source/tools/index.html');
  assert.equal(published, source.slice('source/'.length));
  assert(existsSync(source), source);
  assert(html.includes(`<code>${source}</code>`) && html.includes(`<code>${published}</code>`), `许可页漏列 ${source}`);
}
for (const file of scope.supportFiles) {
  assert(/^tools\/(?:test-(?:toolbox|analysis-tools|serial|serial-experiment|serial-browser)|sync-pages-output|check-toolbox-licenses)\.mjs$/.test(file), file);
  assert(existsSync(file) && html.includes(`<code>${file}</code>`), file);
}
const thirdParty = new Set(['source/tools/assets/vendor/qrcode.js']);
const excludedResource = new Set(['source/img/avatar.png']);
// 检查实际模块、Worker、脚本和样式依赖，避免遗漏必要支持文件。
for (const source of own) {
  if (!/\.(?:mjs|css|html)$/.test(source)) continue;
  const content = read(source);
  const patterns = [/(?:from\s*|import\s*|new URL\(\s*)['"]([^'"]+)['"]/g,
    /(?:src|href)="([^"]+)"/g, /url\(['"]?([^)'"\s]+)['"]?\)/g];
  for (const pattern of patterns) for (const match of content.matchAll(pattern)) {
    const ref = match[1].split(/[?#]/)[0];
    if (/^[a-z][\w+.-]*:/i.test(ref) || !/\.(?:mjs|js|css|png|svg|woff2?)$/.test(ref)) continue;
    const target = ref.startsWith('/') ? 'source' + ref : path.posix.normalize(path.posix.join(path.posix.dirname(source), ref));
    assert(own.has(target) || thirdParty.has(target) || excludedResource.has(target), `${source}: 未分类依赖 ${target}`);
  }
}
for (const page of ['', ...pages]) {
  const file = `source/tools/${page ? page + '/' : ''}index.html`;
  assert(read(file).includes('href="/tools/licensing/"'), `${file}: 缺少许可入口`);
}
const license = read(base + 'LICENSE.txt');
for (const marker of ['Copyright (c) 2026 Oniums', 'Permission is hereby granted, free of charge',
  'The above copyright notice and this permission notice', 'THE SOFTWARE IS PROVIDED "AS IS"', 'SOFTWARE.']) assert(license.includes(marker), marker);
const notices = read(base + 'third-party-notices.txt');
for (const marker of ['Kazuhiko Arase', 'Project CHIP Authors', 'Apache-2.0', 'OpenThread', 'BSD-3-Clause', 'Daniel Watman']) assert(notices.includes(marker), marker);
assert(read(base + 'apache-2.0.txt').includes('END OF TERMS AND CONDITIONS'));
assert.equal(createHash('sha256').update(readFileSync('source/tools/assets/vendor/qrcode.js')).digest('hex'),
  '18ae399f81182bc9de916e9c77b195df20cc58d6f2d55a62b085a299f1bf1780');
const walk = dir => readdirSync(dir).flatMap(name => {
  const file = path.join(dir, name);
  return statSync(file).isDirectory() ? walk(file) : [file];
});
const sources = walk('source/tools');
for (const file of sources) {
  const published = file.slice('source/'.length);
  for (const copy of [published, 'public/' + published]) {
    assert(readFileSync(file).equals(readFileSync(copy)), `${file} 与 ${copy} 不一致`);
  }
}
assert.deepEqual(walk('public/tools').map(file => file.slice('public/'.length)).sort(),
  sources.map(file => file.slice('source/'.length)).sort(), '公开工具含未分类生成文件');
console.log(`Toolbox license check passed: ${scope.sourceFiles.length} source/published pairs, ${scope.supportFiles.length} support files; all ${sources.length} tool source/public/Pages files identical.`);
