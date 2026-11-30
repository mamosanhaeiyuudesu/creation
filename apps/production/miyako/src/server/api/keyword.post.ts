import { callOpenAi, getOpenAiKey, extractText, wrapApiError } from '../utils/openai'

export default defineEventHandler(async (event) => {
  const { word, wordB } = await readBody<{ word: string; wordB?: string }>(event)

  if (!word?.trim()) {
    throw createError({ statusCode: 400, statusMessage: 'word が必要です。' })
  }

  const apiKey = getOpenAiKey(event)
  const { miyakoVectorStoreId } = useRuntimeConfig(event)

  if (!miyakoVectorStoreId) {
    throw createError({ statusCode: 500, statusMessage: 'MIYAKO_VECTOR_STORE_ID が設定されていません。' })
  }

  const isPair = !!wordB?.trim()
  const subject = isPair ? `「${word}」と「${wordB}」の関わり` : `「${word}」`

  const task = isPair
    ? `宮古島市議会の議事録（2005年〜現在）をもとに、「${word}」と「${wordB}」という2つのテーマが関連してどのように議論されてきたかを、古い順に5つの時期に分けて解説してください。2つのテーマの共通点・交差点・相互の影響に着目してください。`
    : `宮古島市議会の議事録（2005年〜現在）をもとに、「${word}」というテーマがこの約20年間でどのように議論されてきたかを、古い順に5つの時期に分けて解説してください。`

  const prompt = `${task}

以下のJSON形式のみで回答してください。前置き・説明文・マークダウン記法・JSONブロック以外のテキストは一切出力しないでください。

{"phases":[{"era":"期間（西暦）","title":"この時期の話がひと目でわかるタイトル","summary":"この時期の議論の特徴を3〜4文で","detail":"summaryに書いていない具体的な内容を3〜4文で"}]}

正直に書くための条件（最も重要）：
- 検索で見つかった議事録に書かれていることだけを書くこと。見つからない内容を推測や一般知識で埋めないこと
- ${subject}の議論がほとんど見つからない時期は、titleを「目立った議論なし」とし、summaryには「この時期は、目立った議論が確認できませんでした」と書くこと。少しだけ見つかった場合は、少ないことを伝えたうえで、見つかった内容だけを書くこと
- 前の時期と議論の内容があまり変わらない場合は、titleを「前の時期と同じ話が続く」のようにし、summaryに「前の時期と大きな違いはありません」とはっきり書いたうえで、続いている話を書くこと。違いや進展を無理に作らないこと
- 上の2つの場合は、文章が短くなってよい。文字数を満たすために内容を足さないこと。detailに書き足すことがなければ空文字 "" にすること

条件：
- 必ず5つの時期を、古い順（最初が一番古い）に並べること
- eraは西暦で書くこと（「令和」「平成」は使わない）。例：「2005〜2009年」「2010〜2014年」
- titleは20字以内で、何が話し合われたかが普段の言葉でそのまま伝わるものにすること。具体的な物事を入れて「〜をどうするか」「〜が足りない」のように書く。「問題の表面化」「政策として整備」「取り組みが本格化」「新たな局面へ」のような、どのテーマにも当てはまる抽象的な言い方や、硬い熟語を並べた言い方は使わないこと
- summaryは120〜180字。この時期に何が問題になり、どんな意見や市の答えがあったかを具体的に書き、ほかの時期と比べた特徴がわかるようにすること。詳しい説明を開かなくても、この文章だけで時期ごとの違いが読み取れるようにすること
- detailは150〜200字。具体的な出来事・争点・背景・変化の理由を書くこと。summaryの言い換えや繰り返しはしないこと
- 議会・行政の専門用語は普通の言葉に言い換え、中学生が読んでも意味が通じる平易な文章にすること`

  try {
    const data = await callOpenAi(apiKey, {
      model: 'gpt-4.1-mini',
      input: prompt as any,
      tools: [{
        type: 'file_search',
        vector_store_ids: [miyakoVectorStoreId],
      }],
    }, event, isPair ? `miyako/keyword-pair: ${word}×${wordB}` : `miyako/keyword: ${word}`)

    const raw = extractText(data)
    const jsonMatch = raw.match(/\{[\s\S]*\}/)
    if (!jsonMatch) throw createError({ statusCode: 500, statusMessage: 'AI応答のJSON解析に失敗しました。' })
    const parsed = JSON.parse(jsonMatch[0])
    return { phases: parsed.phases as { era: string; title: string; summary: string; detail: string }[] }
  } catch (e: any) {
    wrapApiError(e, '議事録の検索に失敗しました。')
  }
})
