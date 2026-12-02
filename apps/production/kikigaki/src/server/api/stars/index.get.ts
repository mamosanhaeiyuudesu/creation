// 本人のお気に入り（★）の一覧。議事録ごとのまとまりで返す。

import { requireUser } from '~/server/utils/auth'
import { listStars } from '~/server/utils/minutes'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  return { groups: await listStars(event, user.id) }
})
