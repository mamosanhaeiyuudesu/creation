// お気に入り（★）の一覧。左メニュー・ホームの入口の件数と、お気に入りの画面で共有する。
// 確認画面で★を付け外しして保存したら touched() を呼ぶ（件数を合わせる）。

import type { StarGroup } from '~/utils/stars'

export function useStars() {
  const { authedFetch } = useAuth()
  const groups = useState<StarGroup[]>('kk-stars', () => [])
  const loaded = useState<boolean>('kk-stars-loaded', () => false)
  const loading = useState<boolean>('kk-stars-loading', () => false)
  const count = computed(() => groups.value.reduce((n, g) => n + g.items.length, 0))

  async function load(): Promise<void> {
    loading.value = true
    try {
      groups.value = (await authedFetch<{ groups: StarGroup[] }>('/api/stars')).groups
      loaded.value = true
    } finally {
      loading.value = false
    }
  }

  /** まだ読み込んでいなければ読み込む（失敗しても入口が出ないだけなので握りつぶす） */
  async function ensure(): Promise<void> {
    if (!loaded.value && !loading.value) await load().catch(() => {})
  }

  /** ★が変わった議事録を保存したときに呼ぶ */
  function touched() {
    load().catch(() => {})
  }

  function reset() {
    groups.value = []
    loaded.value = false
  }

  return { groups, loaded, loading, count, load, ensure, touched, reset }
}
