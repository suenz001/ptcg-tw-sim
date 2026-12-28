#!/usr/bin/env node
/**
 * v6.741 守衛：SEO 與 AI 搜尋引擎定位強化（全自動規則引擎說明、FAQPage、llms.txt、SW 排除、sitemap lastmod）
 *
 * 背景：Google 搜尋 AI 將本站誤歸類為「手動桌面／半自動沙盒」，主因為站內 meta／JSON-LD／noscript
 *   未明確寫出「全自動規則引擎／自動結算」。本守衛確保：
 *   A1 src/app.html 的 meta description、og:description、twitter:description、noscript 明確說明全自動規則引擎且區隔非手動沙盒，且 <title> 與 ROUTE_TITLES[''] 逐字一致
 *   A2 src/app.html 內所有 application/ld+json 皆為合法 JSON，包含 WebApplication（含 featureList）與 FAQPage（含手動／半自動沙盒 vs 全自動規則問答）
 *   A3 scripts/seo-prerender-meta.mjs 與 src/app.html 逐字同步：cards／decks／tournament 皆 changed=10，卡片頁樣本 changed=9（v6.773 起）
 *   A4 static/llms.txt 存在，含全自動規則引擎定位與全部主要路由網址
 *   A5 src/service-worker.ts 單行 CRAWLER_ONLY 排除 /llms.txt 與 /ptcg-tw-sim/llms.txt，且不誤殺 app 資源
 *   A6 static/sitemap.xml 的 / 與 /game lastmod 更新至 2026-12-21
 *   B  HEAD-FAIL（對 BASE_SHA = 917c5a06）：v6.740 缺少上述強化；淺複製環境以 shallowSkip 明確跳過
 *
 * Run: node scripts/test-v6741-seo-automated-rules.mjs
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { hasBaseCommit, readBaseBlob, shallowSkip } from './lib/base-blob.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
// ⚠ 必須是留在 main 上的那一顆（IRON_RULES Rule 45）：v6.740
const BASE_SHA = '917c5a06feb09a40cfe4b8a6dd005624bc8933a6';

const norm = (s) => s.replace(/\r\n/g, '\n');
const read = (p) => norm(readFileSync(join(ROOT, p), 'utf8'));

let pass = 0;
let fail = 0;
const ok = (name, cond, detail) => {
  if (cond) {
    pass++;
    console.log('  PASS ' + name);
  } else {
    fail++;
    console.log('  FAIL ' + name + (detail !== undefined ? ' — ' + detail : ''));
  }
};

function parseJsonLd(html) {
  const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  const parsed = [];
  for (const raw of blocks) {
    try {
      parsed.push(JSON.parse(raw));
    } catch (e) {
      return { ok: false, error: String(e && e.message), items: [] };
    }
  }
  return { ok: blocks.length >= 2, error: '', items: parsed };
}

function checkAppHtmlSeo(html) {
  const titleMatch = html.match(/<title>([^<]+)<\/title>/);
  const descMatch = html.match(/<meta name="description" content="([^"]+)" \/>/);
  const kwMatch = html.match(/<meta name="keywords" content="([^"]+)" \/>/);
  const ogDescMatch = html.match(/<meta property="og:description" content="([^"]+)" \/>/);
  const twDescMatch = html.match(/<meta name="twitter:description" content="([^"]+)" \/>/);
  const noscriptMatch = html.match(/<noscript>([\s\S]*?)<\/noscript>/);
  const desc = descMatch ? descMatch[1] : '';
  const kw = kwMatch ? kwMatch[1] : '';
  const ogDesc = ogDescMatch ? ogDescMatch[1] : '';
  const twDesc = twDescMatch ? twDescMatch[1] : '';
  const ns = noscriptMatch ? noscriptMatch[1] : '';
  const ld = parseJsonLd(html);
  const webApp = ld.items.find((x) => x['@type'] === 'WebApplication');
  const faqPage = ld.items.find((x) => x['@type'] === 'FAQPage');
  const faqFirst = faqPage && Array.isArray(faqPage.mainEntity) ? faqPage.mainEntity[0] : null;
  return {
    title: titleMatch ? titleMatch[1] : '',
    hasMetaAuto: /全自動規則/.test(desc) && /非手動桌面沙盒/.test(desc) && /fully automated rules engine/i.test(desc) && /not a manual sandbox/i.test(desc),
    hasKeywordsAuto: /全自動模擬器/.test(kw) && /automated rules engine/i.test(kw),
    hasOgAuto: /全自動規則/.test(ogDesc) && /非手動沙盒/.test(ogDesc),
    hasTwAuto: /全自動規則/.test(twDesc) && /非手動沙盒/.test(twDesc),
    hasNoscriptAuto: /全自動規則對戰模擬器/.test(ns) && /非手動／半自動桌面沙盒/.test(ns) && /fully automated rules engine/i.test(ns) && /是手動／半自動沙盒，還是全自動規則模擬器？/.test(ns),
    ldOk: ld.ok,
    ldError: ld.error,
    hasWebAppAuto: !!webApp && /全自動規則/.test(String(webApp.description || '')) && Array.isArray(webApp.featureList) && webApp.featureList.length >= 4 && Array.isArray(webApp.alternateName),
    hasFaqAuto: !!faqFirst && faqFirst['@type'] === 'Question' && !!faqFirst.acceptedAnswer && faqFirst.acceptedAnswer['@type'] === 'Answer' && /全自動規則模擬器/.test(String(faqFirst.name || '')) && /Fully Automated Rules Engine/.test(String(faqFirst.acceptedAnswer.text || '')) && faqPage.mainEntity.length >= 4 && faqPage.mainEntity.every((q) => ns.includes(String(q.name || '')) && ns.includes(String(q.acceptedAnswer && q.acceptedAnswer.text || ''))),
  };
}

function checkCrawlerOnly(swSrc) {
  const m = /const CRAWLER_ONLY = \(u: string\) => ([^\n]+);/.exec(swSrc);
  if (!m) return { ok: false, reason: '找不到單行 CRAWLER_ONLY' };
  const fn = new Function('u', 'return ' + m[1].replace(/: string/g, '') + ';');
  const excluded = ['/llms.txt', '/ptcg-tw-sim/llms.txt', '/og-image.png', '/sitemap.xml', '/robots.txt'];
  const kept = ['/', '/manifest.json', '/icons/icon-192.png', '/tournament', '/home-video.json'];
  const okEx = excluded.every((u) => fn(u));
  const okKept = kept.every((u) => !fn(u));
  return { ok: okEx && okKept, reason: `excluded=${okEx} kept=${okKept}` };
}

function checkLlmsTxt(txt) {
  const urls = [
    'https://www.ptcg-tw-sim.com/',
    'https://www.ptcg-tw-sim.com/cards',
    'https://www.ptcg-tw-sim.com/decks',
    'https://www.ptcg-tw-sim.com/deck-posts',
    'https://www.ptcg-tw-sim.com/game',
    'https://www.ptcg-tw-sim.com/tournament',
  ];
  return /全自動規則引擎/.test(txt) && /Fully Automated Rules Engine/.test(txt) && /非手動／半自動/.test(txt) && urls.every((u) => txt.includes(u));
}

function checkSitemapLastmod(xml, loc, minDate) {
  const re = new RegExp(`<loc>${loc.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}</loc>\\s*<lastmod>(\\d{4}-\\d{2}-\\d{2})</lastmod>`);
  const m = re.exec(xml);
  return !!m && m[1] >= minDate;
}

console.log('【A】現行 v6.741 SEO 與 AI 爬蟲定位檢查');
const appHtml = read('src/app.html');
const seoCheck = checkAppHtmlSeo(appHtml);
const routeTitlesSrc = read('src/lib/route-titles.ts');
const homeTitleMatch = /'':\s*'([^']+)'/.exec(routeTitlesSrc);
ok('A1a <title> 與 ROUTE_TITLES[\'\'] 逐字一致', !!homeTitleMatch && seoCheck.title === homeTitleMatch[1], seoCheck.title);
ok('A1b meta description 含全自動規則引擎與非手動沙盒區隔（中英）', seoCheck.hasMetaAuto);
ok('A1c meta keywords 含全自動關鍵字', seoCheck.hasKeywordsAuto);
ok('A1d og:description 與 twitter:description 含全自動規則與非手動沙盒', seoCheck.hasOgAuto && seoCheck.hasTwAuto);
ok('A1e <noscript> 主文與 FAQ 明確說明全自動規則模擬器', seoCheck.hasNoscriptAuto);
ok('A2a JSON-LD 全部可解析且至少 2 筆（WebApplication + FAQPage）', seoCheck.ldOk, seoCheck.ldError);
ok('A2b WebApplication JSON-LD 含全自動描述、featureList 與 alternateName 陣列', seoCheck.hasWebAppAuto);
ok('A2c FAQPage JSON-LD 首題明確區隔全自動規則引擎與手動／半自動沙盒', seoCheck.hasFaqAuto);

let selftestOut = '';
let selftestCode = 0;
try {
  selftestOut = execFileSync(process.execPath, [join(ROOT, 'scripts/seo-prerender-meta.mjs'), '--selftest'], { encoding: 'utf8' });
} catch (e) {
  selftestCode = e.status || 1;
  selftestOut = String(e.stdout || '') + String(e.stderr || '');
}
ok('A3 seo-prerender-meta --selftest 通過且 cards/decks/tournament 皆 changed=10、card changed=9',
  selftestCode === 0
  && /route cards: changed=10 OK/.test(selftestOut)
  && /route decks: changed=10 OK/.test(selftestOut)
  && /route tournament: changed=10 OK/.test(selftestOut)
  && /card: changed=9 OK/.test(selftestOut),   // ⭐v6.773 原本 4 項取代，另外拿掉首頁版的標題、canonical、分享標題、說明、分享說明 5 項
  selftestOut.trim().replace(/\r?\n/g, ' | '));

const llmsPath = join(ROOT, 'static/llms.txt');
ok('A4 static/llms.txt 存在且涵蓋全自動定位與 6 個主要路由', existsSync(llmsPath) && checkLlmsTxt(read('static/llms.txt')));

const swCheck = checkCrawlerOnly(read('src/service-worker.ts'));
ok('A5 service-worker.ts 單行 CRAWLER_ONLY 排除 llms.txt 且保留 app 資源', swCheck.ok, swCheck.reason);

const sitemapXml = read('static/sitemap.xml');
ok('A6 static/sitemap.xml 的 / 與 /game lastmod >= 2026-12-21',
  checkSitemapLastmod(sitemapXml, 'https://www.ptcg-tw-sim.com/', '2026-12-21')
  && checkSitemapLastmod(sitemapXml, 'https://www.ptcg-tw-sim.com/game', '2026-12-21'));

console.log('\n【B】HEAD-FAIL（對 v6.740 基準 917c5a06）');
if (!hasBaseCommit(ROOT, BASE_SHA)) {
  shallowSkip('v6741 HEAD-FAIL', '需要 v6.740 commit 917c5a06');
} else {
  const bApp = readBaseBlob(ROOT, BASE_SHA, 'src/app.html');
  const bSw = readBaseBlob(ROOT, BASE_SHA, 'src/service-worker.ts');
  const bLlms = readBaseBlob(ROOT, BASE_SHA, 'static/llms.txt');
  const bMap = readBaseBlob(ROOT, BASE_SHA, 'static/sitemap.xml');
  ok('B1 BASE v6.740 的 app.html 尚未含全自動規則 meta／FAQPage／noscript',
    bApp.ok && !checkAppHtmlSeo(norm(bApp.out)).hasMetaAuto && !checkAppHtmlSeo(norm(bApp.out)).hasFaqAuto && !checkAppHtmlSeo(norm(bApp.out)).hasNoscriptAuto);
  ok('B2 BASE v6.740 的 service-worker.ts 尚未排除 /llms.txt', bSw.ok && !checkCrawlerOnly(norm(bSw.out)).ok);
  ok('B3 BASE v6.740 尚未有 static/llms.txt', !bLlms.ok && bLlms.expected);
  ok('B4 BASE v6.740 的 sitemap.xml 的 / 與 /game 尚未更新至 2026-12-21',
    bMap.ok
    && !checkSitemapLastmod(norm(bMap.out), 'https://www.ptcg-tw-sim.com/', '2026-12-21')
    && !checkSitemapLastmod(norm(bMap.out), 'https://www.ptcg-tw-sim.com/game', '2026-12-21'));
}

console.log(`\n=== v6.741 SEO 與 AI 搜尋引擎定位守衛: ${pass} PASS / ${fail} FAIL ===`);
console.log('=== SCRIPT-END v6741-seo-automated-rules ===');
process.exit(fail ? 1 : 0);
