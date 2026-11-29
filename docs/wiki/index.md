---
title: 建国鯖 wiki
description: 建国鯖のアイテム図鑑・職業の報酬・ショップの値段・コマンド・決まった数字をまとめた wiki。サーバーに入っているアドオンから自動で作っているので、アップデートにもついていきます。
---

<script setup>
import { withBase } from 'vitepress'
import { data } from '../data/wiki.data.js'
import WikiSource from '../components/wiki/WikiSource.vue'

const sections = [
  { link: '/wiki/items', title: 'アイテム図鑑', text: 'アドオンで増えたアイテムとブロック。作り方・性能・入手方法', n: data.available ? data.counts.items + data.counts.blocks : null, unit: '種類' },
  { link: '/wiki/jobs', title: '職業と報酬', text: '掘る・倒す・置くでもらえるお金', n: data.available ? data.jobs.length : null, unit: 'つの職業' },
  { link: '/wiki/shop', title: 'ショップの値段', text: '/shop で買える物と値段', n: data.available ? data.shop.reduce((a, c) => a + c.items.length, 0) : null, unit: '品' },
  { link: '/wiki/numbers', title: '数字で見る建国鯖', text: '建国・土地・戦争・デイリーボーナスの決まった数字', n: null },
  { link: '/wiki/commands', title: 'コマンド一覧', text: '誰でも使えるコマンド', n: data.available ? data.commands.length : null, unit: '個' },
  { link: '/wiki/prohibited', title: '持ち込み禁止のアイテム', text: '持つと没収される物', n: data.available ? data.prohibited.length : null, unit: '個' }
]
</script>

# 建国鯖 wiki

建国鯖で遊ぶときに知っておくと便利なことを集めたページです。

<div class="wk-home">
  <a v-for="s in sections" :key="s.link" class="wk-home-card" :href="withBase(s.link)">
    <span class="wk-home-title">{{ s.title }}</span>
    <span class="wk-home-text">{{ s.text }}</span>
    <span v-if="s.n !== null" class="wk-home-n">{{ s.n }} {{ s.unit }}</span>
  </a>
</div>

## この wiki について

図鑑や表は、サーバーに入っているアドオン（BP・RP）のファイルから**自動で作っています**。アップデートで中身が変わると、この wiki も一緒に変わります。

はじめて遊ぶ人は、先に[遊び方ガイド](/guide/start)と[ルール](/guide/rules)を読んでください。間違いを見つけたら、[Discord](https://discord.gg/2Cx8Xm4ws6) で教えてください。

<WikiSource :sources="data.available ? data.sources : null" :only="['bp', 'rp', 'kenkoku']" />

<style scoped>
.wk-home { display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 12px; margin: 20px 0 8px; }
.wk-home-card {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 14px 16px;
  border-radius: 10px;
  background: var(--vp-c-bg-soft);
  border: 1px solid transparent;
  color: var(--vp-c-text-1) !important;
  text-decoration: none !important;
}
.wk-home-card:hover { border-color: var(--vp-c-brand-1); }
.wk-home-title { font-weight: 700; font-size: 16px; }
.wk-home-text { color: var(--vp-c-text-2); font-size: 13px; line-height: 1.6; }
.wk-home-n { margin-top: 4px; color: var(--vp-c-brand-1); font-size: 13px; font-weight: 700; }
</style>
