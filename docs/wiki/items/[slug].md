---
aside: false
prev: false
next: false
---

<script setup>
import { useData } from 'vitepress'
import WikiItem from '../../components/wiki/WikiItem.vue'

const { params } = useData()
</script>

<!-- 中身はビルド時に BP・RP から自動で作る（docs/.vitepress/wiki/）。手で直したいときは docs/wiki/data/overrides.json -->
<WikiItem :item="params.item" :source="params.source" />
