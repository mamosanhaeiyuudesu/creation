import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import type { H3Event } from 'h3'
import type { Network, Speech, Trend } from '../../utils/data'

// 手元だけの試作なので、build-data.py が作った JSON をそのまま読む（公開するときは置き場を考え直す）
const read = async <T>(name: string): Promise<T> => JSON.parse(await readFile(resolve('src/public/data', name), 'utf8'))

export const readSpeeches = () => read<Speech[]>('speeches.json')
export const readTrend = () => read<Trend>('trend.json')

/** 会議録は英数字が全角。直近の傾向・全体像の語は、別の表記（グリーンエクスポと GREEN×EXPO など）もまとめる */
export async function formsOf(word: string): Promise<string[]> {
  const [trend, network] = await Promise.all([readTrend(), read<Network>('network.json')])
  const full = word.replace(/[A-Za-z0-9]/g, c => String.fromCharCode(c.charCodeAt(0) + 0xfee0))
  return [...new Set([
    word,
    full,
    ...(trend.terms.find(t => t.term === word)?.forms ?? []),
    ...(network.words.find(w => w.word === word)?.forms ?? []),
  ])]
}

/** 語を含む段落を、全体からまんべんなく、budget 字までを目安に抜き出す。also はもう一方の語（同じ段落にある所だけ） */
export function passages(speeches: Speech[], forms: string[], budget: number, also?: string[]): string {
  const has = (text: string, list: string[]) => list.some(f => text.includes(f))
  const all = speeches.flatMap(s => s.lines
    .filter(l => has(l, forms) && (!also || has(l, also)))
    .map((l) => {
      const from = Math.max(0, Math.min(...forms.map(f => l.indexOf(f)).filter(i => i >= 0)) - 250)
      return `［${s.day} ${s.speaker}］${l.slice(from, from + 600)}`
    }))
  const length = all.reduce((n, t) => n + t.length, 0)
  const step = Math.max(1, length / budget)
  return Array.from({ length: Math.floor(all.length / step) }, (_, i) => all[Math.floor(i * step)]).join('\n')
}

export const PLAIN_STYLE = `文章の書き方の条件（重要）：
- 渡した抜粋に書かれていることだけを書くこと。推測や一般知識で埋めないこと
- 議会・行政の専門用語や略称はそのまま使わず、普通の言葉に言い換えること。言い換えられない固有の制度名は、初出時に簡単な説明を（）で補うこと
- 中学生が読んでも意味が通じる、平易でやわらかい文章にすること
- 抜粋は発言の一部なので、市がどう答えたかが分からないときは、分かったように書かないこと`

export async function askJson<T>(event: H3Event, prompt: string): Promise<T> {
  const { openaiApiKey } = useRuntimeConfig(event)
  if (!openaiApiKey) {
    throw createError({ statusCode: 500, message: 'AIのキーが未設定です。apps/production/yokohama/.env に NUXT_OPENAI_API_KEY を入れて、サーバーを起動し直してください。' })
  }
  const data = await $fetch<{ choices: { message: { content: string } }[]; usage?: unknown }>('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${openaiApiKey}` },
    body: { model: 'gpt-4.1-mini', response_format: { type: 'json_object' }, messages: [{ role: 'user', content: prompt }] },
  }).catch((e) => {
    throw createError({ statusCode: e?.statusCode || 500, message: e?.data?.error?.message || 'OpenAI APIの呼び出しに失敗しました。' })
  })
  console.log('[OpenAI]', JSON.stringify(data.usage))
  return JSON.parse(data.choices[0]!.message.content)
}
