import type { AiPhase, AiTopic } from './data'

// AIへの指示を変えたら v を上げる（上げないと、一度見た語は前の形の結果が出続ける）
const CACHE = 'yokohama_ai:v1:'

async function cached<T>(key: string, load: () => Promise<T>): Promise<T> {
  try {
    const hit = localStorage.getItem(CACHE + key)
    if (hit) return JSON.parse(hit)
  } catch {
    localStorage.removeItem(CACHE + key)
  }
  const value = await load()
  try { localStorage.setItem(CACHE + key, JSON.stringify(value)) } catch {}
  return value
}

/** 直近の定例会で、その言葉がどう話されたか（直近の傾向の右パネル） */
export const fetchSummary = (word: string) => cached(`summary:${word}`, async () =>
  (await $fetch<{ topics: AiTopic[] }>('/api/search', { method: 'POST', body: { word } })).topics)

/** 1年分の議論の移り変わり（全体像の円・線、検索して見る） */
export const fetchEvolution = (word: string, wordB?: string) => cached(`evolution:${[word, wordB].filter(Boolean).sort().join(':')}`, async () =>
  (await $fetch<{ phases: AiPhase[] }>('/api/keyword', { method: 'POST', body: { word, wordB } })).phases)

export const aiErrorMessage = (e: unknown) =>
  (e as { data?: { message?: string } })?.data?.message || '時間をおいて、もう一度押してください。'
