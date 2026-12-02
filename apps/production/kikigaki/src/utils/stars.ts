// お気に入り（★）。サーバー／クライアント共用の純粋関数。
//
// ★の印は議事録本体（minutes）の各項目に `starred: true` として持つ（項目には決まったIDが無いので、
// 項目そのものに印を付ける＝行を消したり並べ替えたりしても印が一緒に動く）。
// お気に入りの一覧のために、★の付いた項目の写しを record_stars 表にも持つ（保存のたびに作り直す）。
// ★を付けられるのは 決まったこと・話し合ったこと（聞き取りでは話の内容）・やること の3つの欄だけ。
// AI には★を見せない（stripStars）。「AIで修正」のあとは carryStars で付け直す。

import type { Minutes, MinutesMode, MinutesPoint, TaskItem } from '~/types/minutes'

/** ★を付けられる欄（minutes のキー） */
export const STAR_SECTIONS = ['decisions', 'topics', 'taskCandidates'] as const
export type StarSection = (typeof STAR_SECTIONS)[number]

/** お気に入りの1件（一覧に出す写し） */
export interface StarItem {
  section: StarSection
  /** その欄の何番目か（0始まり）。議事録の該当箇所へ飛ぶのに使う */
  index: number
  /** 決まったこと・話し合ったことは content、やることは task */
  text: string
  /** 補足・話した中身（やることでは空） */
  note: string
  /** やることの「だれが」「いつまでに」（ほかの欄では空） */
  assignee: string
  dueDate: string
}

/** お気に入りの画面に出す、議事録1件分のまとまり */
export interface StarGroup {
  recordId: string
  title: string
  date: string
  createdAt: string
  mode: MinutesMode
  tags: string[]
  items: StarItem[]
}

/** ★の付いた項目を、欄の順（決まったこと → やること → 話し合ったこと）で取り出す */
export function collectStars(m: Pick<Minutes, StarSection>): StarItem[] {
  const out: StarItem[] = []
  const points = (section: 'decisions' | 'topics') =>
    m[section].forEach((p, index) => {
      if (p.starred) out.push({ section, index, text: p.content, note: p.note, assignee: '', dueDate: '' })
    })
  points('decisions')
  m.taskCandidates.forEach((t, index) => {
    if (t.starred) out.push({ section: 'taskCandidates', index, text: t.task, note: '', assignee: t.assignee, dueDate: t.dueDate })
  })
  points('topics')
  return out
}

/** ★の付き方を1行の文字列にする（保存の前後で★が変わったかを比べるため） */
export function starSignature(m: Pick<Minutes, StarSection>): string {
  return collectStars(m)
    .map((s) => `${s.section}:${s.index}`)
    .join(',')
}

function withoutStar<T extends { starred?: boolean }>(item: T): T {
  const { starred: _drop, ...rest } = item
  return rest as T
}

/** ★を全部外した写しを返す（AIへ渡す前・AIの出力を受け取ったときに使う。元は変えない） */
export function stripStars<T extends Pick<Minutes, StarSection>>(m: T): T {
  return {
    ...m,
    decisions: m.decisions.map(withoutStar),
    topics: m.topics.map(withoutStar),
    taskCandidates: m.taskCandidates.map(withoutStar),
  }
}

// ── AIで修正したあとの付け直し ──

/** 文字の2つ組（似ているかを測るため）。空白は無視する */
function bigrams(s: string): string[] {
  const t = s.replace(/\s+/g, '')
  if (t.length < 2) return t ? [t] : []
  const out: string[] = []
  for (let i = 0; i < t.length - 1; i++) out.push(t.slice(i, i + 2))
  return out
}

/** 2つの文章がどれだけ似ているか（0〜1。Dice 係数）。同じなら 1 */
export function similarity(a: string, b: string): number {
  if (a === b) return 1
  const x = bigrams(a)
  const y = bigrams(b)
  if (!x.length || !y.length) return 0
  const counts = new Map<string, number>()
  for (const g of x) counts.set(g, (counts.get(g) ?? 0) + 1)
  let hit = 0
  for (const g of y) {
    const n = counts.get(g) ?? 0
    if (n > 0) {
      hit++
      counts.set(g, n - 1)
    }
  }
  return (2 * hit) / (x.length + y.length)
}

/** これ以上似ていれば「同じ項目を直したもの」とみなして★を付け直す */
export const STAR_MATCH_THRESHOLD = 0.5

const pointText = (p: MinutesPoint) => `${p.content}\n${p.note}`
const taskText = (t: TaskItem) => `${t.task}\n${t.assignee}`

function carrySection<T extends { starred?: boolean }>(before: T[], after: T[], text: (item: T) => string): { items: T[]; lost: number } {
  const items = after.map(withoutStar)
  const taken = new Set<number>()
  let lost = 0
  for (const b of before) {
    if (!b.starred) continue
    const bt = text(b)
    let best = -1
    let bestScore = STAR_MATCH_THRESHOLD
    items.forEach((a, i) => {
      if (taken.has(i)) return
      const score = similarity(bt, text(a))
      if (score >= bestScore) {
        best = i
        bestScore = score
      }
    })
    if (best < 0) {
      lost++
      continue
    }
    taken.add(best)
    items[best] = { ...items[best]!, starred: true }
  }
  return { items, lost }
}

/**
 * AIで直す前の★を、直したあとの議事録に付け直す。AIは★を知らないので、同じ欄の中で
 * 文章がいちばん似ている項目に付ける。似た項目が無かった★は外れる（その数を lost で返す）。
 */
export function carryStars<T extends Pick<Minutes, StarSection>>(before: Pick<Minutes, StarSection>, after: T): { minutes: T; lost: number } {
  const d = carrySection(before.decisions, after.decisions, pointText)
  const t = carrySection(before.topics, after.topics, pointText)
  const k = carrySection(before.taskCandidates, after.taskCandidates, taskText)
  return {
    minutes: { ...after, decisions: d.items, topics: t.items, taskCandidates: k.items },
    lost: d.lost + t.lost + k.lost,
  }
}
