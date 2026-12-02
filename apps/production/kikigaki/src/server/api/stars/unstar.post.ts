// お気に入りの画面から★を外す。議事録全体を画面から送り直さず、サーバーで該当の1項目だけ外して保存する
// （確認画面を別のタブで開いていても、古い中身で上書きしないため）。
// 写しの index が古くなっている（あいだに議事録を直した）ことがあるので、文章が一致するかも確かめる。

import { requireUser } from '~/server/utils/auth'
import { getRecord, updateRecordMinutes } from '~/server/utils/minutes'
import { STAR_SECTIONS, type StarSection } from '~/utils/stars'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const body = await readBody<{ recordId?: string; section?: string; index?: number; text?: string }>(event)
  const section = body?.section as StarSection
  const index = Number(body?.index)
  if (!STAR_SECTIONS.includes(section) || !Number.isInteger(index) || index < 0) {
    throw createError({ statusCode: 400, message: '外す項目が分かりませんでした。画面を開き直してお試しください。' })
  }

  const record = await getRecord(event, user.id, String(body?.recordId ?? ''))
  if (!record) {
    throw createError({ statusCode: 404, message: 'この議事録は見つかりませんでした。' })
  }
  const minutes = record.minutes
  const item = minutes[section][index] as { starred?: boolean; content?: string; task?: string } | undefined
  const text = section === 'taskCandidates' ? item?.task : item?.content
  if (!item?.starred || text !== String(body?.text ?? '')) {
    throw createError({ statusCode: 409, message: 'この項目は議事録のほうで変わっていました。一覧を読み直しました。' })
  }
  delete item.starred
  await updateRecordMinutes(event, user.id, record.id, minutes)
  return { ok: true }
})
