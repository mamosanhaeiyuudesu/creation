<template>
  <div class="kk-stars">
    <div class="kk-stars-head">
      <NuxtLink to="/" class="kk-back" title="一覧へ" aria-label="一覧へ">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
      </NuxtLink>
      <h1 class="kk-stars-h1">
        <svg class="kk-stars-h1-icon" viewBox="0 0 24 24" aria-hidden="true"><path :d="STAR_PATH" /></svg>
        お気に入り
      </h1>
      <span v-if="loaded" class="kk-note">{{ filter.tag || filter.tasksOnly ? `${shownCount} / ${count}件` : `${count}件` }}</span>
    </div>

    <p v-if="errorMessage" class="kk-notice kk-notice--warn mt-2">{{ errorMessage }}</p>

    <section class="kk-card kk-stars-card mt-3">
      <!-- 絞り込み。タグは議事録のタグ（★の項目ごとのタグは持たない）。選んだものは URL（?tag= ?only=tasks）に残す -->
      <div v-if="count" class="kk-stars-filter">
        <div class="kk-stars-chips" role="group" aria-label="絞り込む">
          <button type="button" class="kk-stars-chip" :class="{ 'is-on': !filter.tag && !filter.tasksOnly }" @click="setFilter('', false)">
            すべて<span class="kk-stars-count">{{ count }}</span>
          </button>
          <button
            v-if="taskCount"
            type="button"
            class="kk-stars-chip kk-stars-chip--task"
            :class="{ 'is-on': filter.tasksOnly }"
            :aria-pressed="filter.tasksOnly"
            @click="setFilter(filter.tag, !filter.tasksOnly)"
          >
            やることだけ<span class="kk-stars-count">{{ taskCount }}</span>
          </button>
          <span v-if="tagCounts.length" class="kk-stars-sep" aria-hidden="true" />
          <button
            v-for="t in tagCounts"
            :key="t.tag"
            type="button"
            class="kk-stars-chip"
            :class="{ 'is-on': filter.tag === t.tag }"
            @click="setFilter(filter.tag === t.tag ? '' : t.tag, filter.tasksOnly)"
          >
            #{{ t.tag }}<span class="kk-stars-count">{{ t.count }}</span>
          </button>
        </div>
      </div>

      <p v-if="!loaded" class="kk-lead kk-stars-empty">読み込んでいます…</p>
      <div v-else-if="!count" class="kk-stars-empty">
        <p class="kk-lead m-0">まだお気に入りはありません。</p>
        <p class="kk-note m-0 mt-1">議事録の「決まったこと」「やること」「話し合ったこと」の番号の下にある ☆ を押すと、ここにまとまります。</p>
      </div>
      <p v-else-if="!shownCount" class="kk-lead kk-stars-empty">この条件のお気に入りはありません。</p>

      <!-- やることだけ: 期限の近い順に1列で（期限の無いものは最後）。どの議事録のものかは各行に出す -->
      <ul v-else-if="filter.tasksOnly" class="kk-stars-list">
        <li v-for="row in taskRows" :key="`${row.group.recordId}-${row.item.index}`" class="kk-star-row">
          <NuxtLink :to="itemLink(row.group, row.item)" class="kk-star-link">
            <span class="kk-star-text">{{ row.item.text }}</span>
            <span class="kk-star-meta">
              <span v-if="row.item.dueDate" class="kk-star-due">{{ dueLabel(row.item.dueDate) }}まで</span>
              <span v-if="row.item.assignee">{{ row.item.assignee }}</span>
              <span class="kk-star-from">{{ row.group.title || recordName(row.group.mode) }}（{{ dateLabel(row.group) }}）</span>
            </span>
          </NuxtLink>
          <button type="button" class="kk-star-btn" :disabled="busyKey === keyOf(row.group, row.item)" aria-label="お気に入りから外す" title="お気に入りから外す" @click="unstar(row.group, row.item)">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="STAR_PATH" /></svg>
          </button>
        </li>
      </ul>

      <!-- ふだん: 会議の日の新しい順に月ごと、その中を議事録ごとにまとめる -->
      <template v-else>
        <section v-for="m in months" :key="m.key" class="kk-stars-month">
          <h2 class="kk-stars-month-label">{{ m.label }}</h2>
          <article v-for="g in m.items" :key="g.recordId" class="kk-stars-record">
            <NuxtLink :to="`/records/${g.recordId}`" class="kk-stars-record-head">
              <span class="kk-stars-record-title">{{ g.title || recordName(g.mode) }}</span>
              <span class="kk-note">{{ dateLabel(g) }}</span>
              <span v-for="t in g.tags" :key="t" class="kk-stars-record-tag">#{{ t }}</span>
            </NuxtLink>
            <ul class="kk-stars-list">
              <li v-for="item in g.items" :key="`${item.section}-${item.index}`" class="kk-star-row">
                <NuxtLink :to="itemLink(g, item)" class="kk-star-link">
                  <span class="kk-star-kind" :class="`is-${item.section}`">{{ minutesLabel(item.section, g.mode) }}</span>
                  <span class="kk-star-text">{{ item.text }}</span>
                  <span v-if="item.note" class="kk-star-note">{{ item.note }}</span>
                  <span v-if="item.section === 'taskCandidates' && (item.dueDate || item.assignee)" class="kk-star-meta">
                    <span v-if="item.dueDate" class="kk-star-due">{{ dueLabel(item.dueDate) }}まで</span>
                    <span v-if="item.assignee">{{ item.assignee }}</span>
                  </span>
                </NuxtLink>
                <button type="button" class="kk-star-btn" :disabled="busyKey === keyOf(g, item)" aria-label="お気に入りから外す" title="お気に入りから外す" @click="unstar(g, item)">
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="STAR_PATH" /></svg>
                </button>
              </li>
            </ul>
          </article>
        </section>
      </template>
    </section>
  </div>
</template>

<script setup lang="ts">
import { SERVICE } from '~/config/service'
import { minutesLabel, recordName } from '~/config/minutesLabels'
import { apiMessage } from '~/utils/apiMessage'
import { formatMeetingDate } from '~/utils/formatDate'
import { groupByMonth } from '~/utils/sortRecords'
import type { StarGroup, StarItem } from '~/utils/stars'

useHead({ title: `お気に入り — ${SERVICE.name}` })

const STAR_PATH = 'M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z'

const route = useRoute()
const router = useRouter()
const { isLoggedIn, authedFetch, waitReady } = useAuth()
const { groups, loaded, count, load } = useStars()
const errorMessage = ref('')

// ── 絞り込み（URL に残す＝項目を開いて戻っても絞り込んだまま） ──
const filter = computed(() => ({
  tag: String(route.query.tag ?? ''),
  tasksOnly: route.query.only === 'tasks',
}))
function setFilter(tag: string, tasksOnly: boolean) {
  const query: Record<string, string> = {}
  if (tag) query.tag = tag
  if (tasksOnly) query.only = 'tasks'
  router.replace({ query })
}

/** タグごとの★の数（多い順・同数なら名前順） */
const tagCounts = computed(() => {
  const counts = new Map<string, number>()
  for (const g of groups.value) for (const t of g.tags) counts.set(t, (counts.get(t) ?? 0) + g.items.length)
  return [...counts.entries()]
    .map(([tag, n]) => ({ tag, count: n }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag, 'ja'))
})
const taskCount = computed(() =>
  groups.value.reduce((n, g) => n + g.items.filter((i) => i.section === 'taskCandidates').length, 0)
)

/** 絞り込んだあとの議事録ごとのまとまり（★が残らない議事録は落とす） */
const filtered = computed<StarGroup[]>(() =>
  groups.value
    .filter((g) => !filter.value.tag || g.tags.includes(filter.value.tag))
    .map((g) => ({ ...g, items: filter.value.tasksOnly ? g.items.filter((i) => i.section === 'taskCandidates') : g.items }))
    .filter((g) => g.items.length)
)
const shownCount = computed(() => filtered.value.reduce((n, g) => n + g.items.length, 0))
const months = computed(() => groupByMonth(filtered.value))

/** やることだけのときの並び: 期限の近い順、期限の無いものは最後（その中は会議の日の新しい順） */
const taskRows = computed(() =>
  filtered.value
    .flatMap((group) => group.items.map((item) => ({ group, item })))
    .sort((a, b) => {
      const da = a.item.dueDate
      const db = b.item.dueDate
      if (da && db) return da.localeCompare(db)
      if (da) return -1
      if (db) return 1
      return (b.group.date || '').localeCompare(a.group.date || '')
    })
)

function dateLabel(g: StarGroup) {
  return formatMeetingDate(g.date, g.createdAt)
}

/** 期限を「12/5」の形に（今年でなければ年も） */
function dueLabel(ymd: string) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd)
  if (!m) return ymd
  const thisYear = String(new Date().getFullYear())
  return `${m[1] === thisYear ? '' : `${m[1]}/`}${Number(m[2])}/${Number(m[3])}`
}

function itemLink(g: StarGroup, item: StarItem) {
  return { path: `/records/${g.recordId}`, query: { star: `${item.section}-${item.index}` } }
}

// ── ★を外す ──
const busyKey = ref('')
const keyOf = (g: StarGroup, item: StarItem) => `${g.recordId}-${item.section}-${item.index}`

async function unstar(g: StarGroup, item: StarItem) {
  errorMessage.value = ''
  busyKey.value = keyOf(g, item)
  try {
    await authedFetch('/api/stars/unstar', {
      method: 'POST',
      body: { recordId: g.recordId, section: item.section, index: item.index, text: item.text },
    })
  } catch (e) {
    errorMessage.value = apiMessage(e, 'お気に入りから外せませんでした。もう一度お試しください。')
  }
  // うまくいってもいかなくても読み直す（議事録のほうが変わっていたときも、今の★に合わせる）
  await load().catch(() => {})
  busyKey.value = ''
}

async function init() {
  try {
    await load()
  } catch (e) {
    errorMessage.value = apiMessage(e, 'お気に入りを読み込めませんでした。画面を開き直してお試しください。')
  }
}

onMounted(async () => {
  await waitReady()
  if (!isLoggedIn.value) {
    await router.replace('/')
    return
  }
  // 開くたびに読み直す（確認画面で★を付け外しした直後でも、今の状態を出す）
  await init()
})
</script>

<style scoped>
.kk-stars {
  max-width: 820px;
}
.kk-stars-head {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}
.kk-stars-h1 {
  margin: 0;
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  font-size: 18px;
  font-weight: 700;
}
.kk-stars-h1-icon {
  width: 20px;
  height: 20px;
  fill: var(--kk-star);
  stroke: var(--kk-star);
  stroke-width: 1.5;
  stroke-linejoin: round;
}
.kk-back {
  width: 30px;
  height: 30px;
  flex: none;
  border-radius: 8px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--kk-ink-soft);
}
.kk-back:hover {
  background: var(--kk-accent-soft);
  color: var(--kk-accent-strong);
}
.kk-back svg {
  width: 18px;
  height: 18px;
  fill: none;
  stroke: currentColor;
  stroke-width: 2.2;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.kk-stars-card {
  overflow: hidden;
}
.kk-stars-empty {
  padding: 1.25rem 1rem;
  margin: 0;
}

/* 絞り込み（ホームの一覧のタグの行とそろえる） */
.kk-stars-filter {
  padding: 0.5rem 1rem;
  border-bottom: 1px solid var(--kk-line);
}
.kk-stars-chips {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  overflow-x: auto;
  scrollbar-width: thin;
}
.kk-stars-chip {
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  height: 28px;
  padding: 0 0.7rem;
  border: 1px solid var(--kk-line);
  border-radius: 999px;
  background: var(--kk-panel);
  font-family: inherit;
  font-size: 12.5px;
  color: var(--kk-ink-soft);
  white-space: nowrap;
  cursor: pointer;
}
.kk-stars-chip:hover {
  border-color: var(--kk-accent);
}
.kk-stars-chip.is-on {
  border-color: var(--kk-accent);
  background: var(--kk-accent);
  color: #fff;
  font-weight: 700;
}
.kk-stars-count {
  font-size: 11px;
  opacity: 0.7;
}
.kk-stars-sep {
  flex: none;
  width: 1px;
  height: 18px;
  background: var(--kk-line);
  margin: 0 0.15rem;
}

/* 月の見出し・議事録ごとのまとまり */
.kk-stars-month-label {
  margin: 0;
  padding: 0.4rem 1rem;
  font-size: 12px;
  font-weight: 700;
  color: var(--kk-ink-soft);
  background: var(--kk-sunken);
  border-bottom: 1px solid var(--kk-line);
}
.kk-stars-record {
  border-bottom: 1px solid var(--kk-line);
}
.kk-stars-record-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0.25rem 0.6rem;
  padding: 0.6rem 1rem 0.2rem;
  color: inherit;
  text-decoration: none;
}
.kk-stars-record-head:hover .kk-stars-record-title {
  color: var(--kk-accent-strong);
  text-decoration: underline;
}
.kk-stars-record-title {
  font-size: 14px;
  font-weight: 700;
}
.kk-stars-record-tag {
  font-size: 11.5px;
  color: var(--kk-accent-strong);
}

/* ★の1件 */
.kk-stars-list {
  list-style: none;
  margin: 0;
  padding: 0.15rem 0.5rem 0.5rem;
}
.kk-stars > .kk-stars-card > .kk-stars-list {
  padding-top: 0.5rem;
}
.kk-star-row {
  display: flex;
  align-items: flex-start;
  gap: 0.25rem;
  border-radius: 8px;
}
.kk-star-row:hover {
  background: var(--kk-star-soft);
}
.kk-star-link {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
  padding: 0.45rem 0.5rem;
  color: inherit;
  text-decoration: none;
}
.kk-star-kind {
  align-self: flex-start;
  font-size: 11px;
  font-weight: 700;
  line-height: 1;
  padding: 0.2rem 0.45rem;
  border-radius: 4px;
  background: var(--kk-accent-soft);
  color: var(--kk-accent-strong);
}
.kk-star-kind.is-taskCandidates {
  background: var(--kk-cta-soft);
  color: var(--kk-cta-ink);
}
.kk-star-text {
  font-size: 14px;
  font-weight: 700;
  line-height: 1.6;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
/* 補足は2行まで（全文は議事録を開いて読む） */
.kk-star-note {
  font-size: 13px;
  color: var(--kk-ink-soft);
  line-height: 1.6;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.kk-star-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 0.15rem 0.7rem;
  font-size: 12px;
  color: var(--kk-ink-soft);
}
.kk-star-due {
  font-weight: 700;
  color: var(--kk-cta-ink);
}
.kk-star-from {
  color: var(--kk-ink-faint);
}
.kk-star-btn {
  flex: none;
  width: 34px;
  height: 34px;
  margin-top: 0.25rem;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--kk-star);
  cursor: pointer;
}
.kk-star-btn svg {
  width: 18px;
  height: 18px;
  fill: currentColor;
  stroke: currentColor;
  stroke-width: 1.5;
  stroke-linejoin: round;
}
.kk-star-btn:hover {
  background: var(--kk-panel);
}
.kk-star-btn:disabled {
  opacity: 0.4;
  cursor: default;
}
</style>
