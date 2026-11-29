// wiki の図鑑の元になるリポジトリ（BP・RP・kenkoku）を、ビルドのたびに GitHub から取ってくる。
//
// - どれも Public なので認証は要らない。必要なフォルダだけを浅く取る（sparse checkout + depth 1）
// - 取れなかったときは、前に取ったものがあればそれを使う（GitHub が落ちていてもサイトの更新は止めない）
// - 手元で試すときは WIKI_BP_DIR / WIKI_RP_DIR / WIKI_KENKOKU_DIR に展開済みのフォルダを渡せば、取りに行かない
// - GitHub には IPv4 だけでつなぎ、1つのリポジトリにつき1回で済ませる。本番 CT111 の DNS は AAAA の問い合わせに答えず、
//   つなぐたびに 5 秒待たされるため（2026-11-29、3つ取るだけで 52 秒かかった）。
//   同じ理由で、中身をあとから少しずつ取る partial clone（--filter=blob:none）は使わない（取るたびに別の接続になる）
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import path from 'node:path'

export const SOURCES = {
  bp: {
    label: 'CountryWars_BP',
    url: 'https://github.com/zbike9618/CountryWars_BP.git',
    branch: 'server', // 本番に入っているブランチ
    dirs: ['items', 'blocks', 'recipes', 'entities', 'loot_tables', 'spawn_rules', 'scripts'],
    envDir: 'WIKI_BP_DIR'
  },
  rp: {
    label: 'CountryWars_RP',
    url: 'https://github.com/zbike9618/CountryWars_RP.git',
    branch: 'main',
    dirs: ['texts', 'textures'],
    envDir: 'WIKI_RP_DIR'
  },
  kenkoku: {
    label: 'server_system_kenkoku',
    url: 'https://github.com/zbike9618/server_system_kenkoku.git',
    branch: 'main',
    dirs: ['scripts'],
    envDir: 'WIKI_KENKOKU_DIR'
  }
}

const git = (args, opts = {}) =>
  execFileSync('git', ['-c', 'core.longpaths=true', '-c', 'core.autocrlf=false', ...args], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    timeout: 60_000,
    env: { ...process.env, GIT_TERMINAL_PROMPT: '0' }, // 認証を聞かれて止まらないように
    ...opts
  }).trim()

function commitInfo(dir) {
  try {
    const [sha, date] = git(['-C', dir, 'log', '-1', '--format=%H%n%cI']).split('\n')
    return { commit: sha, date }
  } catch {
    return { commit: null, date: null }
  }
}

// 1つのリポジトリを cacheDir/<名前> に用意する。{ dir, commit, date, fresh, error } を返す
function prepareOne(name, src, cacheDir, { refresh }) {
  const fromEnv = process.env[src.envDir]
  if (fromEnv) {
    return { dir: path.resolve(fromEnv), ...commitInfo(fromEnv), fresh: true, local: true }
  }

  const dir = path.join(cacheDir, name)
  const have = existsSync(path.join(dir, '.git'))
  const stamp = path.join(dir, '.git', 'wiki-fetched-at') // 最後に取れた時刻の印
  // 開発サーバー（vitepress dev）では設定を読み直すたびに取りに行かない。10分以内に取ったものはそのまま使う
  if (have && !refresh && existsSync(stamp)) {
    if (Date.now() - statSync(stamp).mtimeMs < 10 * 60_000) return { dir, ...commitInfo(dir), fresh: true }
  }
  // 前の版で作った partial clone が残っていたら、取り直す（取るたびに接続が増えるため）
  let partial = false
  if (have) {
    try { partial = git(['-C', dir, 'config', '--get', 'remote.origin.promisor']) === 'true' } catch {}
  }

  try {
    if (!have || partial) {
      // 新しく取れてから入れ替える（取れなかったときは、前に取ったものがそのまま使える）
      mkdirSync(cacheDir, { recursive: true })
      const tmp = `${dir}.new`
      rmSync(tmp, { recursive: true, force: true })
      // GitHub につなぐのはこの1回だけ（あとの sparse-checkout は手元の中身を出すだけ）
      git(['clone', '--quiet', '--ipv4', '--depth', '1', '--sparse', '--branch', src.branch, src.url, tmp])
      git(['-C', tmp, 'sparse-checkout', 'set', ...src.dirs])
      rmSync(dir, { recursive: true, force: true })
      renameSync(tmp, dir)
    } else {
      git(['-C', dir, 'remote', 'set-url', 'origin', src.url])
      git(['-C', dir, 'sparse-checkout', 'set', ...src.dirs])
      git(['-C', dir, 'fetch', '--quiet', '--ipv4', '--depth', '1', 'origin', src.branch]) // GitHub につなぐのはこの1回だけ
      git(['-C', dir, 'checkout', '--quiet', '--force', '--detach', 'FETCH_HEAD'])
    }
    writeFileSync(stamp, new Date().toISOString() + '\n')
    return { dir, ...commitInfo(dir), fresh: true }
  } catch (e) {
    const error = String(e.stderr || e.message || e).split('\n')[0].slice(0, 200)
    if (have) return { dir, ...commitInfo(dir), fresh: false, error }
    return { dir: null, commit: null, date: null, fresh: false, error }
  }
}

export function prepareSources(cacheDir, { refresh = true } = {}) {
  const out = {}
  for (const [name, src] of Object.entries(SOURCES)) {
    out[name] = { label: src.label, branch: src.branch, ...prepareOne(name, src, cacheDir, { refresh }) }
  }
  return out
}
