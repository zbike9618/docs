<script setup>
// 受付の窓口。フォーム・自分の受付の一覧・受付ページ（#t=番号.鍵）・マイクラ連携を1つのページで出す。
// 鍵は URL の # の後ろかこのブラウザの localStorage にだけ置き、API にはヘッダーで渡す（サーバーのログに残さないため）
import { ref, reactive, computed, onMounted, onUnmounted, nextTick } from 'vue'
import { data as bugs } from '../data/bugs.data.js'

const apiBase = import.meta.env.VITE_API_URL || 'https://api.gozakura.org'
const TICKETS_KEY = 'gozakura-tickets'
const PLAYER_KEY = 'gozakura-player'
const MAX_IMAGES = 3

const CATEGORIES = ['サーバーシステム', '建国システム', 'アイテム', '戦争・戦闘', 'サイト・Discord', 'その他']
// 欄と選択肢はサーバー（gozakura-api の tickets.js）と同じ
const KINDS = {
  bug: { label: 'バグ報告', note: 'おかしな動きを見つけた', title: true, tag: 'optional', category: true, frequency: true, body: '起きたこと・手順', placeholder: '何をしたら、どうなったか。どうなるはずだったか' },
  request: { label: '要望', note: 'こうしてほしい', title: true, category: true, body: '内容' },
  report: { label: 'プレイヤーの通報', note: '荒らし・チート・迷惑行為', tag: 'required', report: true, body: '起きたこと' },
  appeal: { label: 'BAN の異議', note: 'BAN に納得できない', tag: 'required', body: '内容', placeholder: 'なぜ間違いだと思うか。心当たりがあれば、それも' },
  other: { label: 'そのほか', note: '質問・相談など', title: true, tag: 'optional', body: '内容' }
}
const FREQUENCIES = ['毎回', 'ときどき', '1回だけ', 'わからない']
const openBugs = bugs.filter((b) => !/修正済み|仕様/.test(b.status))

// ---------- 保存 ----------
let ticketKeys = []
let playerKey = ''
const readStore = (key) => { try { return localStorage.getItem(key) } catch (e) { return null } }
const writeStore = (key, value) => { try { value ? localStorage.setItem(key, value) : localStorage.removeItem(key) } catch (e) {} }

const api = async (path, { method = 'GET', body, key } = {}) => {
  const keys = key ? [key, ...ticketKeys] : ticketKeys
  const headers = {}
  if (keys.length) headers['X-Ticket-Key'] = keys.slice(0, 50).join(',')
  if (playerKey) headers['X-Player-Key'] = playerKey
  const isFile = body instanceof Blob
  if (body) headers['Content-Type'] = isFile ? body.type : 'application/json'
  let res
  try {
    res = await fetch(`${apiBase}/api${path}`, { method, headers, body: isFile ? body : body && JSON.stringify(body) })
  } catch (e) {
    throw new Error('サーバーにつながりませんでした。時間をおいてもう一度お試しください')
  }
  if (path.includes('/files/') && res.ok) return res.blob()
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || 'うまくいきませんでした。時間をおいてもう一度お試しください')
  return data
}

// ---------- 画像 ----------
// 描き直してから送る。写真に入っている位置情報などが落ち、大きさも小さくなる
const redraw = async (file) => {
  const img = await createImageBitmap(file)
  const scale = Math.min(1, 2560 / Math.max(img.width, img.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(img.width * scale)
  canvas.height = Math.round(img.height * scale)
  const g = canvas.getContext('2d')
  g.fillStyle = '#fff'
  g.fillRect(0, 0, canvas.width, canvas.height)
  g.drawImage(img, 0, 0, canvas.width, canvas.height)
  return new Promise((ok, ng) => canvas.toBlob((b) => (b ? ok(b) : ng(new Error())), 'image/jpeg', 0.88))
}
const pickImages = async (event, target) => {
  const picked = [...event.target.files]
  event.target.value = ''
  target.imageError = ''
  for (const file of picked) {
    if (target.images.length >= MAX_IMAGES) { target.imageError = `画像は ${MAX_IMAGES} 枚までです`; break }
    try {
      const blob = await redraw(file)
      target.images.push({ blob, url: URL.createObjectURL(blob) })
    } catch (e) {
      target.imageError = `「${file.name}」は画像として読めませんでした`
    }
  }
}
const dropImage = (target, i) => URL.revokeObjectURL(target.images.splice(i, 1)[0].url)
// 送れなかった枚数を返す（文章はもう届いているので、画像の失敗で全体を失敗にしない）
const sendImages = async (id, key, images, messageId) => {
  let error = ''
  for (const image of images) {
    try {
      await api(`/tickets/${id}/files${messageId ? `?message=${messageId}` : ''}`, { method: 'POST', body: image.blob, key })
    } catch (e) {
      error = e.message
    }
    URL.revokeObjectURL(image.url)
  }
  return error && `文章は届きましたが、送れなかった画像があります：${error}`
}

// ---------- 一覧とマイクラ連携 ----------
const ready = ref(false)
const mine = ref([])
const mineError = ref('')
const player = ref(null)
const link = reactive({ code: '', name: '', busy: false, error: '' })

const loadHome = async () => {
  mineError.value = ''
  try {
    if (playerKey) {
      const me = await api('/player/me')
      player.value = me.linked ? me : null
      if (!me.linked) writeStore(PLAYER_KEY, (playerKey = ''))
    }
    mine.value = ticketKeys.length || playerKey ? await api('/tickets/mine') : []
  } catch (e) {
    mineError.value = e.message
  }
}
const sendCode = async (confirm) => {
  link.busy = true
  link.error = ''
  try {
    const res = await api('/player/link', { method: 'POST', body: { code: link.code, confirm } })
    if (confirm) {
      writeStore(PLAYER_KEY, (playerKey = res.key))
      Object.assign(link, { code: '', name: '' })
      await loadHome()
    } else {
      link.name = res.name
    }
  } catch (e) {
    link.name = ''
    link.error = e.message
  } finally {
    link.busy = false
  }
}
const unlink = async () => {
  if (!confirm('このブラウザのマイクラ連携を外しますか？\nほかの端末で送った受付は、もう一度連携するまで見られなくなります。')) return
  try {
    await api('/player/me', { method: 'DELETE' })
    writeStore(PLAYER_KEY, (playerKey = ''))
    player.value = null
    await loadHome()
  } catch (e) {
    link.error = e.message
  }
}

// ---------- フォーム ----------
const emptyForm = () => ({ title: '', body: '', category: '', frequency: '', gamertag: '', target: '', when: '', place: '', website: '', images: [], imageError: '' })
const kind = ref('')
const form = reactive(emptyForm())
const sending = ref(false)
const formError = ref('')
const spec = computed(() => KINDS[kind.value])

const submit = async () => {
  sending.value = true
  formError.value = ''
  try {
    const { images, imageError, ...fields } = form
    const { id, key } = await api('/tickets', { method: 'POST', body: { kind: kind.value, ...fields } })
    ticketKeys.unshift(key)
    writeStore(TICKETS_KEY, JSON.stringify(ticketKeys))
    notice.value = await sendImages(id, key, images)
    justSent.value = true
    Object.assign(form, emptyForm())
    kind.value = ''
    location.hash = `t=${key}`
  } catch (e) {
    formError.value = e.message
  } finally {
    sending.value = false
  }
}

// ---------- 受付ページ ----------
const view = ref('home') // home | ticket
const ticket = ref(null)
const ticketError = ref('')
const notice = ref('')
const justSent = ref(false)
const copied = ref(false)
const pictures = reactive({}) // 画像の番号 → blob の URL
const reply = reactive({ body: '', images: [], imageError: '', busy: false, error: '' })
const top = ref(null)
let currentKey = ''

const keyOf = (id) => ticketKeys.find((k) => k.startsWith(`${id}.`))
const hrefOf = (id) => `#t=${keyOf(id) || id}`

const loadTicket = async () => {
  const id = currentKey.split('.')[0]
  const key = currentKey.includes('.') ? currentKey : undefined
  ticketError.value = ''
  try {
    const t = await api(`/tickets/${id}`, { key })
    if (!currentKey.startsWith(id)) return
    ticket.value = t
    for (const f of t.files) {
      if (pictures[f.id]) continue
      api(`/tickets/${id}/files/${f.id}`, { key }).then((blob) => { pictures[f.id] = URL.createObjectURL(blob) }).catch(() => {})
    }
  } catch (e) {
    ticketError.value = e.message
  }
}
const sendReply = async () => {
  const id = ticket.value.id
  const key = currentKey.includes('.') ? currentKey : undefined
  reply.busy = true
  reply.error = ''
  try {
    const res = await api(`/tickets/${id}/messages`, { method: 'POST', body: { body: reply.body }, key })
    notice.value = await sendImages(id, key, reply.images, res.id)
    Object.assign(reply, { body: '', images: [], imageError: '' })
    await loadTicket()
  } catch (e) {
    reply.error = e.message
  } finally {
    reply.busy = false
  }
}
const filesOf = (messageId) => ticket.value.files.filter((f) => f.messageId === messageId)
const copyUrl = async () => {
  try {
    await navigator.clipboard.writeText(location.href)
    copied.value = true
    setTimeout(() => { copied.value = false }, 2000)
  } catch (e) {
    prompt('この URL を控えてください', location.href)
  }
}

const route = async () => {
  const m = /^#t=(\d+(?:\.[\w-]+)?)$/.exec(location.hash)
  if (m) {
    if (!justSent.value) notice.value = ''
    currentKey = m[1]
    ticket.value = null
    view.value = 'ticket'
    await loadTicket()
  } else {
    currentKey = ''
    justSent.value = false
    notice.value = ''
    view.value = 'home'
    await loadHome()
  }
  await nextTick()
  if (m) top.value?.scrollIntoView({ block: 'start' })
}

onMounted(() => {
  try { ticketKeys = JSON.parse(readStore(TICKETS_KEY)) || [] } catch (e) { ticketKeys = [] }
  playerKey = readStore(PLAYER_KEY) || ''
  const wanted = new URLSearchParams(location.search).get('kind') // /support?kind=appeal のような案内のリンク
  if (Object.hasOwn(KINDS, wanted || '')) kind.value = wanted
  ready.value = true
  window.addEventListener('hashchange', route)
  route()
})
onUnmounted(() => {
  window.removeEventListener('hashchange', route)
  for (const url of [...Object.values(pictures), ...form.images.map((i) => i.url), ...reply.images.map((i) => i.url)]) URL.revokeObjectURL(url)
})

const formatDate = (ms) => new Date(ms).toLocaleString('ja-JP', { timeZone: 'Asia/Tokyo', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })
</script>

<template>
  <div ref="top" class="support">
    <template v-if="view === 'home'">
      <p>
        バグ報告・要望・通報・BAN の異議・質問を、運営に直接送れます。
        Discord もアカウント登録も要りません。返信はこのサイトの受付ページに届きます。
      </p>

      <section v-if="mine.length || mineError" class="box" aria-labelledby="s-mine">
        <h2 id="s-mine">自分の受付</h2>
        <p v-if="mineError" class="error" role="alert">{{ mineError }}</p>
        <ul class="mine">
          <li v-for="t in mine" :key="t.id">
            <a :href="hrefOf(t.id)">
              <span class="chip" :class="`is-${t.status}`">{{ t.statusLabel }}</span>
              <span class="mine-title">{{ t.title }}</span>
              <span class="sub">#{{ t.id }}　{{ formatDate(t.updatedAt) }}</span>
            </a>
          </li>
        </ul>
      </section>

      <section class="box" aria-labelledby="s-link">
        <h2 id="s-link">マイクラと連携する <small>しなくても送れます</small></h2>
        <template v-if="player">
          <p>
            <b>{{ player.name }}</b> として連携しています。
            <button type="button" class="text-button" @click="unlink">連携を外す</button>
          </p>
          <p v-if="player.method === 'name'" class="sub">名前だけで確かめた連携なので、ほかの端末で送った受付は出ません。</p>
        </template>
        <form v-else-if="link.name" @submit.prevent="sendCode(true)">
          <p><b>{{ link.name }}</b> として連携しますか？</p>
          <div class="actions">
            <button type="submit" class="button" :disabled="link.busy">連携する</button>
            <button type="button" class="button is-plain" @click="link.name = ''">やめる</button>
          </div>
        </form>
        <form v-else @submit.prevent="sendCode(false)">
          <p class="sub">連携すると、本人からの受付だと運営に伝わり、ほかの端末でも自分の受付を見られます。</p>
          <ul class="sub">
            <li>ゲームに入れる人：ゲーム内で <code>./link</code> と打つと、コードが出ます</li>
            <li>BAN された人：サーバーに入ろうとすると、BAN の画面にコードが出ます</li>
          </ul>
          <div class="code-row">
            <input v-model="link.code" type="text" aria-label="8文字のコード" placeholder="8文字のコード" maxlength="10" autocomplete="off" autocapitalize="characters" spellcheck="false" required>
            <button type="submit" class="button" :disabled="link.busy">確かめる</button>
          </div>
          <p class="sub">コードを人に教えないでください。教えた相手が、あなたとして受付を見られるようになります。</p>
        </form>
        <p v-if="link.error" class="error" role="alert">{{ link.error }}</p>
      </section>

      <form class="box" aria-labelledby="s-form" @submit.prevent="submit">
        <h2 id="s-form">送る</h2>
        <fieldset class="kinds">
          <legend>種類</legend>
          <label v-for="(k, key) in KINDS" :key="key" :class="{ on: kind === key }">
            <input v-model="kind" type="radio" name="kind" :value="key" :disabled="!ready">
            <span><b>{{ k.label }}</b><small>{{ k.note }}</small></span>
          </label>
        </fieldset>

        <template v-if="spec">
          <details v-if="kind === 'bug' && openBugs.length" class="known">
            <summary>もう分かっている不具合（{{ openBugs.length }}件）を先に見る</summary>
            <ul><li v-for="b in openBugs" :key="b.id">{{ b.issue }}</li></ul>
            <p class="sub">ここにあるものは、送らなくても大丈夫です。</p>
          </details>

          <label v-if="spec.report" class="field">
            <span>相手の名前 <em>必須</em></span>
            <input v-model="form.target" type="text" maxlength="60" required>
          </label>
          <label v-if="spec.title" class="field">
            <span>件名 <em>必須</em></span>
            <input v-model="form.title" type="text" maxlength="100" required>
          </label>
          <div v-if="spec.category" class="pair">
            <label class="field">
              <span>分類</span>
              <select v-model="form.category"><option value="">選ばない</option><option v-for="c in CATEGORIES" :key="c">{{ c }}</option></select>
            </label>
            <label v-if="spec.frequency" class="field">
              <span>どのくらい起きるか</span>
              <select v-model="form.frequency"><option value="">選ばない</option><option v-for="f in FREQUENCIES" :key="f">{{ f }}</option></select>
            </label>
          </div>
          <div v-if="spec.report" class="pair">
            <label class="field"><span>日時</span><input v-model="form.when" type="text" maxlength="60" placeholder="12/22 の 21時ごろ"></label>
            <label class="field"><span>場所</span><input v-model="form.place" type="text" maxlength="60" placeholder="座標や国の名前"></label>
          </div>
          <label class="field">
            <span>{{ spec.body }} <em>必須</em></span>
            <textarea v-model="form.body" rows="7" maxlength="4000" :placeholder="spec.placeholder" required></textarea>
          </label>
          <p v-if="player" class="sub">ゲーマータグ：{{ player.name }}（連携中）</p>
          <label v-else-if="spec.tag" class="field">
            <span>あなたのゲーマータグ <em v-if="spec.tag === 'required'">必須</em></span>
            <input v-model="form.gamertag" type="text" maxlength="32" autocomplete="off" :required="spec.tag === 'required'">
          </label>
          <!-- 人には見えない欄。機械が埋めてきたら送らせない -->
          <div class="trap" aria-hidden="true"><input v-model="form.website" type="text" name="website" tabindex="-1" autocomplete="off"></div>

          <div class="field">
            <span>画像（{{ MAX_IMAGES }}枚まで。動画は内容の欄に URL を書いてください）</span>
            <div class="images">
              <span v-for="(image, i) in form.images" :key="image.url" class="thumb">
                <img :src="image.url" alt="選んだ画像">
                <button type="button" :aria-label="`${i + 1}枚目の画像を外す`" @click="dropImage(form, i)">×</button>
              </span>
              <label v-if="form.images.length < MAX_IMAGES" class="pick">画像を選ぶ<input type="file" accept="image/*" multiple @change="pickImages($event, form)"></label>
            </div>
            <p v-if="form.imageError" class="error" role="alert">{{ form.imageError }}</p>
          </div>

          <div class="privacy">
            <p>送った内容は、運営が対応のためにだけ使います。<b>本名・住所・電話番号・パスワードは書かないでください。</b></p>
            <p>
              対応が終わってから180日で、画像<template v-if="kind !== 'bug' && kind !== 'request'">・本文・名前</template>を消します。
              <template v-if="kind === 'report' || kind === 'appeal'">通報と異議を見られるのは、運営の中でも担当の人だけです。</template>
            </p>
          </div>
          <p v-if="formError" class="error" role="alert">{{ formError }}</p>
          <button type="submit" class="button" :disabled="sending">{{ sending ? '送っています…' : '送る' }}</button>
        </template>
      </form>
    </template>

    <template v-else>
      <p><a href="#">← 受付の一覧に戻る</a></p>
      <div v-if="justSent && ticket" class="box sent" role="status">
        <p><b>送りました。受付番号は #{{ ticket.id }} です。</b></p>
        <p>返信はこのページに出ます。このブラウザなら「自分の受付」からいつでも開けます。ほかの端末で見るなら、この URL を控えてください。<template v-if="!player">なくすと、送った内容を見られなくなります。</template></p>
        <button type="button" class="button is-plain" @click="copyUrl">{{ copied ? 'コピーしました' : 'URL をコピー' }}</button>
        <p class="sub">URL を知っている人は、この受付を読み書きできます。人に見せないでください。</p>
      </div>
      <p v-if="notice" class="error" role="alert">{{ notice }}</p>
      <p v-if="ticketError" class="error" role="alert">{{ ticketError }}</p>
      <p v-else-if="!ticket">読み込んでいます…</p>
      <article v-if="ticket" class="box">
        <h2>{{ ticket.title }}</h2>
        <p class="meta">
          <span class="chip" :class="`is-${ticket.status}`">{{ ticket.statusLabel }}</span>
          <span>#{{ ticket.id }}　{{ ticket.kindLabel }}　{{ formatDate(ticket.createdAt) }}</span>
          <button type="button" class="text-button" @click="loadTicket">最新にする</button>
        </p>
        <p v-if="ticket.purged" class="sub">保存期限が過ぎたので、中身を消しました。</p>
        <template v-else>
          <dl v-if="ticket.extra.length || ticket.gamertag">
            <template v-if="ticket.gamertag"><dt>ゲーマータグ</dt><dd>{{ ticket.gamertag }}</dd></template>
            <template v-for="x in ticket.extra" :key="x.key"><dt>{{ x.label }}</dt><dd>{{ x.value }}</dd></template>
          </dl>
          <p class="text">{{ ticket.body }}</p>
          <div class="images"><a v-for="f in filesOf(null)" :key="f.id" :href="pictures[f.id]" target="_blank" class="thumb"><img v-if="pictures[f.id]" :src="pictures[f.id]" alt="付けた画像"></a></div>
        </template>

        <div v-for="m in ticket.messages" :key="m.id" class="message" :class="{ staff: m.side === 'staff' }">
          <p class="meta"><b>{{ m.side === 'staff' ? '運営' : 'あなた' }}</b><span>{{ formatDate(m.ts) }}</span></p>
          <p class="text">{{ m.body }}</p>
          <div class="images"><a v-for="f in filesOf(m.id)" :key="f.id" :href="pictures[f.id]" target="_blank" class="thumb"><img v-if="pictures[f.id]" :src="pictures[f.id]" alt="付けた画像"></a></div>
        </div>

        <form class="reply" @submit.prevent="sendReply">
          <label class="field"><span>追加で書く</span><textarea v-model="reply.body" rows="4" maxlength="2000" required></textarea></label>
          <div class="images">
            <span v-for="(image, i) in reply.images" :key="image.url" class="thumb">
              <img :src="image.url" alt="選んだ画像">
              <button type="button" :aria-label="`${i + 1}枚目の画像を外す`" @click="dropImage(reply, i)">×</button>
            </span>
            <label v-if="reply.images.length < MAX_IMAGES" class="pick">画像を選ぶ<input type="file" accept="image/*" multiple @change="pickImages($event, reply)"></label>
          </div>
          <p v-if="reply.imageError || reply.error" class="error" role="alert">{{ reply.error || reply.imageError }}</p>
          <button type="submit" class="button" :disabled="reply.busy">{{ reply.busy ? '送っています…' : '送る' }}</button>
        </form>
      </article>
    </template>
  </div>
</template>

<style scoped>
.support { scroll-margin-top: calc(var(--vp-nav-height) + 16px); }
.support .box {
  margin-top: 1.25rem;
  padding: 1.25rem;
  border-radius: 8px;
  background-color: var(--vp-c-bg-soft);
}
.support .box h2 {
  margin: 0 0 0.75rem;
  padding: 0;
  border: none;
  font-size: 1.15rem;
  line-height: 1.5;
  overflow-wrap: anywhere;
}
.support .box h2::before { display: none; } /* 本文の見出しの飾りは、箱の中では重なる */
.support .box h2 small { margin-left: 0.5rem; color: var(--vp-c-text-2); font-size: 0.8rem; font-weight: normal; }
.support .box p { margin: 0.5rem 0; line-height: 1.7; }
.support .sub { color: var(--vp-c-text-2); font-size: 0.875rem; }
.support ul.sub { margin: 0.5rem 0; }
.support .error { color: var(--vp-c-danger-1); font-weight: bold; }
.support .sent { border-left: 3px solid var(--vp-c-brand-1); }

.support input[type='text'],
.support select,
.support textarea {
  width: 100%;
  padding: 0.6rem 0.75rem;
  border: 1px solid var(--vp-c-border);
  border-radius: 8px;
  background-color: var(--vp-c-bg);
  color: var(--vp-c-text-1);
  font-size: 16px; /* 16px より小さいと、iPhone で入力のときに画面が拡大される */
  line-height: 1.6;
}
.support select { appearance: auto; }
.support textarea { resize: vertical; }
.support :is(input, select, textarea, button, .pick):focus-visible,
.support .pick:focus-within { outline: 2px solid var(--vp-c-brand-1); outline-offset: 1px; }
.field { display: block; margin-top: 1rem; }
.field > span { display: block; margin-bottom: 0.35rem; font-size: 0.9rem; font-weight: bold; }
.field em { margin-left: 0.35rem; color: var(--vp-c-danger-1); font-size: 0.75rem; font-style: normal; }
.pair { display: grid; grid-template-columns: 1fr 1fr; gap: 0 1rem; }

.kinds { display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: 0.5rem; margin: 0; padding: 0; border: 0; }
.kinds legend { margin-bottom: 0.35rem; font-size: 0.9rem; font-weight: bold; }
.kinds label {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  padding: 0.6rem 0.75rem;
  border: 1px solid var(--vp-c-border);
  border-radius: 8px;
  background-color: var(--vp-c-bg);
  cursor: pointer;
}
.kinds label.on { border-color: var(--vp-c-brand-1); background-color: var(--vp-c-brand-soft); }
.kinds b, .kinds small { display: block; line-height: 1.5; }
.kinds small { color: var(--vp-c-text-2); }
.known { margin-top: 1rem; font-size: 0.9rem; }
.known summary { cursor: pointer; font-weight: bold; }
.trap { position: absolute; left: -9999px; width: 1px; height: 1px; overflow: hidden; }
.privacy { margin-top: 1.25rem; font-size: 0.875rem; }

.button {
  min-height: 44px;
  padding: 0 1.5rem;
  border: 1px solid var(--vp-button-brand-bg);
  border-radius: 8px;
  background-color: var(--vp-button-brand-bg);
  color: var(--vp-button-brand-text);
  font-weight: bold;
}
.button.is-plain { border-color: var(--vp-c-border); background-color: var(--vp-c-bg); color: var(--vp-c-text-1); }
.button:disabled { opacity: 0.55; cursor: wait; }
form > .button { margin-top: 1rem; }
.actions, .code-row { display: flex; flex-wrap: wrap; gap: 0.5rem; }
.support .code-row input { flex: 1; min-width: 180px; max-width: 260px; font-family: var(--vp-font-family-mono); text-transform: uppercase; }
.support .code-row input::placeholder { text-transform: none; }
.text-button { padding: 0.25rem; color: var(--vp-c-brand-1); font-size: 0.875rem; text-decoration: underline; }

.images { display: flex; flex-wrap: wrap; gap: 0.5rem; }
.thumb { position: relative; display: block; width: 120px; height: 90px; border: 1px solid var(--vp-c-divider); border-radius: 8px; background-color: var(--vp-c-bg); overflow: hidden; }
.thumb img { width: 100%; height: 100%; margin: 0; object-fit: cover; }
.thumb button { position: absolute; top: 0; right: 0; width: 32px; height: 32px; background-color: rgba(0, 0, 0, 0.65); color: #fff; font-size: 1.1rem; }
.pick { display: grid; place-items: center; width: 120px; height: 90px; border: 1px dashed var(--vp-c-border); border-radius: 8px; color: var(--vp-c-text-2); font-size: 0.875rem; cursor: pointer; }
.pick input { position: absolute; width: 1px; height: 1px; opacity: 0; }

.support .mine { margin: 0; padding: 0; list-style: none; }
.support .mine li { margin: 0; }
.mine li + li { border-top: 1px solid var(--vp-c-divider); }
.mine a { display: flex; flex-wrap: wrap; align-items: center; gap: 0.25rem 0.75rem; padding: 0.65rem 0; color: var(--vp-c-text-1); text-decoration: none; }
.mine a:hover .mine-title { text-decoration: underline; }
.mine-title { flex: 1; min-width: 150px; font-weight: bold; overflow-wrap: anywhere; }
.chip { flex-shrink: 0; padding: 0.1rem 0.6rem; border-radius: 999px; background-color: var(--vp-c-default-soft); color: var(--vp-c-text-2); font-size: 0.8rem; font-weight: bold; }
.chip.is-doing, .chip.is-waiting { background-color: var(--vp-c-brand-soft); color: var(--vp-c-brand-1); }

.support .meta { display: flex; flex-wrap: wrap; align-items: center; gap: 0.25rem 0.75rem; color: var(--vp-c-text-2); font-size: 0.875rem; }
.text { white-space: pre-wrap; overflow-wrap: anywhere; }
.support dl { display: grid; grid-template-columns: auto 1fr; gap: 0.25rem 1rem; margin: 0.75rem 0; font-size: 0.9rem; }
.support dt { color: var(--vp-c-text-2); }
.support dd { margin: 0; overflow-wrap: anywhere; }
.message { margin-top: 1rem; padding: 0.5rem 1rem; border-left: 3px solid var(--vp-c-divider); }
.message.staff { border-left-color: var(--vp-c-brand-1); background-color: var(--vp-c-bg); }
.reply { margin-top: 1.5rem; padding-top: 0.5rem; border-top: 1px solid var(--vp-c-divider); }
.reply .images { margin-top: 0.75rem; }

@media (max-width: 640px) {
  .support .box { padding: 1rem; }
  .pair { grid-template-columns: 1fr; }
  form > .button { width: 100%; }
}
</style>
