<script setup>
import { computed } from 'vue'
import { useRoute } from 'vitepress'

const route = useRoute()

const section = computed(() => {
  const path = route.path

  if (path.startsWith('/wiki')) {
    return { label: 'FIELD MANUAL', text: 'アイテム・職業・数字を、サーバーのアドオンからまとめた図鑑' }
  }
  if (path.startsWith('/guide/')) {
    return { label: 'PLAYER HANDBOOK', text: 'この世界で生き、国を育てるための公式ガイド' }
  }
  if (path.startsWith('/news')) {
    return { label: 'WORLD NEWS', text: '建国鯖からの重要なお知らせと最新情報' }
  }
  if (path.startsWith('/blog')) {
    return { label: 'FIELD JOURNAL', text: 'サポーターが届ける、建国鯖のいまの様子' }
  }
  if (path.startsWith('/update')) {
    return { label: 'CHANGELOG', text: '世界に加わった新機能とバランス調整の記録' }
  }
  if (path.startsWith('/report/')) {
    return { label: 'SERVER INTELLIGENCE', text: '現在確認されている不具合と稼働情報' }
  }
  if (path.startsWith('/players')) {
    return { label: 'SERVER ACTIVITY', text: 'いま何人いて、いつ人が多いのか' }
  }
  if (path.startsWith('/banlist/')) {
    return { label: 'PUBLIC RECORDS', text: '公平な世界を守るための運営記録' }
  }
  if (path.startsWith('/form')) {
    return { label: 'COMMUNITY', text: 'プレイヤーとともにつくる建国鯖' }
  }
  if (path.startsWith('/support')) {
    return { label: 'SUPPORT DESK', text: 'バグ報告・要望・通報・異議を、運営に直接届ける窓口' }
  }
  if (path.startsWith('/vote')) {
    return { label: 'COMMUNITY VOTE', text: 'みんなの一票で、建国鯖のこれからを決める' }
  }

  return { label: 'OFFICIAL DOCUMENT', text: '建国鯖 公式ドキュメント' }
})
</script>

<template>
  <div class="k-doc-banner">
    <span>{{ section.label }}</span>
    <p>{{ section.text }}</p>
  </div>
</template>
