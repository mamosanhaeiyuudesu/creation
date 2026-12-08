<script setup lang="ts">
import { findExcerpts, type Network, type Speech, type Trend } from '~/utils/data'

// AI分析の下に置く「もとの発言」。AIの文章を会議録で確かめられるようにする
const props = defineProps<{ word: string; wordB?: string; session?: string }>()

const { data: speeches } = useFetch<Speech[]>('/data/speeches.json', { key: 'speeches', default: () => [] })
const { data: trend } = useFetch<Trend>('/data/trend.json', { key: 'trend' })
const { data: network } = useFetch<Network>('/data/network.json', { key: 'network' })

const open = ref(false)
const picked = ref('')
// 会議録は英数字が全角。別の表記（グリーンエクスポと GREEN×EXPO など）もまとめて探す
const formsOf = (word: string) => [
  word,
  word.replace(/[A-Za-z0-9]/g, c => String.fromCharCode(c.charCodeAt(0) + 0xfee0)),
  ...(trend.value?.terms.find(t => t.term === word)?.forms ?? []),
  ...(network.value?.words.find(w => w.word === word)?.forms ?? []),
]
const results = computed(() => findExcerpts(
  speeches.value.filter(s => !props.session || s.session === props.session),
  formsOf(props.word),
  props.wordB ? formsOf(props.wordB) : undefined,
).reverse())
const sessions = computed(() => props.session ? [] : [...new Set(speeches.value.map(s => s.session))]
  .map(name => ({ name, n: results.value.filter(r => r.session === name).length })))
const shown = computed(() => (picked.value ? results.value.filter(r => r.session === picked.value) : results.value).slice(0, 50))
watch(() => [props.word, props.wordB], () => { picked.value = '' })
</script>

<template>
  <div>
    <button type="button" class="text-[12.5px] font-bold text-[#1d6fd6] py-1" :aria-expanded="open" @click="open = !open">
      もとの発言（{{ results.length }}件）{{ open ? '▲' : '▼' }}
    </button>
    <template v-if="open">
      <div v-if="sessions.length" class="flex flex-wrap gap-1.5 mb-2">
        <button
          v-for="s in sessions" :key="s.name" type="button"
          class="rounded-full border px-2.5 py-0.5 text-[11.5px]"
          :class="picked === s.name ? 'bg-[#e6f0fb] border-[#1d6fd6]' : 'bg-white border-[#b9c8da]'"
          @click="picked = picked === s.name ? '' : s.name"
        >{{ s.name }} {{ s.n }}件</button>
      </div>
      <blockquote v-for="(e, i) in shown" :key="i" class="m-0 mb-2 border-l-2 border-[#c5dbf5] pl-2.5">
        <p class="m-0 text-[12.5px] leading-relaxed">{{ e.text }}</p>
        <a :href="e.url" target="_blank" rel="noopener" class="text-[11px] text-[#6b7888] underline">{{ e.session }} {{ e.day }} {{ e.speaker }}</a>
      </blockquote>
    </template>
  </div>
</template>
