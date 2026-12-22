---
title: 処罰履歴
description: サーバー内で処罰されたプレイヤーの履歴一覧です。
# プレイヤー名が載るページなので、検索結果には出さない（config.mts が robots メタとして出す。sitemap からも外している）
# robots.txt では止めない（止めると noindex が読まれず、かえって残ることがある）
robots: noindex, follow
---

# ⚖️ 処罰履歴

サーバーのルールに抵触し、処罰（BAN等）が行われたプレイヤーの履歴です。
公正なサーバー運営のため、履歴を公開しています。

<script setup>
import PunishmentList from '../components/PunishmentList.vue'
</script>

<PunishmentList />

::: info 補足
- 解除予定日時はシステムの都合上、数分程度の誤差が生じる場合があります。
- 異議は[問い合わせページ](/support?kind=appeal)から送れます。BAN されていても、Discord に入っていなくても使えます。
:::
