<script setup>
import { ref, computed, onMounted } from 'vue'
import manualPunishments from '../.vitepress/punishments.json'
import currentSeasonRaw from '../.vitepress/.status?raw'

const currentSeason = computed(() => currentSeasonRaw.trim())

// すべて表示するか
const showAll = ref(false)

// ゲーム内のBANはAPIから（ゲームから自動同期）。punishments.json は手動の記録（シーズンBAN等）用で、日付のある行だけ使う
const banHistory = ref([])
const loading = ref(true)
const error = ref(false)

onMounted(async () => {
  try {
    const apiBase = import.meta.env.VITE_API_URL || 'https://api.gozakura.org'
    const res = await fetch(`${apiBase}/api/bans/history`)
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    banHistory.value = (await res.json()).map((b, i) => ({
      id: `ban-${i}`,
      date: b.bannedAt ? formatDate(b.bannedAt) : '-',
      sortKey: b.bannedAt ?? b.seenAt ?? 0,
      player: b.name,
      reason: b.reason,
      type: 'BAN',
      expiry: b.finishTime,
      endedAt: b.endedAt,
    }))
  } catch (e) {
    console.error('Failed to fetch bans:', e)
    error.value = true
  } finally {
    loading.value = false
  }
})

const punishmentData = computed(() => [
  ...banHistory.value,
  ...manualPunishments.filter((p) => p.date).map((p) => ({ ...p, sortKey: new Date(p.date).getTime() })),
])

// 日時のフォーマット
const formatDate = (dateString) => {
  if (!dateString) return '-'
  const date = new Date(dateString)
  return date.toLocaleString('ja-JP', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  })
}

// ステータスの判定
const getStatus = (p) => {
  if (p.type === 'シーズンBAN') {
    return p.season === currentSeason.value ? '執行中' : '解除済み'
  }
  // 期限前に解除された
  if (p.endedAt) return '解除済み'
  if (!p.expiry) return '--'

  const exp = new Date(p.expiry)
  const now = new Date()

  if (exp > now) {
    return '執行中'
  } else {
    return '解除済み'
  }
}

const DAY = 1000 * 60 * 60 * 24
const HOUR = 1000 * 60 * 60
const MINUTE = 1000 * 60

// 「あと〜」の表記。日があるときは分を省く
const formatLeft = (diff) => {
  const days = Math.floor(diff / DAY)
  const hours = Math.floor((diff % DAY) / HOUR)
  const minutes = Math.floor((diff % HOUR) / MINUTE)
  if (days > 0) return `あと ${days}日${hours > 0 ? ` ${hours}時間` : ''}`
  if (hours > 0) return `あと ${hours}時間 ${minutes}分`
  return `あと ${Math.max(minutes, 1)}分`
}

// 解除までの表示（大きい文字の main と、小さい文字の sub）
const getRemaining = (p) => {
  if (p.type === 'シーズンBAN') {
    return getStatus(p) === '執行中'
      ? { main: p.season, sub: 'シーズン終了まで', tone: 'long' }
      : { main: '解除済み', sub: p.season, tone: 'done' }
  }
  if (p.endedAt) return { main: '解除済み', sub: `${formatDate(p.endedAt)} に解除`, tone: 'done' }
  if (!p.expiry) return { main: '永久', sub: '解除予定なし', tone: 'long' }

  const diff = new Date(p.expiry) - new Date()
  if (diff <= 0) return { main: '解除済み', sub: `${formatDate(p.expiry)} に解除`, tone: 'done' }
  return {
    main: formatLeft(diff),
    sub: `${formatDate(p.expiry)} 解除予定`,
    tone: diff < DAY ? 'soon' : 'normal',
  }
}

// 並び順のキー: 執行中で期限のあるもの（解除までが短い順）→ 執行中で期限のないもの（シーズンBAN・永久）→ 解除済み
const sortRank = (p) => {
  if (getStatus(p) !== '執行中') return [2, 0]
  if (p.type === 'シーズンBAN' || !p.expiry) return [1, 0]
  return [0, new Date(p.expiry).getTime()]
}

const sortedPunishments = computed(() =>
  [...punishmentData.value].sort((a, b) => {
    const [ra, ta] = sortRank(a)
    const [rb, tb] = sortRank(b)
    if (ra !== rb) return ra - rb
    if (ta !== tb) return ta - tb
    // 同じ区分の中では、処罰した日が新しい順
    return b.sortKey - a.sortKey
  })
)

// 初期表示は上から5件（解除が近いものから）
const displayPunishments = computed(() =>
  showAll.value ? sortedPunishments.value : sortedPunishments.value.slice(0, 5)
)

const activeCount = computed(() => punishmentData.value.filter((p) => getStatus(p) === '執行中').length)

const toggleShowAll = () => {
  showAll.value = !showAll.value
}
</script>

<template>
  <div class="punishment">
    <p v-if="loading" class="notice">読み込み中...</p>
    <p v-else-if="error" class="notice">処罰履歴を取得できませんでした。時間をおいて再度お試しください。</p>
    <p v-else-if="punishmentData.length === 0" class="notice">現在、処罰履歴はありません。</p>

    <template v-if="punishmentData.length > 0">
      <div class="summary">
        <span class="summary-item"><span class="dot active"></span>執行中 <b>{{ activeCount }}</b> 件</span>
        <span class="summary-item muted">全 {{ punishmentData.length }} 件・解除が近い順</span>
      </div>

      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th class="col-player">プレイヤー</th>
              <th class="col-reason">理由</th>
              <th class="col-left">解除まで</th>
              <th class="col-status">状態</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="p in displayPunishments"
              :key="p.id"
              :class="{ ended: getStatus(p) !== '執行中' }"
            >
              <td class="col-player">
                <span class="player">{{ p.player }}</span>
                <span class="meta">
                  <span class="type">{{ p.type }}</span>
                  <span v-if="p.date && p.date !== '-'" class="date">{{ p.date }}</span>
                </span>
              </td>
              <td class="col-reason">
                <span class="reason">{{ p.reason || '—' }}</span>
              </td>
              <td class="col-left">
                <span :class="['left-main', getRemaining(p).tone]">{{ getRemaining(p).main }}</span>
                <span class="left-sub">{{ getRemaining(p).sub }}</span>
              </td>
              <td class="col-status">
                <span :class="['pill', getStatus(p) === '執行中' ? 'active' : 'inactive']">
                  {{ getStatus(p) }}
                </span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="button-container" v-if="punishmentData.length > 5">
        <button class="toggle-button" @click="toggleShowAll">
          {{ showAll ? '表示を減らす' : `すべて表示（残り ${punishmentData.length - 5} 件）` }}
        </button>
      </div>
    </template>
  </div>
</template>

<style scoped>
.punishment {
  --pl-active: #e5484d;
  --pl-active-bg: rgba(229, 72, 77, 0.12);
  /* 表の地の色。theme の custom.css の td（ライト #fff・ダーク #101d2d）に合わせる */
  --pl-surface: #fff;
  margin: 20px 0;
}
html.dark .punishment {
  --pl-surface: #101d2d;
}
.notice {
  color: var(--vp-c-text-2);
}

.summary {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 16px;
  margin-bottom: 10px;
  font-size: 14px;
  color: var(--vp-c-text-1);
}
.summary-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.summary-item b {
  font-variant-numeric: tabular-nums;
}
.summary-item.muted {
  color: var(--vp-c-text-2);
}
.dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--vp-c-text-3);
}
.dot.active {
  background: var(--pl-active);
}

.table-wrap {
  border: 1px solid var(--vp-c-divider);
  border-radius: 12px;
  overflow: hidden;
  background: var(--pl-surface);
}

/* VitePress の .vp-doc の table の既定（display:block・枠線・縞模様）を打ち消す */
/* 列の幅を決め打ちにして、表が枠より広くならないようにする（auto だと幅の狭い画面で 状態 の列がはみ出した） */
.punishment.punishment .table-wrap table {
  display: table;
  table-layout: fixed;
  width: 100%;
  margin: 0;
  border-collapse: collapse;
  font-size: 14px;
}
.table-wrap tr {
  background: transparent;
  border: 0;
}
/* theme の custom.css（狭い画面の td の min-width: 120px・padding）より強くする。
   white-space は guide/commands.md の <style>（.vp-doc table td:nth-child(1)(2)(4) を nowrap）が
   本番では全ページに効くので、ここで戻す */
.punishment.punishment .table-wrap th,
.punishment.punishment .table-wrap td {
  min-width: 0;
  white-space: normal;
  border: 0;
  padding: 14px 16px;
  text-align: left;
  vertical-align: middle;
}
.punishment.punishment .table-wrap thead th {
  background: var(--vp-c-bg-soft);
  color: var(--vp-c-text-2);
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.04em;
  padding-top: 10px;
  padding-bottom: 10px;
  border-bottom: 1px solid var(--vp-c-divider);
  white-space: nowrap;
}
/* theme の custom.css の td の背景（偶数行の縞）を打ち消す。ダークの指定（.dark .VPDoc .vp-doc tr:nth-child(even) td）より強くするため .punishment を2回書く */
.punishment.punishment .table-wrap tbody tr td {
  background: transparent;
  color: inherit;
}
.punishment.punishment .table-wrap tbody tr + tr td {
  border-top: 1px solid var(--vp-c-divider);
}
.table-wrap tbody tr {
  transition: background-color 0.15s;
}
.table-wrap tbody tr:hover {
  background: var(--vp-c-bg-soft);
}

/* 理由の列は残りの幅を使う */
.col-player {
  width: 30%;
}
.col-left {
  width: 190px;
}
.col-status {
  width: 100px;
  white-space: nowrap;
}
.punishment.punishment .table-wrap .col-status {
  text-align: right;
  white-space: nowrap;
}

.player {
  display: block;
  font-weight: 700;
  color: var(--vp-c-text-1);
  word-break: break-all;
}
.meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 8px;
  margin-top: 4px;
  font-size: 12px;
  color: var(--vp-c-text-3);
}
.type {
  padding: 1px 6px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 4px;
  color: var(--vp-c-text-2);
  font-weight: 600;
  line-height: 1.5;
}
.reason {
  color: var(--vp-c-text-1);
  line-height: 1.6;
  overflow-wrap: anywhere;
}

.left-main {
  display: block;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  color: var(--vp-c-text-1);
}
.left-main.soon {
  color: var(--vp-c-brand-1);
}
.left-main.long {
  color: var(--pl-active);
}
.left-main.done {
  color: var(--vp-c-text-3);
  font-weight: 600;
}
.left-sub {
  display: block;
  margin-top: 2px;
  font-size: 12px;
  color: var(--vp-c-text-3);
  font-variant-numeric: tabular-nums;
}

.pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 3px 10px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 700;
  line-height: 1.6;
}
.pill::before {
  content: '';
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: currentColor;
}
.pill.active {
  color: var(--pl-active);
  background: var(--pl-active-bg);
}
.pill.inactive {
  color: var(--vp-c-text-2);
  background: var(--vp-c-default-soft);
}

tr.ended .player,
tr.ended .reason {
  color: var(--vp-c-text-2);
}

.button-container {
  margin-top: 14px;
  text-align: center;
}
.toggle-button {
  padding: 8px 18px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 999px;
  background: var(--vp-c-bg-soft);
  color: var(--vp-c-text-1);
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: border-color 0.15s, color 0.15s;
}
.toggle-button:hover {
  border-color: var(--vp-c-brand-1);
  color: var(--vp-c-brand-1);
}

/* スマホ: 1件ずつのカードにする */
@media (max-width: 640px) {
  .table-wrap {
    border: 0;
    border-radius: 0;
    overflow: visible;
    background: transparent;
  }
  .table-wrap thead {
    display: none;
  }
  .punishment.punishment .table-wrap table,
  .table-wrap tbody {
    display: block;
  }
  .table-wrap tbody tr {
    display: grid;
    grid-template-columns: 1fr auto;
    grid-template-areas:
      'player status'
      'reason reason'
      'left left';
    gap: 8px 12px;
    padding: 14px 16px;
    margin-bottom: 10px;
    border: 1px solid var(--vp-c-divider);
    border-radius: 12px;
    background: var(--pl-surface);
  }
  .table-wrap tbody tr:hover {
    background: var(--pl-surface);
  }
  .punishment.punishment .table-wrap tbody tr + tr td {
    border-top: 0;
  }
  .punishment.punishment .table-wrap td {
    display: block;
    width: auto;
    padding: 0;
  }
  .table-wrap td.col-player { grid-area: player; }
  .table-wrap td.col-reason { grid-area: reason; }
  .table-wrap td.col-status { grid-area: status; align-self: start; }
  .punishment.punishment .table-wrap td.col-left {
    grid-area: left;
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 2px 10px;
    padding-top: 10px;
    border-top: 1px dashed var(--vp-c-divider);
    white-space: normal;
  }
  .left-main,
  .left-sub {
    display: inline;
    margin: 0;
  }
}
</style>
