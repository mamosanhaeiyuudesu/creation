import type { AiPhase } from '../../utils/data'
import { askJson, formsOf, passages, PLAIN_STYLE, readSpeeches } from '../utils/minutes'

// 1年分の議論の移り変わり（定例会ごと）。指示は miyako の /api/keyword に合わせている
export default defineEventHandler(async (event) => {
  const { word, wordB } = await readBody<{ word: string; wordB?: string }>(event)
  if (!word?.trim()) throw createError({ statusCode: 400, message: 'word が必要です。' })

  const [speeches, forms, also] = await Promise.all([readSpeeches(), formsOf(word), wordB ? formsOf(wordB) : undefined])
  const sessions = [...new Set(speeches.map(s => s.session))]
  const texts = sessions.map(name => passages(speeches.filter(s => s.session === name), forms, 10000, also))
  if (!texts.some(Boolean)) return { phases: [] }

  const subject = wordB ? `「${word}」と「${wordB}」の関わり` : `「${word}」`
  const { phases } = await askJson<{ phases: AiPhase[] }>(event, `横浜市会の本会議の会議録から、${subject}を含む段落を定例会ごとに抜き出しました。${subject}がこの1年間でどのように議論されてきたかを、定例会ごとに古い順で解説してください。

以下のJSON形式のみで回答してください。

{"phases":[{"era":"定例会の名前","title":"この定例会の話がひと目でわかるタイトル","summary":"この定例会の議論の特徴を3〜4文で","detail":"summaryに書いていない具体的な内容を3〜4文で"}]}

条件：
- phasesは必ず${sessions.length}件。eraは次の順にそのまま書くこと：${sessions.join('、')}
- 抜粋が「（なし）」の定例会は、titleを「目立った議論なし」、summaryを「この定例会では、発言が確認できませんでした」、detailを空文字にすること
- 前の定例会と内容があまり変わらない場合は、そうはっきり書くこと。違いや進展を無理に作らないこと
- titleは20字以内で、何が話し合われたかが普段の言葉でそのまま伝わるものにすること
- summaryは120〜180字、detailは150〜200字。書くことが少なければ短くてよい

${PLAIN_STYLE}

抜粋：
${sessions.map((name, i) => `■${name}\n${texts[i] || '（なし）'}`).join('\n\n')}`)
  return { phases }
})
