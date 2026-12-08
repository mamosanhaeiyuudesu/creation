<script setup lang="ts">
definePageMeta({ ssr: false })

useHead({ title: '横浜市会・全体像（試作）' })

import type { AiPhase, Network, Pair } from '~/utils/data'

interface TooltipState {
  label: string
  stat: string
  x: number
  y: number
}

const MAX_EDGES_PER_NODE = 6
const MAX_EXTRA = 12

const route = useRoute()
const router = useRouter()

const network = shallowRef<Network>()
const loading = ref(true)
const rendering = ref(false)
const cyContainer = ref<HTMLElement | null>(null)
const tooltip = ref<TooltipState | null>(null)
const graphStats = ref({ nodes: 0, edges: 0 })
const CATEGORY_OPTIONS = computed(() => network.value?.categories ?? [])

const _initCat = (route.query.cat as string) ?? ''
const selectedCategory = ref<string>(_initCat || '健康・福祉')
const initNodeLabel = ref((route.query.node as string) ?? '')
const initNode2Label = ref((route.query.node2 as string) ?? '') // 線（2語の関係）を開いたURLの、もう一方の語

const selectedWord = ref<string | null>(null)
const selectedEdge = ref<{ source: string; target: string } | null>(null)
const phases = ref<AiPhase[]>([])
const aiLoading = ref(false)
const popupOpen = ref(false)
const showLegendHelp = ref(false) // 凡例の「?」（円と線の意味）
const allExpanded = ref(false)
const hasDetail = computed(() => phases.value.some(p => p.detail))

let cy: any = null

watch([selectedCategory, selectedWord, selectedEdge], () => {
  const query: Record<string, string> = {}
  if (selectedCategory.value !== '健康・福祉') query.cat = selectedCategory.value
  if (selectedWord.value) query.node = selectedWord.value
  if (selectedEdge.value) query.node2 = selectedEdge.value.target
  router.replace({ query })
})

function breakAtKuten(text: string): string {
  if (!text) return ''
  return text.replace(/。(?!\n)/g, '。\n')
}

// ── グラフ構築 ──────────────────────────────────────

/** 円はそのカテゴリの語と、そのカテゴリの語とよく一緒に出る語（うすい色）。線は少なくとも片方がカテゴリの語 */
function buildElements(category: string) {
  const { words, pairs } = network.value!
  const categoryWords = new Set(words.filter(w => w.categories.includes(category)).map(w => w.word))

  const total = new Map<string, number>()
  const inside = new Map<string, number>()
  for (const p of pairs) {
    for (const [a, b] of [[p.source, p.target], [p.target, p.source]] as const) {
      total.set(a, (total.get(a) ?? 0) + p.count)
      if (!categoryWords.has(a) && categoryWords.has(b)) inside.set(a, (inside.get(a) ?? 0) + p.count)
    }
  }
  // 横浜は1年分で回数が少ないので、足す基準は miyako よりゆるい
  const extra = new Set([...inside]
    .map(([w, n]) => ({ w, n, share: n / total.get(w)! }))
    .filter(x => x.share >= 0.25 && x.n >= 10)
    .sort((a, b) => b.share - a.share)
    .slice(0, MAX_EXTRA)
    .map(x => x.w))
  // カテゴリの中に相手がいない語は、いちばんよく一緒に出る語を足してつなぐ（pairs は多い順）
  for (const w of categoryWords) {
    const partners = pairs.filter(p => p.source === w || p.target === w).map(p => p.source === w ? p.target : p.source)
    if (partners.length && !partners.some(o => categoryWords.has(o) || extra.has(o))) extra.add(partners[0]!)
  }

  const inView = (w: string) => categoryWords.has(w) || extra.has(w)
  const filtered = pairs.filter(p =>
    inView(p.source) && inView(p.target) && (categoryWords.has(p.source) || categoryWords.has(p.target))
  )

  const nodeEdgeCount = new Map<string, number>()
  const selectedEdges: Pair[] = []
  for (const pair of filtered) {
    const sCount = nodeEdgeCount.get(pair.source) ?? 0
    const tCount = nodeEdgeCount.get(pair.target) ?? 0
    // 線が1本も無い語は、相手が上限に達していても1本は結ぶ
    if ((sCount < MAX_EDGES_PER_NODE && tCount < MAX_EDGES_PER_NODE) || !sCount || !tCount) {
      selectedEdges.push(pair)
      nodeEdgeCount.set(pair.source, sCount + 1)
      nodeEdgeCount.set(pair.target, tCount + 1)
    }
  }

  const nodeIds = [...new Set(selectedEdges.flatMap(e => [e.source, e.target]))]
  const countOf = new Map(words.map(w => [w.word, w.count]))

  // 円の大きさは、このカテゴリの図の中で一緒に出た回数の合計（全体での回数だと汎用的な語ほど大きくなる）
  const weight = new Map<string, number>()
  for (const e of filtered) {
    weight.set(e.source, (weight.get(e.source) ?? 0) + e.count)
    weight.set(e.target, (weight.get(e.target) ?? 0) + e.count)
  }
  const maxWeight = Math.max(...nodeIds.map(id => weight.get(id) ?? 0), 1)
  const maxEdgeCount = Math.max(...selectedEdges.map(e => e.count), 1)

  const nodes = nodeIds.map(id => ({
    data: {
      id,
      label: id,
      count: countOf.get(id) ?? 0,
      size: 20 + Math.pow((weight.get(id) ?? 0) / maxWeight, 0.4) * 36,
    },
    classes: categoryWords.has(id) ? '' : 'extra',
  }))

  const edges = selectedEdges.map((e, i) => ({
    data: {
      id: `e${i}`,
      source: e.source,
      target: e.target,
      count: e.count,
      width: 1 + (e.count / maxEdgeCount) * 5,
    }
  }))

  return { nodes, edges }
}

// ── グラフ描画 ──────────────────────────────────────

async function renderGraph() {
  if (!cyContainer.value || !network.value) return

  rendering.value = true
  tooltip.value = null

  if (cy) {
    cy.destroy()
    cy = null
  }

  const { nodes, edges } = buildElements(selectedCategory.value)
  graphStats.value = { nodes: nodes.length, edges: edges.length }

  const { default: cytoscape } = await import('cytoscape')

  cy = cytoscape({
    container: cyContainer.value,
    elements: { nodes, edges },
    style: [
      {
        selector: 'node',
        style: {
          'background-color': '#1d6fd6',
          'border-width': 2,
          'border-color': '#8fbaee',
          'label': 'data(label)',
          'color': '#ffffff',
          'font-size': '12px',
          'font-family': '"Noto Sans JP", "Hiragino Sans", system-ui, sans-serif',
          'text-valign': 'center',
          'text-halign': 'center',
          'width': 'data(size)',
          'height': 'data(size)',
          'min-zoomed-font-size': 7,
          'text-outline-width': 1.5,
          'text-outline-color': '#1d6fd6',
        } as any
      },
      // カテゴリの単語帳には無いが、そのカテゴリの話でよく出る語はうすい色
      {
        selector: 'node.extra',
        style: {
          'background-color': '#7fa9dd',
          'border-color': '#c5dbf5',
          'text-outline-color': '#7fa9dd',
        } as any
      },
      {
        selector: 'edge',
        style: {
          'width': 'data(width)',
          'line-color': '#6aa3e6',
          'opacity': 0.5,
          'curve-style': 'bezier',
        } as any
      },
      // 隣接（ホバー中の円とつながる円・線）は控えめに。選択中の色を残すため selected より前に置く
      {
        selector: 'node.neighbor',
        style: {
          'border-color': '#c5dbf5',
          'border-width': 3,
          'z-index': 997,
        } as any
      },
      {
        selector: 'edge.neighbor',
        style: {
          'opacity': 0.8,
          'z-index': 996,
        } as any
      },
      {
        selector: 'node.selected',
        style: {
          'background-color': '#d97606',
          'border-color': '#f5a54a',
          'border-width': 3,
          'z-index': 1000,
        } as any
      },
      {
        selector: 'node.highlighted',
        style: {
          'background-color': '#134c9c',
          'border-color': '#c5dbf5',
          'border-width': 3,
          'z-index': 999,
        } as any
      },
      {
        selector: 'edge.highlighted',
        style: {
          'opacity': 1,
          'line-color': '#134c9c',
          'z-index': 998,
        } as any
      },
      {
        selector: 'edge.edge-selected',
        style: {
          'opacity': 1,
          'line-color': '#f5a54a',
          'z-index': 999,
        } as any
      },
      {
        selector: '.dimmed',
        style: { 'opacity': 0.12 } as any
      }
    ],
    wheelSensitivity: 1,
  })

  const layout = cy.layout({
    name: 'cose',
    animate: false,
    padding: 48,
    nodeRepulsion: () => 10000,
    idealEdgeLength: () => 90,
    edgeElasticity: () => 100,
    gravity: 1,
    numIter: 600,
    fit: true,
    randomize: true,
  } as any)

  layout.on('layoutstop', () => {
    // 接続数上位8ノードの密集エリアにズームイン
    const sorted = cy.nodes().sort((a: any, b: any) => b.connectedEdges().length - a.connectedEdges().length)
    const focusNodes = sorted.slice(0, Math.min(8, sorted.length))
    cy.fit(focusNodes, 20)

    rendering.value = false

    if (initNodeLabel.value && !selectedWord.value && cy) {
      const node = cy.getElementById(initNodeLabel.value)
      if (node.length > 0) {
        node.addClass('selected')
        const other = initNode2Label.value ? cy.getElementById(initNode2Label.value) : null
        const edge = other?.length ? node.edgesWith(other) : null
        if (other && edge?.length) {
          other.addClass('selected')
          edge.addClass('edge-selected')
          fetchKeywordPair(initNodeLabel.value, initNode2Label.value)
        } else {
          fetchKeyword(initNodeLabel.value)
        }
      }
      initNodeLabel.value = ''
      initNode2Label.value = ''
    }
  })

  layout.run()

  cyContainer.value.addEventListener('mousemove', (e: MouseEvent) => {
    if (tooltip.value) {
      tooltip.value = { ...tooltip.value, x: e.offsetX, y: e.offsetY }
    }
  })

  cy.on('mouseover', 'node', (evt: any) => {
    const node = evt.target
    const pos = node.renderedPosition()
    tooltip.value = {
      label: node.data('label'),
      stat: `出現した回数: ${node.data('count').toLocaleString()} 回`,
      x: pos.x,
      y: pos.y,
    }
    // ホバーした円は強く、線でつながる円とその線は軽くハイライト
    cy!.elements().not('.selected, .edge-selected').addClass('dimmed')
    node.neighborhood().removeClass('dimmed').addClass('neighbor')
    node.removeClass('dimmed').addClass('highlighted')
  })

  cy.on('mouseout', 'node', () => {
    tooltip.value = null
    cy!.elements().removeClass('dimmed highlighted neighbor')
  })

  // 線は両端の円ごとハイライト
  cy.on('mouseover', 'edge', (evt: any) => {
    const edge = evt.target
    const group = edge.connectedNodes().add(edge)
    cy!.elements().not('.selected, .edge-selected').addClass('dimmed')
    group.removeClass('dimmed').addClass('highlighted')
    tooltip.value = {
      label: `${edge.data('source')} × ${edge.data('target')}`,
      stat: `一緒に出現した回数: ${edge.data('count').toLocaleString()} 回`,
      x: evt.renderedPosition.x,
      y: evt.renderedPosition.y,
    }
  })

  cy.on('mouseout', 'edge', () => {
    tooltip.value = null
    cy!.elements().removeClass('dimmed highlighted')
  })

  // Cytoscape のスタイルに cursor は無いので、コンテナ側で切り替える
  const setCursor = (value: string) => {
    if (cyContainer.value) cyContainer.value.style.cursor = value
  }
  cy.on('mouseover', 'node, edge', () => setCursor('pointer'))
  cy.on('mouseout', 'node, edge', () => setCursor(''))

  cy.on('tap', 'node', (evt: any) => {
    const node = evt.target
    cy!.elements().removeClass('selected edge-selected')
    node.addClass('selected')
    fetchKeyword(node.data('label'))
  })

  cy.on('tap', 'edge', (evt: any) => {
    const edge = evt.target
    const sourceId = edge.data('source')
    const targetId = edge.data('target')
    cy!.elements().removeClass('selected edge-selected')
    edge.addClass('edge-selected')
    cy.getElementById(sourceId).addClass('selected')
    cy.getElementById(targetId).addClass('selected')
    fetchKeywordPair(sourceId, targetId)
  })
}

// ── AI分析（検索して見ると同じ API・同じキャッシュ） ────

async function fetchPhases(word: string, wordB?: string) {
  aiLoading.value = true
  try {
    phases.value = await fetchEvolution(word, wordB)
  } catch (e) {
    phases.value = [{ era: '', title: 'AI分析を取得できませんでした', summary: aiErrorMessage(e), detail: '' }]
  } finally {
    aiLoading.value = false
  }
}

function openPopup(source: string, target?: string) {
  selectedWord.value = source
  selectedEdge.value = target ? { source, target } : null
  phases.value = []
  allExpanded.value = false
  popupOpen.value = true
  fetchPhases(source, target)
}
const fetchKeyword = (word: string) => openPopup(word)
const fetchKeywordPair = (source: string, target: string) => openPopup(source, target)

function closePopup() {
  popupOpen.value = false
  selectedWord.value = null
  selectedEdge.value = null
  phases.value = []
  if (cy) cy.elements().removeClass('selected edge-selected')
}

// ── 初期化 ──────────────────────────────────────────

onMounted(async () => {
  if (window.innerWidth < 768) {
    router.replace('/')
    return
  }
  network.value = await $fetch<Network>('/data/network.json')
  if (!network.value.categories.includes(selectedCategory.value)) selectedCategory.value = network.value.categories[0]!
  loading.value = false
  await nextTick()
  renderGraph()
})

watch(selectedCategory, () => {
  selectedWord.value = null
  selectedEdge.value = null
  phases.value = []
  renderGraph()
})
</script>

<template>
  <div class="network-page">
    <YokohamaHeader active-page="network" />

    <!-- Loading state -->
    <div v-if="loading" class="flex flex-col justify-center items-center py-[72px] px-6 gap-3">
      <span class="w-8 h-8 rounded-full border-2 border-[#1d6fd6]/20 border-t-[#1d6fd6] animate-spin block" />
      <span class="text-[12px] text-[#8593a3]">読み込み中…</span>
    </div>

    <template v-else>
      <!-- Controls bar -->
      <div class="flex items-center gap-x-1.5 gap-y-1 flex-wrap px-4 py-2 bg-white/60 border-b border-[#dbe4ef] shrink-0">
        <button
          v-for="cat in CATEGORY_OPTIONS"
          :key="cat"
          class="text-[10.5px] font-medium px-2 py-[2px] rounded-[3px] transition-all leading-5"
          :class="selectedCategory === cat
            ? 'bg-[#1d6fd6] text-white shadow-[0_1px_4px_rgba(29,111,214,0.3)]'
            : 'text-[#6b7888] hover:text-[#1f2a37] hover:bg-[#e6f0fb]'"
          @click="selectedCategory = cat"
        >{{ cat }}</button>

        <div class="ml-auto flex items-center gap-3 shrink-0">
          <DataPeriod />
          <span class="font-mono text-[11px] text-[#8593a3]">
            {{ graphStats.nodes }} 語 · {{ graphStats.edges }} 接続
          </span>
        </div>
      </div>

      <!-- Full-width graph -->
      <div class="graph-area">
        <div ref="cyContainer" class="cy-canvas" />

        <div v-if="rendering" class="render-overlay">
          <span class="w-8 h-8 rounded-full border-2 border-[#1d6fd6]/20 border-t-[#1d6fd6] animate-spin block" />
          <span class="text-[12px] text-[#8593a3] mt-3">図を描いています…</span>
        </div>

        <div
          v-if="tooltip"
          class="node-tooltip"
          :style="{ left: tooltip.x + 'px', top: tooltip.y + 'px' }"
        >
          <div class="tooltip-label">{{ tooltip.label }}</div>
          <div class="tooltip-stat">{{ tooltip.stat }}</div>
        </div>

        <div class="legend">
          <button
            type="button"
            class="legend-help-btn"
            :class="{ 'is-active': showLegendHelp }"
            aria-label="円と線の意味"
            :aria-expanded="showLegendHelp"
            @click="showLegendHelp = !showLegendHelp"
          >?</button>

          <div v-if="showLegendHelp" class="legend-help">
            <button type="button" class="legend-help-close" aria-label="閉じる" @click="showLegendHelp = false">✕</button>

            <p class="legend-help-title">円（単語）</p>
            <ul>
              <li>円1つが、会議録に出てくる単語1つです。</li>
              <li>出しているのは、その分類の単語と、その分類の話でよく一緒に出る単語（<b>うすい色</b>）だけです。取り上げる言葉は分類ごとに選んだものです。</li>
              <li><b>大きい</b>ほど、その分類の単語とよく一緒に出た単語です。大きさは、表示中の図で一番多い単語と比べて決まります。分類が違う図どうしでは比べられません。</li>
              <li>円にマウスを合わせると、1年分の本会議の発言に出てきた回数が出ます。長い言葉の中に含まれる分も数えた目安です。</li>
            </ul>

            <p class="legend-help-title">線（一緒に出現）</p>
            <ul>
              <li>線は、2つの単語が発言の同じ段落で一緒に使われたことを表します（3回以上の組）。</li>
              <li>線にマウスを合わせると、一緒に出現した回数が出ます。</li>
              <li><b>太い</b>ほど、その回数が多い組み合わせです。太さは、表示中の図で一番多い線と比べて決まります。分類が違う図どうしでは比べられません。</li>
              <li>線は意味の近さや、賛成・反対を表すものではありません。</li>
            </ul>

            <p class="legend-help-title">クリックすると</p>
            <ul>
              <li><b>円</b>：その単語の議論の移り変わりをAIが分析します。</li>
              <li><b>線</b>：2つの単語に関する議論の移り変わりをAIが分析します。</li>
            </ul>
          </div>

          <div class="legend-row">
            <span class="legend-dot" />
            <span>単語（大きさ＝この分類の中での話題の多さ）</span>
          </div>
          <div class="legend-row">
            <span class="legend-dot legend-dot-extra" />
            <span>この分類の話でよく出る単語</span>
          </div>
          <div class="legend-row">
            <span class="legend-line" />
            <span>線（太さ＝一緒に出現した回数）</span>
          </div>
        </div>

        <div class="zoom-hint">
          <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="shrink-0 opacity-70"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/><line x1="11" y1="8" x2="11" y2="14"/><line x1="8" y1="11" x2="14" y2="11"/></svg>
          <span>スクロール / ピンチで拡大縮小<br>円や線をクリックで議論を分析</span>
        </div>
      </div>
    </template>

    <!-- Keyword popup overlay -->
    <Teleport to="body">
      <div v-if="popupOpen" class="popup-overlay" @click.self="closePopup">
        <div class="popup-box">
          <!-- Popup header -->
          <div class="popup-header">
            <div class="flex items-center gap-2 min-w-0">
              <template v-if="selectedEdge">
                <span class="text-[14px] font-bold text-[#1f2a37] shrink-0">「{{ selectedEdge.source }}」と「{{ selectedEdge.target }}」</span>
                <span class="text-[12px] text-[#8593a3] shrink-0">の議論の変遷（2025年9月〜2026年6月）</span>
              </template>
              <template v-else>
                <span class="text-[14px] font-bold text-[#1f2a37] shrink-0">「{{ selectedWord }}」</span>
                <span class="text-[12px] text-[#8593a3] shrink-0">2025年9月〜2026年6月の議論の変遷</span>
              </template>
            </div>
            <button class="popup-close" @click="closePopup">
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          </div>

          <!-- Loading -->
          <div v-if="aiLoading" class="flex flex-col items-center justify-center py-16 gap-4">
            <span class="w-8 h-8 rounded-full border-2 border-[#1d6fd6]/20 border-t-[#1d6fd6] animate-spin block" />
            <p class="text-[12px] text-[#8593a3]">
              <template v-if="selectedEdge">「{{ selectedEdge.source }}」と「{{ selectedEdge.target }}」の変遷を調べています...</template>
              <template v-else>「{{ selectedWord }}」の変遷を調べています...</template>
            </p>
          </div>

          <!-- Phase timeline -->
          <div v-else class="popup-scroll">
            <div class="popup-timeline">
              <template v-for="(phase, i) in phases" :key="i">
                <div class="phase-card flex-1 min-w-0">
                  <div class="phase-era">
                    <span class="text-[12px] font-bold text-[#134c9c]">{{ phase.era }}</span>
                  </div>
                  <div class="phase-title">{{ phase.title }}</div>
                  <div class="phase-summary">{{ breakAtKuten(phase.summary) }}</div>
                  <div v-if="allExpanded && phase.detail" class="phase-detail">
                    {{ breakAtKuten(phase.detail) }}
                  </div>
                </div>
                <div v-if="i < phases.length - 1" class="phase-arrow">→</div>
              </template>
            </div>
          </div>

          <div v-if="!aiLoading && selectedWord" class="popup-sources">
            <SourceList :word="selectedWord" :word-b="selectedEdge?.target" />
          </div>

          <div v-if="!aiLoading && hasDetail" class="popup-footer">
            <button
              type="button"
              class="detail-toggle"
              :class="{ 'detail-toggle-open': allExpanded }"
              :aria-expanded="allExpanded"
              @click="allExpanded = !allExpanded"
            >
              <span>{{ allExpanded ? '閉じる' : '詳しく見る' }}</span>
              <svg xmlns="http://www.w3.org/2000/svg" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" class="detail-toggle-chevron"><polyline points="6 9 12 15 18 9"/></svg>
            </button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<style scoped>
.network-page {
  display: flex;
  flex-direction: column;
  height: 100vh;
  overflow: hidden;
  background-color: #f1f6fc;
}

/* ── Graph area ─────────────────────────── */

.graph-area {
  position: relative;
  flex: 1;
  min-height: 0;
}

.cy-canvas {
  position: absolute;
  inset: 0;
}

.render-overlay {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  background: rgba(241,246,252, 0.75);
  backdrop-filter: blur(2px);
  z-index: 10;
}

.node-tooltip {
  position: absolute;
  z-index: 20;
  pointer-events: none;
  background: rgba(31, 42, 55, 0.94);
  backdrop-filter: blur(4px);
  color: #fff;
  border-radius: 7px;
  padding: 8px 12px;
  box-shadow: 0 4px 16px rgba(20,60,120, 0.35);
  transform: translate(-50%, calc(-100% - 14px));
  white-space: nowrap;
}

.tooltip-label {
  font-size: 14px;
  font-weight: 700;
  margin-bottom: 4px;
}

.tooltip-stat {
  font-variant-numeric: tabular-nums;
  font-size: 11px;
  color: #c5dbf5;
  line-height: 1.6;
}

.legend {
  position: absolute;
  bottom: 16px;
  left: 16px;
  z-index: 10;
  background: rgba(255, 255, 255, 0.88);
  backdrop-filter: blur(4px);
  border: 1px solid #dbe4ef;
  border-radius: 10px;
  padding: 10px 36px 10px 12px;
  font-size: 10.5px;
  color: #6b7888;
}

.legend-help-btn {
  position: absolute;
  top: 6px;
  right: 6px;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  border: 1px solid #b9c8da;
  background: #fff;
  color: #4b5868;
  font-size: 11px;
  font-weight: 700;
  line-height: 1;
  cursor: pointer;
}
.legend-help-btn:hover,
.legend-help-btn.is-active {
  border-color: #1d6fd6;
  background: #e6f0fb;
  color: #134c9c;
}

/* 凡例は左下にあるので、説明は上に開く */
.legend-help {
  position: absolute;
  left: 0;
  bottom: calc(100% + 8px);
  width: 360px;
  max-height: min(480px, calc(100vh - 240px));
  overflow-y: auto;
  background: #fff;
  border: 1px solid #dbe4ef;
  border-radius: 10px;
  box-shadow: 0 6px 24px rgba(20,60,120,0.14);
  padding: 14px 16px;
  font-size: 12px;
  line-height: 1.72;
  color: #4b5868;
}
.legend-help-title {
  margin: 10px 0 2px;
  font-weight: 700;
  color: #1f2a37;
}
.legend-help-title:first-of-type { margin-top: 0; }
.legend-help ul {
  margin: 0;
  padding-left: 1.2em;
  list-style: disc;
}
.legend-help-close {
  position: absolute;
  top: 8px;
  right: 10px;
  background: none;
  border: none;
  padding: 0;
  color: #8593a3;
  font-size: 12px;
  cursor: pointer;
}

.legend-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 5px;
}
.legend-row:last-child { margin-bottom: 0; }

.legend-dot {
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: #1d6fd6;
  border: 1.5px solid #8fbaee;
  flex-shrink: 0;
}

.legend-dot-extra {
  background: #7fa9dd;
  border-color: #c5dbf5;
}

.legend-line {
  width: 24px;
  height: 2px;
  background: #6aa3e6;
  flex-shrink: 0;
}

.zoom-hint {
  position: absolute;
  bottom: 16px;
  right: 16px;
  z-index: 10;
  display: flex;
  align-items: center;
  gap: 6px;
  background: rgba(255, 255, 255, 0.92);
  backdrop-filter: blur(4px);
  border: 1px solid #dbe4ef;
  color: #4b5868;
  font-size: 11.5px;
  font-weight: 500;
  padding: 7px 12px;
  border-radius: 12px;
  line-height: 1.6;
  letter-spacing: 0.01em;
  box-shadow: 0 2px 10px rgba(20,60,120, 0.25);
}

/* ── Popup overlay ──────────────────────── */

.popup-overlay {
  position: fixed;
  inset: 0;
  z-index: 200;
  background: rgba(40, 44, 52, 0.45);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px 20px;
}

.popup-box {
  background: #f1f6fc;
  border-radius: 12px;
  box-shadow: 0 8px 40px rgba(20,60,120, 0.35);
  width: 100%;
  max-width: 1100px;
  max-height: calc(100vh - 48px);
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.popup-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  background: white;
  border-bottom: 1px solid #dbe4ef;
  flex-shrink: 0;
  gap: 12px;
}

.popup-close {
  flex-shrink: 0;
  width: 28px;
  height: 28px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  color: #6b7888;
  transition: background 0.12s, color 0.12s;
}
.popup-close:hover {
  background: #e6f0fb;
  color: #1f2a37;
}

/* 縦のスクロールは外側で受ける（横並びの flex 自体をスクロールさせると、長いカードの下が切れる） */
.popup-scroll {
  flex: 1;
  min-height: 0;
  overflow: auto;
}

.popup-timeline {
  display: flex;
  flex-direction: row;
  align-items: stretch;
  gap: 0;
  padding: 16px;
}

.popup-sources {
  flex-shrink: 0;
  max-height: 40vh;
  overflow-y: auto;
  padding: 0 16px 10px;
}

.popup-footer {
  display: flex;
  justify-content: flex-end;
  flex-shrink: 0;
  padding: 10px 16px;
  background: #fff;
  border-top: 1px solid #dbe4ef;
}

/* ── Phase cards (same style as keyword.vue) ── */

.phase-card {
  background: #fff;
  border: 1px solid #dbe4ef;
  border-radius: 10px;
  box-shadow: 0 2px 10px rgba(20,60,120,0.06);
  overflow: hidden;
  display: flex;
  flex-direction: column;
  min-width: 160px;
}

.phase-era {
  display: flex;
  align-items: center;
  flex-shrink: 0;
  background: #e6f0fb;
  padding: 7px 14px;
  border-left: 3px solid #1d6fd6;
  border-bottom: 1px solid #c5dbf5;
}

.phase-title {
  font-size: 15px;
  font-weight: 700;
  color: #1f2a37;
  padding: 10px 14px 4px;
  line-height: 1.55;
}

.phase-summary {
  font-size: 13px;
  color: #4b5868;
  padding: 0 14px 12px;
  line-height: 1.75;
  flex: 1;
  white-space: pre-line;
}

.detail-toggle {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 12.5px;
  font-weight: 700;
  color: #134c9c;
  background: #fff;
  border: 1px solid #1d6fd6;
  border-radius: 9999px;
  padding: 6px 16px;
  cursor: pointer;
  transition: background 0.12s;
}
.detail-toggle:hover {
  background: #e6f0fb;
}
.detail-toggle-chevron {
  transition: transform 0.2s;
}
.detail-toggle-open .detail-toggle-chevron {
  transform: rotate(180deg);
}

.phase-detail {
  font-size: 13px;
  color: #1f2a37;
  background: #f5f8fc;
  border-top: 1px solid #dbe4ef;
  padding: 10px 14px 12px;
  line-height: 1.78;
  white-space: pre-line;
}

.phase-arrow {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  font-size: 18px;
  padding: 6px 5px;
  color: #1d6fd6;
  opacity: 0.45;
}


</style>
