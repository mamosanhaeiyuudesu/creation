<script setup lang="ts">
definePageMeta({ ssr: false })

useHead({ title: '横浜市会・直近の傾向（試作）' })

import type { AiTopic, Trend, TrendTerm } from '~/utils/data'

/** 前回の定例会でこの回数未満なら「新しく出てきた話題」として色を変える。 */
const NEW_TOPIC_BELOW = 3
const COLOR_NEW = '#c2410c'
const COLOR_CONTINUING = '#134c9c'

const route = useRoute()
const router = useRouter()

const current = ref<Trend | null>(null)
const loading = ref(true)
const loadError = ref('')
const selectedWord = ref<string | null>((route.query.word as string) || null)
const aiWord = ref<string | null>(null)
const aiTopics = ref<AiTopic[]>([])
const aiLoading = ref(false)
const isMobile = ref(false) // 767px以下＝文字を小さくする
const isStacked = ref(false) // 1023px以下＝詳細がワードクラウドの下に回る
const detailRef = ref<HTMLElement | null>(null)
const showHint = ref(false)

const terms = computed(() => current.value?.terms ?? [])
const selectedTerm = computed(() => terms.value.find(t => t.term === selectedWord.value) ?? null)

const isNew = (t: TrendTerm) => t.prevCount < NEW_TOPIC_BELOW

// バズ度の平方根で文字の大きさを決める（そのままだと1位だけが極端に大きくなる）
const cloudWords = computed(() => {
  const list = terms.value
  if (!list.length) return []
  const [minSize, maxSize, maxWidth] = isMobile.value ? [12, 30, 320] : [14, 46, 640]
  const hi = Math.sqrt(list[0]!.buzz)
  const lo = Math.sqrt(list[list.length - 1]!.buzz)
  return list.map((t) => {
    const r = hi > lo ? (Math.sqrt(t.buzz) - lo) / (hi - lo) : 1
    const size = Math.min(Math.round(minSize + r * (maxSize - minSize)), Math.floor(maxWidth / t.term.length))
    return {
      name: t.term,
      size,
      color: isNew(t) ? COLOR_NEW : COLOR_CONTINUING,
      title: `${t.term}：今回 ${t.count}回`,
    }
  })
})

// 定例会の開かれた日（byDay は日付順）
const period = computed(() => {
  const days = Object.keys(terms.value[0]?.byDay ?? {})
  return days.length ? `${days[0]}〜${days[days.length - 1]}` : ''
})

// ── 読み込み ──────────────────────────────────────

async function load() {
  try {
    current.value = await $fetch<Trend>('/data/trend.json')
  } catch {
    loadError.value = '読み込みに失敗しました。scripts/build-data.py でデータを作ってから再読み込みしてください。'
  } finally {
    loading.value = false
  }
}

// state → URL 同期
watch(selectedWord, () => {
  router.replace({ query: selectedWord.value ? { word: selectedWord.value } : {} })
})

// ── 語を選ぶ・AI解説 ──────────────────────────────

function selectWord(word: string) {
  if (selectedWord.value === word) {
    selectedWord.value = null
    aiWord.value = null
    aiTopics.value = []
  } else {
    selectedWord.value = word
    fetchAi(word)
  }
  // 縦並びのときは詳細がワードクラウドの下にあり気づきにくいので、そこまで送る
  if (selectedWord.value && isStacked.value) {
    nextTick(() => detailRef.value?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
  }
}

async function fetchAi(word: string) {
  aiWord.value = word
  aiTopics.value = []
  aiLoading.value = true
  try {
    const topics = await fetchSummary(word)
    if (aiWord.value === word) aiTopics.value = topics
  } catch (e) {
    if (aiWord.value === word) aiTopics.value = [{ title: 'AI分析を取得できませんでした', body: aiErrorMessage(e) }]
  } finally {
    if (aiWord.value === word) aiLoading.value = false
  }
}

onMounted(async () => {
  document.addEventListener('click', () => { showHint.value = false })
  const mq = window.matchMedia('(max-width: 767px)')
  isMobile.value = mq.matches
  mq.addEventListener('change', (e) => { isMobile.value = e.matches })
  const stacked = window.matchMedia('(max-width: 1023px)')
  isStacked.value = stacked.matches
  stacked.addEventListener('change', (e) => { isStacked.value = e.matches })

  await load()
  // ?word= 付きで開いたときは、その語を押したのと同じ状態（AI分析まで実行）にする
  if (selectedWord.value) {
    if (selectedTerm.value) {
      fetchAi(selectedWord.value)
      if (isStacked.value) nextTick(() => detailRef.value?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
    } else {
      selectedWord.value = null
    }
  }
})
</script>

<template>
  <div class="min-h-screen overflow-x-hidden page-bg">
    <YokohamaHeader active-page="trend" />

    <!-- Loading -->
    <div v-if="loading" class="flex flex-col justify-center items-center py-[72px] px-6 gap-3">
      <span class="w-8 h-8 rounded-full border-2 border-[#1d6fd6]/20 border-t-[#1d6fd6] animate-spin block" />
      <span class="text-[12px] text-[#8593a3]">読み込み中…</span>
    </div>

    <div v-else-if="loadError || !current" class="max-w-[640px] mx-auto px-4 py-16 text-center">
      <p class="text-[14px] text-[#4b5868] leading-relaxed m-0">
        {{ loadError }}
      </p>
    </div>

    <!-- Main content -->
    <!-- 右の詳細パネルが400px固定なので、2列にするのは1024px以上（768pxで2列にするとワードクラウドが潰れる） -->
    <div v-else class="max-w-[1400px] mx-auto px-3 md:px-6 pt-[11px] pb-8 flex flex-col lg:flex-row gap-3 items-start">

      <!-- Word cloud -->
      <section class="card w-full lg:flex-1 min-w-0">
        <div class="px-4 md:px-5 pt-4 pb-3 border-b border-[#dbe4ef]">
          <div class="flex items-start gap-x-3 gap-y-2 flex-wrap">
            <div class="min-w-0 w-full md:w-auto md:flex-1">
              <span class="text-[12px] font-bold text-[#4b5868]">直近の傾向</span>
              <h2 class="m-0 mt-1 text-[17px] md:text-[20px] font-bold text-[#1f2a37] leading-snug">
                {{ current.session }}<span class="text-[#6b7888] font-semibold text-[14px] md:text-[16px]">（{{ period }}）</span>でよく議論された言葉
              </h2>
            </div>
          </div>
          <div class="mt-2 flex items-center gap-x-4 gap-y-1 flex-wrap text-[11.5px] text-[#4b5868]">
            <span class="flex items-center gap-1.5"><span class="legend-dot" :style="{ background: COLOR_NEW }" />新しく出てきた話題</span>
            <span class="flex items-center gap-1.5">
              <span class="legend-dot" :style="{ background: COLOR_CONTINUING }" />前回（{{ current.prev }}）から続く話題
            </span>
            <!-- 説明ポップアップ -->
            <div class="relative ml-auto shrink-0">
              <button
                class="hint-btn"
                :class="{ 'hint-btn-active': showHint }"
                @click.stop="showHint = !showHint"
              >?</button>
              <div v-if="showHint" class="hint-popup" @click.stop>
                <button class="hint-popup-close" @click="showHint = false">✕</button>
                <p class="hint-popup-item">
                  <span class="hint-popup-label">文字の大きさについて</span>
                  今回よく出て、いつもより多い言葉ほど大きく表示します。「いつも」は、それより前の定例会（{{ current.baseSessions }}回分）です。
                  <span class="hint-formula">点数 ＝ 今回 × log<sub>2</sub>{ (今回＋1) ÷ (いつも＋1) }</span>
                  「今回」「いつも」は、10万字あたりに出た回数です。文字の大きさは、点数の平方根をもとに決めています（長い言葉は小さくすることがあります）。
                </p>
                <p class="hint-popup-item">
                  <span class="hint-popup-label">データについて</span>
                  横浜市会の本会議の会議録（1年分）を使っています。言葉はAIが会議録から選び、回数は本文をそのまま数えています。
                </p>
              </div>
            </div>
          </div>
        </div>

        <div class="h-[340px] md:h-[460px] px-2">
          <WordCloud :words="cloudWords" :selected="selectedWord" @word-click="selectWord" />
        </div>

        <!-- 順位（ワードクラウドに入りきらない語や、スマホで押しにくい小さい語もここから選べる） -->
        <div class="px-4 md:px-5 py-3 border-t border-[#dbe4ef]">
          <div class="text-[12px] font-bold text-[#4b5868] mb-2">順位</div>
          <div class="flex flex-wrap gap-1.5">
            <button
              v-for="(t, i) in terms"
              :key="t.term"
              type="button"
              class="rank-chip"
              :class="{ 'rank-chip-active': selectedWord === t.term }"
              @click="selectWord(t.term)"
            >
              <span class="font-mono text-[11px] text-[#8593a3]">{{ i + 1 }}</span>
              <span :style="{ color: selectedWord === t.term ? undefined : (isNew(t) ? COLOR_NEW : COLOR_CONTINUING) }">{{ t.term }}</span>
            </button>
          </div>
        </div>
        <div class="px-4 md:px-5 pb-3"><DataNote /></div>
      </section>

      <!-- Side panel -->
      <div ref="detailRef" class="w-full lg:w-[400px] flex-shrink-0 flex flex-col gap-3 lg:sticky lg:top-3">
        <div v-if="!selectedTerm" class="card hint-area">
          <svg xmlns="http://www.w3.org/2000/svg" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" class="mb-3 opacity-35"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
          <p class="hint-main">言葉をクリック</p>
          <p class="hint-sub">その言葉がこの定例会でどう話されたか、何回出てきたかを表示します</p>
        </div>

        <div v-else class="card overflow-hidden">
          <div class="flex items-center gap-2 bg-[#e6f0fb] text-[#134c9c] px-3.5 py-2.5 border-b border-[#c5dbf5]" style="border-left: 3px solid #1d6fd6">
            <span class="text-[15px] font-bold tracking-[0.02em] truncate">「{{ selectedTerm.term }}」</span>
            <span
              class="ml-auto shrink-0 text-[11px] font-bold text-white px-2 py-[2px] rounded-full"
              :style="{ background: isNew(selectedTerm) ? COLOR_NEW : '#1d6fd6' }"
            >{{ isNew(selectedTerm) ? '新しく出てきた話題' : '前回から続く話題' }}</span>
          </div>
          <div class="px-4 py-3.5">
            <p v-if="selectedTerm.note" class="m-0 mb-3.5 text-[13.5px] text-[#1f2a37] leading-relaxed">{{ selectedTerm.note }}</p>
            <dl class="stats">
              <div>
                <dt>今回</dt>
                <dd>{{ selectedTerm.count }}<span>回</span></dd>
              </div>
              <div>
                <dt>前回</dt>
                <dd>{{ selectedTerm.prevCount }}<span>回</span></dd>
              </div>
            </dl>
          </div>
        </div>

        <AiPanel
          v-if="aiWord && aiWord === selectedWord"
          :word="aiWord"
          :ai-topics="aiTopics"
          :ai-loading="aiLoading"
        />

        <div v-if="selectedTerm" class="card px-3.5 py-2">
          <SourceList :key="selectedTerm.term" :word="selectedTerm.term" :session="current.session" />
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.page-bg {
  background-color: #f1f6fc;
}

.card {
  background: #fff;
  border: 1px solid #dbe4ef;
  border-radius: 10px;
  box-shadow: 0 2px 10px rgba(20,60,120,0.06);
}

.session-select {
  font-size: 12px;
  color: #1f2a37;
  border: 1px solid #dbe4ef;
  border-radius: 4px;
  padding: 3px 6px;
  background: #fff;
}

.legend-dot {
  width: 9px;
  height: 9px;
  border-radius: 9999px;
  display: inline-block;
}

.rank-chip {
  display: inline-flex;
  align-items: baseline;
  gap: 5px;
  padding: 3px 9px;
  font-size: 12.5px;
  font-weight: 600;
  border: 1px solid #dbe4ef;
  border-radius: 9999px;
  background: #fff;
  cursor: pointer;
  transition: background-color 0.15s, border-color 0.15s;
}
.rank-chip:hover {
  background: #e6f0fb;
}
.rank-chip-active,
.rank-chip-active:hover {
  background: #1d6fd6;
  border-color: #1d6fd6;
  color: #fff;
}
.rank-chip-active .font-mono {
  color: #e6f0fb;
}

.hint-area {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: 36px 24px;
  color: #6b7888;
}
.hint-main {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: #4b5868;
}
.hint-sub {
  margin: 6px 0 0;
  font-size: 12px;
  line-height: 1.7;
  color: #8593a3;
}

.stats {
  margin: 0;
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 8px;
}
.stats > div {
  background: #f5f8fc;
  border-radius: 6px;
  padding: 8px 10px;
}
.stats dt {
  font-size: 10.5px;
  color: #6b7888;
}
.stats dd {
  margin: 2px 0 0;
  font-size: 20px;
  font-weight: 700;
  color: #1f2a37;
  line-height: 1.2;
}
.stats dd span {
  font-size: 11px;
  font-weight: 500;
  margin-left: 2px;
}


.hint-btn {
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: #e6f0fb;
  border: 1px solid #b9c8da;
  color: #6b7888;
  font-size: 12px;
  font-weight: 700;
  line-height: 1;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: background 0.12s, color 0.12s;
  flex-shrink: 0;
}
.hint-btn:hover,
.hint-btn-active {
  background: #1d6fd6;
  border-color: #1d6fd6;
  color: #fff;
}

.hint-popup {
  position: absolute;
  right: 0;
  top: calc(100% + 8px);
  width: 280px;
  background: #fff;
  border: 1px solid #dbe4ef;
  border-radius: 10px;
  box-shadow: 0 6px 24px rgba(20,60,120,0.14);
  padding: 14px 14px 10px;
  z-index: 50;
  font-size: 12px;
  color: #4b5868;
  line-height: 1.72;
}
.hint-popup-close {
  position: absolute;
  top: 8px;
  right: 10px;
  background: none;
  border: none;
  color: #8593a3;
  font-size: 12px;
  cursor: pointer;
  padding: 0;
  line-height: 1;
}
.hint-popup-close:hover { color: #1f2a37; }
.hint-popup-item {
  margin: 0 0 8px;
}
.hint-popup-item:last-child { margin-bottom: 0; }
.hint-formula {
  display: block;
  margin: 6px 0;
  padding: 6px 8px;
  background: #f5f8fc;
  border-radius: 6px;
  font-size: 11.5px;
  font-weight: 700;
  color: #1f2a37;
}
.hint-formula sub { line-height: 0; }
.hint-popup-label {
  display: block;
  font-weight: 700;
  color: #1f2a37;
  font-size: 11.5px;
  margin-bottom: 2px;
}
</style>
