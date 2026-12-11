// 播放器只加入文章详情页，避免列表和订阅源加载媒体。
const fs = require('node:fs');
const path = require('node:path');
const films = JSON.parse(fs.readFileSync(
  path.join(hexo.base_dir, 'tools/article-films/storyboards.json'), 'utf8'
));
const { escapeHTML: escapeHtml } = require('hexo-util');

hexo.extend.filter.register('after_render:html', html => {
  const match = html.match(/<link rel="canonical" href="[^"]+\/posts\/([a-z0-9-]+)\/"/);
  const slug = match && match[1];
  if (!Object.hasOwn(films, slug)) return html;
  const article = '<article class="container post-content" id="article-container">';
  if (!html.includes(article)) return html;
  const film = films[slug];
  const base = '/playground/article-films/' + slug;
  const shots = film.shots.map(([from, action, to, caption]) =>
    '<li><strong>' + [from, action, to].map(escapeHtml).join(' → ') +
    '</strong>　' + escapeHtml(caption) + '</li>').join('');
  const pilot = slug === 'matter-ble-connected-stale-discovery-pase-analysis'
    ? '<a href="/playground/ble-pase-replay/">互动故障回放</a>' : '';
  const entry = '<section class="article-film" aria-label="文章动画">' +
    '<details><summary>观看文章动画 · ' + escapeHtml(film.title) + '</summary>' +
    '<video controls playsinline preload="none" width="960" height="540" poster="' + base + '.jpg" aria-label="' +
    escapeHtml(film.title) + '"><source src="' + base + '.mp4" type="video/mp4"></video>' +
    '<details><summary>图解文字版</summary><ol>' + shots + '</ol></details>' +
    '</details><nav aria-label="阅读方式"><a href="#article-container">读原文</a>' +
    pilot + '</nav></section>';
  return html.replace(article, entry + article);
});
