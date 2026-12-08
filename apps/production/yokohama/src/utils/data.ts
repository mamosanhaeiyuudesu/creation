export interface TrendTerm {
  term: string
  forms: string[]
  note: string
  count: number
  prevCount: number
  /** 直近より前の定例会での回数の合計 */
  baseCount: number
  buzz: number
  byDay: Record<string, number>
}
export interface Trend {
  session: string
  prev: string
  baseSessions: number
  terms: TrendTerm[]
}
export interface AiTopic {
  title: string
  body: string
}
export interface AiPhase {
  era: string
  title: string
  summary: string
  detail: string
}
export interface Word {
  word: string
  categories: string[]
  forms: string[]
  count: number
}
export interface Pair {
  source: string
  target: string
  count: number
}
export interface Network {
  categories: string[]
  words: Word[]
  pairs: Pair[]
}
export interface Speech {
  session: string
  day: string
  url: string
  speaker: string
  lines: string[]
}
export interface Excerpt {
  session: string
  day: string
  url: string
  speaker: string
  text: string
}

/** 語（forms のどれか）を含む一文を、発言ごとに1つずつ返す。長い本文を丸ごと出さないための抜粋。
 * also を渡すと、同じ段落にその語もある発言だけにする（全体像の線を押したとき） */
export function findExcerpts(speeches: Speech[], forms: string[], also?: string[]): Excerpt[] {
  const has = (text: string, list: string[]) => list.some(f => text.includes(f))
  const found: Excerpt[] = []
  for (const s of speeches) {
    const line = s.lines.find(l => has(l, forms) && (!also || has(l, also)))
    if (!line) continue
    const sentence = line.split(/(?<=。)/).find(x => has(x, forms)) ?? line
    const at = Math.min(...forms.map(f => sentence.indexOf(f)).filter(i => i >= 0), sentence.length)
    const from = Math.max(0, at - 60)
    const text = (from ? '…' : '') + sentence.slice(from, from + 140) + (sentence.length > from + 140 ? '…' : '')
    found.push({ session: s.session, day: s.day, url: s.url, speaker: s.speaker, text })
  }
  return found
}
