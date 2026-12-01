#!/usr/bin/env node
// 在對話裡學（見 chat.md）：對話裡的 Claude 自己回答、把圖畫在對話裡，再用這個檔案把問答存進學習記錄，
// 網頁上打開那個專案也看得到，存法和網頁自己存的一樣（data/qa/<id>.json）。
//
//   node chat.mjs list                    學過的專案（最近的在前）
//   node chat.mjs context <專案>          底稿和最近 5 個問答，接著之前的畫面講
//   node chat.mjs save <檔案> [專案]       存一題。檔案第一行 {"q":"問題"}，下面一行一個回答塊（answer-spec.md 的格式）。
//                                          不給專案就開一個新的（背景照樣會起標題、寫底稿）。印出 {"slug","id","url"}
//
// 存的時候走本機服務（和網頁同一條路），服務沒開就在背景開起來，不開瀏覽器。
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { HERE, SLUG, listTopics } from './render.mjs';

const ROOT = process.env.VIBE_LEARNING_HOME || process.env.VISUAL_LEARNING_HOME || path.join(os.homedir(), '.vibe-learning');
const PORT = Number(process.env.VIBE_LEARNING_PORT || process.env.VISUAL_LEARNING_PORT) || 4178;
const BASE = `http://127.0.0.1:${PORT}`;
const KINDS = ['text', 'view', 'saved'];

const [cmd, ...args] = process.argv.slice(2);
try {
  if (cmd === 'list') list();
  else if (cmd === 'context') context(args[0]);
  else if (cmd === 'save') await save(args[0], args[1]);
  else fail('用法：node chat.mjs list | context <專案> | save <檔案> [專案]');
} catch (e) {
  fail(e?.message || String(e));
}

function fail(msg) {
  console.error(msg);
  process.exit(1);
}

function list() {
  const rows = listTopics(ROOT).filter((t) => !t.course).slice(0, 20);
  if (!rows.length) return console.log('還沒有學過的專案。');
  for (const t of rows) console.log(`${t.slug}\t${t.title}\t${t.count} 題\t${String(t.at).slice(0, 10)}${t.last ? '\t最後問：' + t.last.slice(0, 40) : ''}`);
}

function context(slug) {
  const dir = topicDir(slug);
  const topic = readJson(path.join(dir, 'topic.json')) ?? {};
  const out = [`專案：${topic.title || slug}`];
  if (topic.scope) out.push(`想弄懂：${topic.scope}`);
  if (topic.brief) out.push('', '【底稿】', topic.brief);
  const qas = readQAs(dir).filter((q) => !q.lesson).slice(-5);
  if (qas.length) {
    out.push('', '【最近的問答】');
    for (const q of qas) {
      out.push(`問：${q.q}`);
      for (const b of q.blocks ?? []) {
        if (b.t === 'text' && b.md) out.push(`答：${b.md}`);
        else if (b.t === 'view') out.push(`圖：${b.title || b.kind}${b.alt ? '（' + b.alt + '）' : ''}`);
      }
    }
  }
  console.log(out.join('\n'));
}

async function save(file, slug) {
  if (!file) fail('要給檔案：第一行 {"q":"問題"}，下面一行一個回答塊。');
  const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const parsed = lines.map((l, i) => {
    try { return JSON.parse(l); } catch { fail(`第 ${i + 1} 行不是完整的 JSON：${l.slice(0, 80)}`); }
  });
  const head = parsed.shift();
  const q = String(head?.q ?? '').trim();
  if (!q) fail('第一行要是 {"q":"問題"}。');
  const blocks = parsed.filter((b) => b && KINDS.includes(b.t));
  if (!blocks.length) fail('沒有回答塊（{"t":"text",…}、{"t":"view",…}）。');
  for (const b of blocks) {
    if (b.t === 'view' && b.svg && Buffer.byteLength(b.svg) > 12 * 1024) console.error(`提醒：「${b.title || b.kind}」的 svg 超過 12KB。`);
  }

  await ensureServer();
  if (slug) topicDir(slug);
  else slug = (await api('POST', '/api/new', { q })).slug;
  const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const qa = { id, at: new Date().toISOString(), q, blocks };
  await api('PUT', `/${slug}/api/doc?path=${encodeURIComponent('qa/' + id)}`, qa);
  console.log(JSON.stringify({ slug, id, url: `${BASE}/${slug}/` }));
}

function topicDir(slug) {
  const dir = path.join(ROOT, String(slug ?? ''));
  if (!SLUG.test(String(slug ?? '')) || !fs.existsSync(path.join(dir, 'topic.json'))) fail(`沒有這個專案：${slug}（node chat.mjs list 看有哪些）`);
  return dir;
}

function readJson(f) {
  try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; }
}

function readQAs(dir) {
  const d = path.join(dir, 'data', 'qa');
  let names = [];
  try { names = fs.readdirSync(d).filter((n) => n.endsWith('.json')); } catch { return []; }
  return names.map((n) => readJson(path.join(d, n))).filter(Boolean).sort((a, b) => String(a.at ?? '').localeCompare(String(b.at ?? '')));
}

async function up() {
  try {
    const r = await fetch(BASE + '/__vl', { signal: AbortSignal.timeout(1500) });
    return (await r.json())?.app === 'vibe-learning';
  } catch {
    return false;
  }
}

async function ensureServer() {
  if (await up()) return;
  // 和點圖示一樣開服務，只是不開瀏覽器
  const r = spawnSync(process.execPath, [path.join(HERE, 'serve.mjs')], { env: { ...process.env, VIBE_LEARNING_NO_OPEN: '1' }, encoding: 'utf8', windowsHide: true });
  if (r.status !== 0 || !(await up())) fail(`本機服務開不起來：${(r.stderr || r.stdout || '').trim() || '看記錄檔 ' + path.join(ROOT, 'server.log')}`);
}

async function api(method, p, body) {
  const r = await fetch(BASE + p, { method, headers: { 'Content-Type': 'application/json', Origin: BASE }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) fail(`存不進去（${r.status} ${j.error || ''}）`);
  return j;
}
