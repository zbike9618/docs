// BP・RP のファイルを読むための小さな道具（ビルド時だけ使う）
import { readFileSync, readdirSync, existsSync } from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'

// Bedrock の JSON は // や /* */ のコメントと、末尾のカンマを含むことがある
export function readJsonLoose(file) {
  const src = readFileSync(file, 'utf8').replace(/^﻿/, '')
  let out = ''
  let inStr = false
  for (let i = 0; i < src.length; i++) {
    const c = src[i]
    if (inStr) {
      out += c
      if (c === '\\') { out += src[++i] ?? ''; continue }
      if (c === '"') inStr = false
      continue
    }
    if (c === '"') { inStr = true; out += c; continue }
    if (c === '/' && src[i + 1] === '/') { while (i < src.length && src[i] !== '\n') i++; out += '\n'; continue }
    if (c === '/' && src[i + 1] === '*') { i += 2; while (i < src.length && !(src[i] === '*' && src[i + 1] === '/')) i++; i++; continue }
    out += c
  }
  return JSON.parse(out.replace(/,(\s*[}\]])/g, '$1'))
}

export function tryJson(file) {
  try { return readJsonLoose(file) } catch { return null }
}

// dir の下の、ext で終わるファイルを全部（相対パスつき）
export function walk(dir, ext = '.json') {
  const out = []
  if (!dir || !existsSync(dir)) return out
  const rec = (d) => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name)
      if (e.isDirectory()) rec(p)
      else if (e.name.endsWith(ext)) out.push({ file: p, rel: path.relative(dir, p).split(path.sep).join('/') })
    }
  }
  rec(dir)
  return out.sort((a, b) => a.rel.localeCompare(b.rel))
}

// .lang（key=value。## から行末はコメント、値の後ろのタブ以降の # もコメント）
export function readLang(file) {
  const map = {}
  if (!file || !existsSync(file)) return map
  for (const raw of readFileSync(file, 'utf8').replace(/^﻿/, '').split(/\r?\n/)) {
    const line = raw.trimStart()
    if (!line || line.startsWith('##')) continue
    const eq = line.indexOf('=')
    if (eq <= 0) continue
    const key = line.slice(0, eq).trim()
    const value = line.slice(eq + 1).replace(/\t+#.*$/, '').trim()
    map[key] = value
  }
  return map
}

// マイクラの装飾コード（§a など）を消す
export const stripFormat = (s) => String(s ?? '').replace(/§./g, '').trim()

// 設定ファイル（export default {...} / export class X { static ... }）を、データとして読む。
// どれも中身はデータだけのファイルなので、外の物（import・process など）に触るものは読まない。
// vm は安全の仕切りではないが、うっかり外に触るコードを動かさないための確認と、止まらないための時間制限を兼ねる
const FORBIDDEN = /\b(import|require|process|globalThis|eval|Function|fetch|setTimeout|setInterval)\b/

export function readConfigModule(file) {
  if (!file || !existsSync(file)) return { error: 'ファイルがありません' }
  const src = readFileSync(file, 'utf8')
  const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:"'`])\/\/.*$/gm, '$1')
  const bad = code.match(FORBIDDEN)
  if (bad) return { error: `データ以外のもの（${bad[0]}）が書かれているので読みませんでした` }
  const body = code
    .replace(/export\s+default\s+/g, '__exports.default = ')
    .replace(/export\s+class\s+([A-Za-z_$][\w$]*)/g, '__exports.$1 = class $1')
    .replace(/export\s+(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=/g, '__exports.$1 =')
  const context = { __exports: {} }
  try {
    vm.runInNewContext(body, context, { timeout: 1000, filename: path.basename(file) })
  } catch (e) {
    return { error: `読めませんでした: ${String(e.message).slice(0, 120)}` }
  }
  // 別の文脈のオブジェクトなので、ただのデータに直して返す（クラスの static も拾う）
  const plain = (v) => {
    if (typeof v === 'function') {
      const o = {}
      for (const k of Object.getOwnPropertyNames(v)) {
        if (!['length', 'name', 'prototype'].includes(k)) o[k] = plain(v[k])
      }
      return o
    }
    return v === undefined ? undefined : JSON.parse(JSON.stringify(v))
  }
  const out = {}
  for (const [k, v] of Object.entries(context.__exports)) out[k] = plain(v)
  return { value: out }
}
