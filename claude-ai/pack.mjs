#!/usr/bin/env node
// 打包 claude.ai 用的對話版 skill：node claude-ai/pack.mjs
// 產生 claude-ai/dist/vibe-learning-chat.zip，裡面一個 vibe-learning-chat/ 資料夾：
// 這裡的 SKILL.md，加上根目錄的 chat.md、answer-spec.md（照抄，不另外維護一份）。
// 到 claude.ai 的「設定 → 功能（Capabilities）→ Skills」上傳這個 zip。
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.dirname(HERE);
const NAME = 'vibe-learning-chat';
const files = [
  ['SKILL.md', path.join(HERE, 'SKILL.md')],
  ['chat.md', path.join(ROOT, 'chat.md')],
  ['answer-spec.md', path.join(ROOT, 'answer-spec.md')],
];

// 最小的 zip：每個檔案用 deflate 壓縮，檔名用 UTF-8
const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};

const locals = [];
const centrals = [];
let offset = 0;
for (const [name, src] of files) {
  const data = fs.readFileSync(src);
  const comp = zlib.deflateRawSync(data);
  const fname = Buffer.from(`${NAME}/${name}`, 'utf8');
  const crc = crc32(data);
  const head = Buffer.alloc(30);
  head.writeUInt32LE(0x04034b50, 0); head.writeUInt16LE(20, 4); head.writeUInt16LE(0x0800, 6); head.writeUInt16LE(8, 8);
  head.writeUInt32LE(0, 10); head.writeUInt32LE(crc, 14); head.writeUInt32LE(comp.length, 18); head.writeUInt32LE(data.length, 22);
  head.writeUInt16LE(fname.length, 26); head.writeUInt16LE(0, 28);
  const cen = Buffer.alloc(46);
  cen.writeUInt32LE(0x02014b50, 0); cen.writeUInt16LE(20, 4); cen.writeUInt16LE(20, 6); cen.writeUInt16LE(0x0800, 8); cen.writeUInt16LE(8, 10);
  cen.writeUInt32LE(0, 12); cen.writeUInt32LE(crc, 16); cen.writeUInt32LE(comp.length, 20); cen.writeUInt32LE(data.length, 24);
  cen.writeUInt16LE(fname.length, 28); cen.writeUInt32LE(offset, 42);
  locals.push(head, fname, comp);
  centrals.push(cen, fname);
  offset += head.length + fname.length + comp.length;
}
const cdir = Buffer.concat(centrals);
const end = Buffer.alloc(22);
end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10);
end.writeUInt32LE(cdir.length, 12); end.writeUInt32LE(offset, 16);

const out = path.join(HERE, 'dist', NAME + '.zip');
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, Buffer.concat([...locals, cdir, end]));
console.log(`打包好了：${out}`);
