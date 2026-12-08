import type { AiTopic } from '../../utils/data'
import { askJson, formsOf, passages, PLAIN_STYLE, readSpeeches, readTrend } from '../utils/minutes'

// 直近の定例会で、その言葉がどう話されたか。指示は miyako の /api/search に合わせている
export default defineEventHandler(async (event) => {
  const { word } = await readBody<{ word: string }>(event)
  if (!word?.trim()) throw createError({ statusCode: 400, message: 'word が必要です。' })

  const [speeches, trend, forms] = await Promise.all([readSpeeches(), readTrend(), formsOf(word)])
  const text = passages(speeches.filter(s => s.session === trend.session), forms, 30000)
  if (!text) return { topics: [] }

  return await askJson<{ topics: AiTopic[] }>(event, `横浜市会の「${trend.session}」の会議録から「${word}」を含む段落を抜き出しました。この言葉に関する議論を、議会に詳しくない一般市民でも理解できるよう以下のJSON形式のみで回答してください。

{"topics":[{"title":"15文字程度の見出し","body":"このまとまりの内容を書いた文章"}]}

まとめ方の条件（重要）：
- 議論の内容は、近いもの同士をまとめて、topics配列を2〜4件にする。質問者や場面ごとに細かく分けず、5件以上にしない
- 話題が1つしかないように見える場合も、論点で分けて2件にする。ただし抜粋に無い内容は足さない
- titleは、その内容がひと目でわかる15文字程度の見出しにする
- 各topicのbodyには、発端、議論の展開、結論をひと続きの文章で書く。箇条書き、番号、小見出し、改行は使わない
- 約800文字は、全topicの合計の目安とする

${PLAIN_STYLE}

抜粋：
${text}`)
})
