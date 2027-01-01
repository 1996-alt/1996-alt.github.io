// 生成或写入访问口令校验值。用法：
//   node scripts/hash-password.cjs "新口令"            只打印校验串
//   node scripts/hash-password.cjs "新口令" --write    同时替换 assets/access-gate.js 里的 DEFAULT
'use strict';
const crypto = require('node:crypto'), fs = require('node:fs'), path = require('node:path');
const ITER = 310000, KEY = 32;
const password = process.argv[2];
if (!password || password.trim().length < 8) {
  console.error('请提供至少 8 个字符的口令。');
  process.exit(1);
}
const salt = crypto.randomBytes(16).toString('hex');
// 盐必须按十六进制解码成字节；直接传 hex 字符串会被 Node 当成 UTF-8，与浏览器 WebCrypto 的结果对不上。
const hash = crypto.pbkdf2Sync(password, Buffer.from(salt, 'hex'), ITER, KEY, 'sha256').toString('hex');
const record = `pbkdf2$sha256$${ITER}$${salt}$${hash}`;
console.log(record);
if (process.argv.includes('--write')) {
  const file = path.join(__dirname, '..', 'assets', 'access-gate.js');
  const src = fs.readFileSync(file, 'utf8');
  const next = src.replace(/const DEFAULT = '[^']+'/, `const DEFAULT = '${record}'`);
  if (next === src) throw new Error('未找到 DEFAULT 常量，未写入。');
  fs.writeFileSync(file, next);
  console.log('已写入', file, '；记得重跑 node tests/pack.cjs --write');
}
