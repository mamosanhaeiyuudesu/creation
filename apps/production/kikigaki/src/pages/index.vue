<template>
  <div>
    <!-- ログインしているか分かるまでは何も出さない（一瞬ログイン画面が見えるのを防ぐ） -->
    <p v-if="!checked" class="kk-lead py-10 text-center">読み込んでいます…</p>

    <!-- ── ログインしていないとき ───────────────────────────── -->
    <template v-else-if="!isLoggedIn">
      <h1 class="kk-h1 mt-6">会議のテキストから<br>議事録を作ります</h1>
      <p class="kk-lead mt-2">
        会議の内容を書いたテキストをアップロードするか貼り付けるだけ。AIが話し合いの内容を1枚にまとめます。
        できた議事録はその場で直せて、PDFにして配れます。
      </p>

      <p v-if="errorMessage" class="kk-notice kk-notice--error mt-4">{{ errorMessage }}</p>

      <div class="mt-5">
        <button class="kk-btn" :disabled="busy" @click="loginWithGoogle">
          Googleで始める
        </button>

        <!-- メールのリンクでログイン。押すまでは入力欄を出さない（画面の要素を減らす） -->
        <div class="mt-2">
          <button v-if="!showEmailForm" class="kk-btn-sub" :disabled="busy" @click="showEmailForm = true">
            メールアドレスで始める
          </button>

          <div v-else class="kk-card px-4 py-4">
            <template v-if="!linkSentTo">
              <label class="kk-field-label" for="login-email">メールアドレス</label>
              <input
                id="login-email"
                v-model="email"
                type="email"
                inputmode="email"
                autocomplete="email"
                placeholder="れい: tanaka@example.com"
                class="kk-input"
                @keyup.enter="sendLink"
              >
              <p class="kk-note mt-2">
                パスワードはありません。入力したアドレスにログイン用のリンクを送ります。
              </p>
              <button class="kk-btn mt-4" :disabled="busy || !email.trim()" @click="sendLink">
                ログイン用のリンクを送る
              </button>
              <button class="kk-btn-text mt-2 mx-auto block" :disabled="busy" @click="showEmailForm = false">
                やめる
              </button>
            </template>

            <template v-else>
              <p class="kk-h2">メールを送りました</p>
              <p class="kk-lead mt-3">
                <strong>{{ linkSentTo }}</strong> にログイン用のリンクを送りました。
                メールを開いて、中のボタン（リンク）を押してください。
              </p>
              <p class="kk-note mt-3">
                数分たっても届かないときは、迷惑メールのフォルダをご確認ください。
                それでも無いときは、アドレスを打ち直してもう一度お試しください。
              </p>
              <button class="kk-btn-sub mt-4" @click="resetEmailForm">別のアドレスで送り直す</button>
            </template>
          </div>
        </div>
      </div>

      <p class="kk-note mt-5">
        始める前に<NuxtLink to="/terms" class="underline">利用規約</NuxtLink>と<NuxtLink to="/privacy" class="underline">プライバシーポリシー</NuxtLink>をご確認ください。
      </p>
    </template>

    <!-- ── 退会中（お休み／削除予約中）のとき。戻すか、今すぐ消すかを選んでもらう ───────── -->
    <template v-else-if="withdrawn">
      <h1 class="kk-h1 mt-6">おかえりなさい</h1>
      <p v-if="errorMessage" class="kk-notice kk-notice--error mt-4">{{ errorMessage }}</p>

      <!-- お休み中（期限なし） -->
      <template v-if="withdrawn.kind === 'rest'">
        <p class="kk-lead mt-2">
          いまはお休み中です。これまでの議事録はそのままお預かりしています。再開すると、続きから使えます。
        </p>
        <div class="mt-5">
          <button class="kk-btn" :disabled="resuming" @click="resume">
            {{ resuming ? '再開しています…' : '再開する' }}
          </button>
        </div>
      </template>

      <!-- 削除予約中。予定日の前なら取り消せる -->
      <template v-else-if="!withdrawn.expired">
        <p class="kk-lead mt-2">
          いまは削除の手続き中です。これまでの議事録は
          <strong v-if="withdrawn.deleteAfterLabel">{{ withdrawn.deleteAfterLabel }}</strong><template v-else>予定日</template>
          以降に消えます。取り消すと、そのまま使えます。
        </p>
        <div class="mt-5">
          <button class="kk-btn" :disabled="resuming" @click="resume">
            {{ resuming ? '取り消しています…' : '削除を取り消して、再開する' }}
          </button>
        </div>
      </template>
      <template v-else>
        <p class="kk-lead mt-2">
          削除の予定日（{{ withdrawn.deleteAfterLabel }}）を過ぎました。前の議事録は近いうちに消えるため、戻すことはできません。
          もう一度使うときは、いったんすべて消してから、あらためて登録してください。
        </p>
      </template>

      <p class="kk-note mt-5">
        データを今すぐ消したいときは
        <button type="button" class="underline" :disabled="resuming" @click="eraseOpen = true">今すぐすべて消す</button>
        を押してください。
      </p>
      <WithdrawSheet v-model="eraseOpen" erase-only @done="onErased" />
    </template>

    <!-- ── ログインしているとき（PC） ─────────────────────────────
         PCでは議事録の一覧も「新しく作る」も左メニューにあるので、ホームは使い方だけ。
         議事録がある人がキキガキを開いた直後は、一番新しく作った議事録へ移る（ホームはほぼ見ない） -->
    <div v-else-if="isWide" class="kk-howto-page">
      <p v-if="redirecting" class="kk-lead py-10 text-center">読み込んでいます…</p>
      <template v-else>
        <p v-if="errorMessage" class="kk-notice kk-notice--error mb-3">{{ errorMessage }}</p>
        <HowToUse />
      </template>
    </div>

    <!-- ── ログインしているとき（スマホ・タブレット。左メニューが無いので、作るボタンと一覧をここに出す） ── -->
    <template v-else>
      <p v-if="errorMessage" class="kk-notice kk-notice--error mb-3">{{ errorMessage }}</p>
      <p v-if="savedMessage" class="kk-notice kk-notice--info kk-msg mb-3">
        <span>{{ savedMessage }}</span>
        <button type="button" class="kk-msg-close" aria-label="閉じる" @click="savedMessage = ''">✕</button>
      </p>

      <!-- ドライブにつながっていないと、PDFをドライブに残せない。気づかれないと困るので帯で目立たせる -->
      <section v-if="!driveConnected" class="kk-drive-banner mb-3" role="alert">
        <span class="kk-drive-banner-dot" aria-hidden="true">!</span>
        <p class="flex-1 min-w-0 m-0">
          <strong>Googleドライブとつながっていません。</strong>
          つなぐと、作ったPDFが自動でドライブの「キキガキ議事録」フォルダに保存されます。
        </p>
        <button class="kk-drive-banner-btn" :disabled="driveBusy" @click="connectDrive">
          {{ driveBusy ? '画面を開いています…' : 'ドライブとつなぐ' }}
        </button>
      </section>

      <h1 class="kk-h1 m-0">議事録</h1>

      <!-- 承認制で、まだ承認されていない人。押しても AI を呼ばないよう、始める操作を止める -->
      <p v-if="pendingApproval" class="kk-notice kk-notice--info mt-3 mb-0">
        <strong>ただいま利用の準備中です。</strong>
        準備ができしだい、議事録を作れるようになります。しばらくお待ちください。
      </p>

      <p v-if="usageExhausted && !pendingApproval" class="kk-notice kk-notice--warn mt-3 mb-0">
        <template v-if="usageFreeTier">今月の無料の分を使い切りました。続けるには「設定」からお支払いの手続きをしてください。来月1日にはまた無料の分が戻ります。</template>
        <template v-else>今月のAI利用量を使い切りました。来月1日から、またお使いいただけます。</template>
      </p>

      <!-- 始める操作。押しても画面は変わらず、下のシートで入力する -->
      <div class="kk-actions mt-3">
        <button type="button" class="kk-action kk-action--main" :disabled="pendingApproval || usageExhausted" @click="showTextSheet = true">
          <span class="kk-action-icon">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
          </span>
          <span class="min-w-0">
            <span class="kk-action-title">テキストから議事録を作る</span>
            <span class="kk-action-desc">ファイルをアップロードするか、テキストを貼り付け</span>
          </span>
        </button>
      </div>

      <!-- 議事録が1件もないときは、一覧の代わりに使い方を出す -->
      <HowToUse v-if="recordsLoaded && !records.length" class="mt-4" />

      <MinutesPdfMaker ref="pdfMaker" />

      <!-- 削除の確認（確認画面と同じ文言）。消している間は閉じられないようにする -->
      <BottomSheet
        :model-value="!!pendingDelete"
        :title="`この${recordName(pendingDelete?.mode)}を消しますか？`"
        :closable="!deleting"
        @update:model-value="pendingDelete = null"
      >
        <p class="kk-lead m-0"><strong>{{ pendingDelete?.title || `（名前のない${recordName(pendingDelete?.mode)}）` }}</strong></p>
        <p class="kk-lead mt-1">一度消すと元には戻せません。</p>
        <div class="mt-4 flex flex-col gap-2">
          <button class="kk-btn-sub" :disabled="deleting" @click="removeRow">
            {{ deleting ? '消しています…' : 'はい、消します' }}
          </button>
          <button class="kk-btn-text" :disabled="deleting" @click="pendingDelete = null">やめる</button>
        </div>
      </BottomSheet>

      <!-- お気に入り（★を付けた項目をまとめて見る画面）への入口。スマホには左メニューが無いので、一覧の上に置く -->
      <NuxtLink v-if="recordsLoaded && records.length" to="/stars" class="kk-card kk-stars-entry mt-4">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z" /></svg>
        お気に入り
        <span class="kk-stars-entry-count">{{ starCount ? `${starCount}件` : '' }}</span>
        <svg class="kk-stars-entry-go" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>
      </NuxtLink>

      <section v-if="!recordsLoaded || records.length" class="kk-card kk-list" :class="recordsLoaded && records.length ? 'mt-2' : 'mt-4'">
        <div class="kk-list-head">
          <h2 class="kk-h2 m-0">これまでの議事録</h2>
          <span v-if="records.length" class="kk-note">
            {{ activeTag ? `${filteredRecords.length} / ${records.length}件` : `${records.length}件` }}
          </span>
          <!-- 概要の表示は見出しの行の右端に（タグの行はタグがある人だけに出す） -->
          <label v-if="records.length" class="kk-tagbar-toggle"><input v-model="showSummary" type="checkbox"> 概要を表示</label>
        </div>

        <!-- タグで絞り込む（1つだけ選ぶ。既定は「すべて」）。多い順に並べ、入りきらなければ横にスクロール。
             選んだタグは URL（?tag=）に残す＝議事録を開いて戻っても絞り込んだまま -->
        <div v-if="records.length && tagCounts.length" class="kk-tagbar">
          <div class="kk-tagbar-chips" role="group" aria-label="タグで絞り込む">
            <button type="button" class="kk-tagbar-chip" :class="{ 'is-on': !activeTag }" @click="setTag('')">
              すべて<span class="kk-tagbar-count">{{ records.length }}</span>
            </button>
            <button
              v-for="t in tagCounts"
              :key="t.tag"
              type="button"
              class="kk-tagbar-chip"
              :class="{ 'is-on': activeTag === t.tag }"
              @click="setTag(t.tag)"
            >
              #{{ t.tag }}<span class="kk-tagbar-count">{{ t.count }}</span>
            </button>
          </div>
        </div>

        <p v-if="!records.length" class="kk-lead px-4 py-6 m-0">読み込んでいます…</p>

        <table v-else class="kk-table">
          <thead>
            <tr>
              <th>会議の名前</th>
              <th class="kk-col-date">会議の日</th>
              <th class="kk-col-actions" :class="{ 'kk-col-actions--narrow': !driveConnected }"><span class="sr-only">操作</span></th>
            </tr>
          </thead>
          <!-- 会議の日の新しい順で、月ごとに見出しを入れる（日付が無いものは先頭の「日付なし」。PCの左メニューと同じ並び） -->
          <tbody v-for="g in groupedRecords" :key="g.key">
            <tr class="kk-group-row">
              <th colspan="3" scope="colgroup">{{ g.label }}</th>
            </tr>
            <tr v-for="r in g.items" :key="r.id" @click="openRow(r.id)">
              <td>
                <!-- 名前を変えている行は入力欄にする（Enter・欄を離れると保存、Esc でやめる） -->
                <div v-if="editingId === r.id" class="kk-row-edit" @click.stop>
                  <input
                    ref="titleInput"
                    v-model="titleDraft"
                    class="kk-input kk-row-edit-input"
                    :maxlength="MAX_TITLE_LENGTH"
                    aria-label="会議の名前"
                    :disabled="titleSaving"
                    @keydown.enter="onTitleEnter"
                    @keydown.esc="cancelTitle"
                    @blur="saveTitle"
                  >
                </div>
                <div v-else class="kk-row-head">
                  <!-- 名前と「名前を変える」は離さない（名前が長くても、ボタンだけ次の行に落ちないように） -->
                  <span class="kk-row-name">
                    <NuxtLink :to="`/records/${r.id}`" class="kk-row-title" @click.stop>
                      <!-- 種類（話し合い／聞き取り）。名前の頭に置いて、一覧で見分けられるようにする -->
                      <MinutesModeBadge :mode="r.mode" compact />
                      <span class="truncate">{{ r.title || `（名前のない${recordName(r.mode)}）` }}</span>
                    </NuxtLink>
                    <!-- スマホでは出さない（タイトルに幅を回す。名前は編集画面で変えられる） -->
                    <button
                      type="button"
                      class="kk-row-icon kk-row-rename kk-pc-only"
                      :disabled="!!rowBusy"
                      :aria-label="`${r.title || '議事録'}の名前を変える`"
                      title="名前を変える"
                      @click.stop="startTitle(r)"
                    >
                      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4l10-10-4-4L4 16zM13 7l4 4" /></svg>
                    </button>
                  </span>
                  <!-- 行のタグを押しても、そのタグで絞り込める（スマホでは日付の行に並べる） -->
                  <button
                    v-for="t in r.tags"
                    :key="t"
                    type="button"
                    class="kk-row-tag kk-pc-only"
                    :class="{ 'is-on': activeTag === t }"
                    :title="`「${t}」で絞り込む`"
                    @click.stop="setTag(t)"
                  >
                    #{{ t }}
                  </button>
                </div>
                <!-- 名前の下に概要を出す（「概要を表示」にチェックを入れたときだけ。既定は日付と名前だけのコンパクトな一覧） -->
                <p v-if="showSummary && r.summary" class="kk-row-summary">{{ r.summary }}</p>
                <!-- スマホだけ: 名前の下に日付とタグ -->
                <span class="kk-row-sub">
                  <span>{{ r.dateLabel }}</span>
                  <button
                    v-for="t in r.tags"
                    :key="t"
                    type="button"
                    class="kk-row-tag"
                    :class="{ 'is-on': activeTag === t }"
                    @click.stop="setTag(t)"
                  >
                    #{{ t }}
                  </button>
                </span>
              </td>
              <td class="kk-col-date">{{ r.date ? formatDateLabel(r.date) : '—' }}</td>
              <!-- 開かずにPDF・ドライブ保存・削除（スマホでも出す。「⋯」のメニューに隠さない）。
                   行を押すと開くので、ここだけ伝わらないよう止める -->
              <td class="kk-col-actions" @click.stop>
                <!-- アイコンを並べる（1回押すだけで済むように） -->
                <div class="kk-row-actions">
                  <button
                    v-if="driveConnected"
                    type="button"
                    class="kk-row-icon"
                    :disabled="!!rowBusy"
                    :aria-label="`${r.title || '議事録'}をGoogleドライブに保存`"
                    title="Googleドライブに保存"
                    @click="driveRow(r)"
                  >
                    <span v-if="rowBusy?.id === r.id && rowBusy.kind === 'drive'" class="kk-row-spin" />
                    <GoogleDriveIcon v-else />
                  </button>
                  <button
                    type="button"
                    class="kk-row-icon"
                    :disabled="!!rowBusy"
                    :aria-label="`${r.title || '議事録'}のPDFをダウンロード`"
                    title="PDFのダウンロード"
                    @click="downloadRow(r)"
                  >
                    <span v-if="rowBusy?.id === r.id && rowBusy.kind === 'pdf'" class="kk-row-spin" />
                    <svg v-else viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11M7 11l5 5 5-5M5 20h14" /></svg>
                  </button>
                  <button
                    type="button"
                    class="kk-row-icon kk-row-icon--danger"
                    :disabled="!!rowBusy"
                    :aria-label="`${r.title || '議事録'}を削除`"
                    title="削除"
                    @click="pendingDelete = r"
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" /></svg>
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </section>
    </template>
  </div>
</template>

<script setup lang="ts">
import { SERVICE } from '~/config/service'
import { recordName } from '~/config/minutesLabels'
import { apiMessage } from '~/utils/apiMessage'
import { formatDateLabel, formatMeetingDate } from '~/utils/formatDate'
import { countTags } from '~/utils/tags'
import { groupByMonth } from '~/utils/sortRecords'

/** 会議の名前の上限（サーバーの MAX_TITLE_LENGTH と同じ） */
const MAX_TITLE_LENGTH = 100
import type { MinutesRecord, RecordSummary } from '~/types/minutes'
import type MinutesPdfMakerType from '~/components/MinutesPdfMaker.vue'

// PCのホームは使い方だけなので、残りの幅のまん中に置く（スマホは元々まん中）
definePageMeta({ center: true })
useHead({ title: `${SERVICE.name} — 会議のテキストから議事録を` })

const router = useRouter()
const route = useRoute()
const { isLoggedIn, checked, signInWithGoogle, sendLoginLink, catchRedirectError, authedFetch, resumeAccount } = useAuth()
const { withdrawn, refresh: refreshWithdrawn, isWithdrawnError } = useWithdrawn()

const errorMessage = ref('')
const busy = ref(false)
const showEmailForm = ref(false)
const email = ref('')
const linkSentTo = ref('')

const { connected: driveConnected, refresh: refreshDrive, connect: connectDriveNow, ensureToken, uploadPdf } = useDrive()
const driveBusy = ref(false)

async function connectDrive() {
  errorMessage.value = ''
  driveBusy.value = true
  try {
    await connectDriveNow()
  } catch (e) {
    errorMessage.value = apiMessage(e)
  }
  driveBusy.value = false
}

// 一覧は左メニューと共有する（ここで消した・名前を変えたものは、左メニューにもすぐ映る）
const { records: sharedRecords, loaded: recordsLoaded, load: loadShared, removeLocal, patchLocal, reset: resetRecords } = useRecordList()
const records = computed(() =>
  sharedRecords.value.map((r) => ({ ...r, dateLabel: formatMeetingDate(r.date, r.createdAt) }))
)

// 「文章から議事録を作る」のシート（シート自体はレイアウトにある。PCは左メニューの「新しく作る」から開く）
const showTextSheet = useState<boolean>('kk-text-sheet-open', () => false)

// ── PC（左メニューがある幅）か。PCのホームは使い方だけにする ──
const isWide = ref(false)
let wideQuery: MediaQueryList | null = null
function onWideChange() {
  isWide.value = !!wideQuery?.matches
}

// キキガキを開いた直後（ロゴなどで戻ってきたのではない）にPCでホームを開いたら、一番新しく作った議事録へ移る
const landed = useState<boolean>('kk-landed', () => false)
const redirecting = ref(false)
/** 一覧を読み、開いた直後なら最新の議事録へ移る（ログインの確認は後から終わることがあるので、両方の入口から呼ぶ） */
async function loadAndLand() {
  ensureStars()
  await loadRecords()
  await openNewestIfLanding()
  redirecting.value = false
}
async function openNewestIfLanding() {
  if (landed.value || !isWide.value) return
  const newest = [...sharedRecords.value].sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0]
  if (newest) await router.replace(`/records/${newest.id}`)
}

// ── お気に入り（★）の件数（入口に出す） ──
const { count: starCount, ensure: ensureStars, touched: touchStars, reset: resetStars } = useStars()

// ── タグで絞り込む ──
const { version: tagsVersion, load: loadTags } = useTags()
const tagCounts = computed(() => countTags(records.value))
/** 選んでいるタグ（URL の ?tag=）。今の一覧に無いタグ（消した・名前を変えた）なら「すべて」扱い */
const activeTag = computed(() => {
  const t = String(route.query.tag ?? '')
  return tagCounts.value.some((c) => c.tag === t) ? t : ''
})
const filteredRecords = computed(() =>
  activeTag.value ? records.value.filter((r) => r.tags.includes(activeTag.value)) : records.value
)

// 一覧に概要を出すか。既定は出さない（日付と名前だけのコンパクトな一覧）。チェックはこの端末に覚えておく
const SHOW_SUMMARY_KEY = 'kk-list-show-summary'
const showSummary = ref(false)
watch(showSummary, (v) => {
  try {
    localStorage.setItem(SHOW_SUMMARY_KEY, v ? '1' : '0')
  } catch {
    // 保存できない環境（プライベートブラウズなど）では、その場だけ切り替わる
  }
})

// ── 並び順: 会議の日の新しい順で月ごとに区切る（PCの左メニューと同じ。並べ替えの切り替えは置かない） ──
const groupedRecords = computed(() => groupByMonth(filteredRecords.value))

// ── 一覧から会議の名前を変える ──
const editingId = ref('')
const titleDraft = ref('')
const titleSaving = ref(false)
const titleInput = ref<HTMLInputElement[] | HTMLInputElement | null>(null)

/** 行を押したら編集画面を開く */
function openRow(id: string) {
  // 名前を変えている最中は、行を押しても開かない
  if (editingId.value) return
  router.push(`/records/${id}`)
}

function startTitle(r: RecordSummary) {
  editingId.value = r.id
  titleDraft.value = r.title
  nextTick(() => {
    const el = Array.isArray(titleInput.value) ? titleInput.value[0] : titleInput.value
    el?.focus()
    el?.select()
  })
}

function cancelTitle() {
  editingId.value = ''
}

/** Enter で保存（IMEの変換確定のEnterでは保存しない） */
function onTitleEnter(e: KeyboardEvent) {
  if (e.isComposing || e.keyCode === 229) return
  e.preventDefault()
  saveTitle()
}

async function saveTitle() {
  const id = editingId.value
  if (!id || titleSaving.value) return
  const row = records.value.find((r) => r.id === id)
  const next = titleDraft.value.replace(/\s+/g, ' ').trim()
  // 変わっていなければ閉じるだけ
  if (!row || next === row.title) {
    editingId.value = ''
    return
  }
  errorMessage.value = ''
  titleSaving.value = true
  try {
    const res = await authedFetch<{ title: string }>(`/api/records/${id}/title`, { method: 'PATCH', body: { title: next } })
    patchLocal(id, { title: res.title })
    editingId.value = ''
  } catch (e) {
    errorMessage.value = apiMessage(e, '会議の名前を変えられませんでした。もう一度お試しください。')
  }
  titleSaving.value = false
}

function setTag(tag: string) {
  // 履歴を増やさない（戻るボタンで絞り込みを1つずつ遡らないように）
  router.replace({ query: tag ? { ...route.query, tag } : { ...route.query, tag: undefined } })
}

// 左メニューでタグの名前を変えた・消したら読み直す
watch(tagsVersion, () => {
  if (isLoggedIn.value) loadRecords()
})
const pendingApproval = useState<boolean>('kk-pending-approval', () => false)
const usageExhausted = useState<boolean>('kk-usage-exhausted', () => false)
const usageFreeTier = useState<boolean>('kk-usage-free-tier', () => false)

// ── 一覧から開かずにPDF・ドライブ保存 ──
const savedMessage = ref('')
const pdfMaker = ref<InstanceType<typeof MinutesPdfMakerType> | null>(null)
/** 今作っている行。PDF作りは画面外の1枚の版を使い回すので、同時には1件だけにする */
const rowBusy = ref<{ id: string; kind: 'pdf' | 'drive' } | null>(null)

/** 保存されている内容でPDFを作る（確認画面で保存していない直しは入らない） */
async function makeRowPdf(id: string) {
  const res = await authedFetch<{ record: MinutesRecord }>(`/api/records/${id}`)
  if (!pdfMaker.value) throw new Error('PDFの中身を用意できませんでした。画面を開き直してお試しください。')
  return await pdfMaker.value.make(res.record.minutes)
}

// ── 一覧から削除 ──
const pendingDelete = ref<RecordSummary | null>(null)
const deleting = ref(false)

async function removeRow() {
  const r = pendingDelete.value
  if (!r) return
  errorMessage.value = ''
  savedMessage.value = ''
  deleting.value = true
  try {
    await authedFetch(`/api/records/${r.id}`, { method: 'DELETE' })
    removeLocal(r.id)
    // 左メニューのタグ・お気に入りの件数を合わせる
    loadTags().catch(() => {})
    touchStars()
    savedMessage.value = `「${r.title || '議事録'}」を消しました。`
    pendingDelete.value = null
  } catch (e) {
    errorMessage.value = apiMessage(e, '消せませんでした。もう一度お試しください。')
    pendingDelete.value = null
  }
  deleting.value = false
}

async function downloadRow(r: RecordSummary) {
  errorMessage.value = ''
  savedMessage.value = ''
  rowBusy.value = { id: r.id, kind: 'pdf' }
  try {
    const { pdf, fileName } = await makeRowPdf(r.id)
    pdf.save(fileName)
    savedMessage.value = `「${r.title || '議事録'}」のPDFを保存しました。`
  } catch (e) {
    errorMessage.value = apiMessage(e, 'PDFを作れませんでした。もう一度お試しください。')
  }
  rowBusy.value = null
}

async function driveRow(r: RecordSummary) {
  errorMessage.value = ''
  savedMessage.value = ''
  rowBusy.value = { id: r.id, kind: 'drive' }
  try {
    // 許可の画面はボタンを押した直後でないとブラウザに止められるので、PDF作りより先に権限を取る
    await ensureToken()
  } catch (e) {
    errorMessage.value = apiMessage(e, 'Googleドライブとつなげませんでした。もう一度お試しください。')
    rowBusy.value = null
    return
  }
  try {
    const { pdf, fileName } = await makeRowPdf(r.id)
    await uploadPdf(pdf.output('blob'), fileName)
    savedMessage.value = `「${r.title || '議事録'}」をGoogleドライブの「キキガキ議事録」フォルダに保存しました（同じ名前のPDFは上書きしました）。`
  } catch (e) {
    errorMessage.value = apiMessage(e, 'ドライブに保存できませんでした。もう一度お試しください。')
  }
  rowBusy.value = null
}

async function loginWithGoogle() {
  errorMessage.value = ''
  busy.value = true
  try {
    await signInWithGoogle()
  } catch (e) {
    errorMessage.value = apiMessage(e)
  }
  busy.value = false
}

async function sendLink() {
  errorMessage.value = ''
  busy.value = true
  try {
    const address = email.value.trim()
    await sendLoginLink(address)
    linkSentTo.value = address
  } catch (e) {
    errorMessage.value = apiMessage(e)
  }
  busy.value = false
}

function resetEmailForm() {
  linkSentTo.value = ''
  email.value = ''
  errorMessage.value = ''
}

// ── 退会中の人の「再開（取り消し）」「今すぐ消す」 ──
const resuming = ref(false)
const eraseOpen = ref(false)

async function resume() {
  errorMessage.value = ''
  resuming.value = true
  try {
    await resumeAccount()
    withdrawn.value = null
    await loadRecords()
  } catch (e) {
    errorMessage.value = apiMessage(e, '再開できませんでした。少し時間をおいてから、もう一度お試しください。')
    // 期限が過ぎていた（410）など、状態が変わっていたら画面も合わせる
    await refreshWithdrawn().catch(() => {})
  }
  resuming.value = false
}

async function onErased() {
  withdrawn.value = null
  resetRecords()
  resetStars()
  await router.push('/')
}

async function loadRecords() {
  try {
    await loadShared()
    withdrawn.value = null
  } catch (e) {
    // 退会中の人は一覧が読めない（403）。エラーにせず「おかえりなさい」の画面に切り替える
    if (isWithdrawnError(e)) {
      await refreshWithdrawn().catch(() => {})
    } else {
      errorMessage.value = apiMessage(e, '議事録の一覧を読み込めませんでした。画面を開き直してみてください。')
    }
  }
}

// ログインが済んだ時点で読み込む（この watch が無いと、ログイン直後に一覧が空のまま見える）
watch(isLoggedIn, async (v) => {
  if (v) await loadAndLand()
  else {
    resetRecords()
    resetStars()
    withdrawn.value = null
  }
})

onMounted(async () => {
  wideQuery = window.matchMedia('(min-width: 1024px)')
  onWideChange()
  wideQuery.addEventListener('change', onWideChange)
  // 移るかどうか決まるまでは、使い方を一瞬見せないよう「読み込んでいます」にしておく
  redirecting.value = !landed.value && isWide.value
  try {
    showSummary.value = localStorage.getItem(SHOW_SUMMARY_KEY) === '1'
  } catch {
    // 読めなければ既定（出さない）のまま
  }
  refreshDrive()
  const redirectError = await catchRedirectError()
  if (redirectError) errorMessage.value = redirectError
  if (isLoggedIn.value) await loadAndLand()
})

onUnmounted(() => wideQuery?.removeEventListener('change', onWideChange))
</script>

<style scoped>
.kk-drive-banner {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.5rem 0.75rem;
  padding: 0.55rem 0.8rem;
  border-radius: 8px;
  border: 1px solid var(--kk-cta-line);
  background: var(--kk-cta-soft);
  color: var(--kk-cta-ink);
  font-size: 13px;
  line-height: 1.6;
}
.kk-drive-banner-dot {
  width: 20px;
  height: 20px;
  flex: none;
  border-radius: 999px;
  background: var(--kk-cta);
  color: #fff;
  font-size: 12px;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.kk-drive-banner-btn {
  flex: none;
  padding: 0.35rem 0.9rem;
  border: 0;
  border-radius: 999px;
  background: var(--kk-cta);
  color: #fff;
  font-family: inherit;
  font-size: 12.5px;
  font-weight: 700;
  cursor: pointer;
}
.kk-drive-banner-btn:hover:not(:disabled) { background: var(--kk-cta-strong); }
.kk-drive-banner-btn:disabled { opacity: 0.5; cursor: default; }

/* 始める操作のカード（Notta の「録音開始」「アップロード」の並びにならう） */
.kk-actions {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: 0.6rem;
}
.kk-action {
  display: flex;
  align-items: center;
  gap: 0.7rem;
  padding: 0.75rem 0.9rem;
  border: 1px solid var(--kk-line);
  border-radius: 10px;
  background: var(--kk-panel);
  box-shadow: var(--kk-shadow);
  font-family: inherit;
  text-align: left;
  color: var(--kk-ink);
  cursor: pointer;
  transition: border-color 0.15s, box-shadow 0.15s;
}
.kk-action:disabled {
  opacity: 0.5;
  cursor: default;
  box-shadow: none;
}
.kk-action:hover:not(:disabled) {
  border-color: var(--kk-accent);
  box-shadow: 0 4px 16px rgba(29, 111, 214, 0.14);
}
.kk-action-icon {
  width: 34px;
  height: 34px;
  flex: none;
  border-radius: 9px;
  background: var(--kk-cta);
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.kk-action-icon svg {
  width: 18px;
  height: 18px;
  fill: none;
  stroke: #fff;
  stroke-width: 2.4;
  stroke-linecap: round;
}
.kk-action-title {
  display: block;
  font-size: 14px;
  font-weight: 700;
  line-height: 1.4;
}
.kk-action-desc {
  display: block;
  font-size: 11.5px;
  color: var(--kk-ink-faint);
  line-height: 1.5;
}

/* お気に入りへの入口（スマホのホームだけ。PCは左メニューにある） */
.kk-stars-entry {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.6rem 1rem;
  font-size: 14px;
  font-weight: 700;
  color: var(--kk-ink);
  text-decoration: none;
}
.kk-stars-entry svg {
  width: 18px;
  height: 18px;
  flex: none;
  fill: var(--kk-star);
  stroke: var(--kk-star);
  stroke-width: 1.5;
  stroke-linejoin: round;
}
.kk-stars-entry-count {
  margin-left: auto;
  font-size: 12px;
  font-weight: 400;
  color: var(--kk-ink-faint);
}
.kk-stars-entry .kk-stars-entry-go {
  width: 16px;
  height: 16px;
  fill: none;
  stroke: var(--kk-ink-faint);
  stroke-width: 2;
  stroke-linecap: round;
}
.kk-stars-entry:hover {
  background: var(--kk-star-soft);
}

/* 一覧（表形式。1行を低くして一度にたくさん見えるようにする） */
.kk-list {
  overflow: hidden;
}
.kk-list-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
  padding: 0.65rem 1rem;
  border-bottom: 1px solid var(--kk-line);
}
/* タグの絞り込み */
.kk-tagbar {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.5rem 1rem;
  border-bottom: 1px solid var(--kk-line);
}
.kk-tagbar-chips {
  flex: 1;
  min-width: 0;
  display: flex;
  gap: 0.35rem;
  overflow-x: auto;
  scrollbar-width: thin;
}
.kk-tagbar-toggle {
  flex: none;
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  font-size: 0.8125rem;
  color: var(--kk-ink-soft);
  cursor: pointer;
  white-space: nowrap;
}
.kk-tagbar-chip {
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  height: 28px;
  padding: 0 0.7rem;
  border: 1px solid var(--kk-line);
  border-radius: 999px;
  background: var(--kk-panel);
  font-family: inherit;
  font-size: 12.5px;
  color: var(--kk-ink-soft);
  white-space: nowrap;
  cursor: pointer;
}
.kk-tagbar-chip:hover {
  border-color: var(--kk-accent);
}
.kk-tagbar-chip.is-on {
  border-color: var(--kk-accent);
  background: var(--kk-accent);
  color: #fff;
  font-weight: 700;
}
.kk-tagbar-count {
  font-size: 11px;
  opacity: 0.7;
}

/* PCのホーム（使い方だけ）は、左メニューを除いた画面のまん中に置く */
.kk-howto-page {
  min-height: calc(100dvh - 3rem);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 1rem 0 2rem;
}

/* 月ごとの見出しの行（押しても開かない） */
.kk-table tbody tr.kk-group-row {
  cursor: default;
}
.kk-table tbody tr.kk-group-row:hover {
  background: transparent;
}
.kk-table .kk-group-row th {
  padding: 0.55rem 1rem 0.3rem;
  font-size: 12px;
  font-weight: 700;
  color: var(--kk-ink-soft);
  text-align: left;
  background: transparent;
  border-bottom: 1px solid var(--kk-line);
}


/* 一覧で名前を変えるときの入力欄 */
.kk-row-edit-input {
  width: 100%;
  padding: 0.25rem 0.5rem;
  font-weight: 700;
}

/* 行の中のタグ（会議の名前の横） */
.kk-row-head {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.25rem 0.4rem;
  min-width: 0;
}
.kk-row-name {
  display: inline-flex;
  align-items: center;
  gap: 0.1rem;
  min-width: 0;
  max-width: 100%;
}
/* 名前は1行に収め、はみ出す分は「…」で省く */
.kk-row-name .kk-row-title {
  min-width: 0;
  overflow: hidden;
}
.kk-row-title .truncate {
  min-width: 0;
}
/* 名前の右の「名前を変える」。右端の操作より一回り小さくして、名前の邪魔をしない */
.kk-row-icon.kk-row-rename {
  width: 26px;
  height: 26px;
}
.kk-row-icon.kk-row-rename svg {
  width: 14px;
  height: 14px;
}
.kk-row-tag {
  flex: none;
  height: 20px;
  padding: 0 0.45rem;
  border: 0;
  border-radius: 999px;
  background: var(--kk-accent-soft);
  color: var(--kk-accent-strong);
  font-family: inherit;
  font-size: 11px;
  font-weight: 700;
  cursor: pointer;
}
.kk-row-tag:hover,
.kk-row-tag.is-on {
  background: var(--kk-accent);
  color: #fff;
}

.kk-table {
  width: 100%;
  border-collapse: collapse;
  table-layout: fixed;
}
.kk-table th {
  padding: 0.4rem 1rem;
  font-size: 11.5px;
  font-weight: 500;
  color: var(--kk-ink-faint);
  text-align: left;
  background: #f8fafd;
  border-bottom: 1px solid var(--kk-line);
}
.kk-table td {
  padding: 0.5rem 1rem;
  font-size: 13px;
  color: var(--kk-ink-soft);
  border-bottom: 1px solid var(--kk-line);
  vertical-align: middle;
}
.kk-table tbody tr {
  cursor: pointer;
  transition: background-color 0.1s;
}
.kk-table tbody tr:hover {
  background: var(--kk-accent-soft);
}
.kk-table tbody:last-child tr:last-child td {
  border-bottom: 0;
}
.kk-row-title {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  min-width: 0;
  font-size: 13.5px;
  font-weight: 700;
  color: var(--kk-ink);
  text-decoration: none;
}
/* 行の右端の操作（スマホでも出す。幅は並ぶアイコンの数に合わせる） */
.kk-col-actions {
  width: 104px;
  padding-left: 0.25rem !important;
  padding-right: 0.5rem !important;
}
.kk-col-actions--narrow {
  width: 72px;
}
.kk-row-actions {
  display: flex;
  justify-content: flex-end;
  gap: 0.15rem;
}
.kk-row-icon {
  width: 32px;
  height: 32px;
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 1px solid transparent;
  border-radius: 8px;
  background: transparent;
  color: var(--kk-ink-soft);
  cursor: pointer;
}
.kk-row-icon:hover:not(:disabled) {
  border-color: var(--kk-line);
  background: var(--kk-panel);
  color: var(--kk-accent-strong);
}
.kk-row-icon--danger:hover:not(:disabled) {
  color: var(--kk-danger);
  background: var(--kk-danger-soft);
  border-color: var(--kk-danger-line);
}
.kk-row-icon:disabled {
  opacity: 0.4;
  cursor: default;
}
.kk-row-icon svg {
  width: 17px;
  height: 17px;
  fill: none;
  stroke: currentColor;
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.kk-row-spin {
  width: 15px;
  height: 15px;
  border-radius: 999px;
  border: 2px solid var(--kk-accent);
  border-top-color: transparent;
  animation: kk-spin 0.8s linear infinite;
}
@keyframes kk-spin {
  to { transform: rotate(360deg); }
}
.kk-msg {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.75rem;
}
.kk-msg-close {
  flex-shrink: 0;
  border: 0;
  background: transparent;
  color: inherit;
  font-size: 14px;
  line-height: 1;
  cursor: pointer;
  padding: 0.1rem 0.3rem;
}

/* スマホでは列を畳み、日付とタグは名前の下に出す */
.kk-row-summary {
  margin: 8px 0 0;
  padding-top: 8px;
  border-top: 1px solid var(--kk-line);
  font-size: 0.8125rem;
  line-height: 1.6;
  color: var(--kk-ink-soft);
  white-space: pre-line;
}
.kk-row-sub {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.15rem 0.35rem;
  margin-top: 0.15rem;
  padding-left: calc(22px + 0.45rem);
  font-size: 11.5px;
  color: var(--kk-ink-faint);
}
.kk-pc-only {
  display: none !important;
}
/* スマホでは日付の列を幅0にして見せない（display: none にすると、月の見出しの行（3列ぶん）と列の数が合わず、
   右に空の列ができる） */
@media (max-width: 639px) {
  .kk-table .kk-col-date {
    width: 0;
    padding: 0;
    border-left: 0;
    border-right: 0;
    overflow: hidden;
    white-space: nowrap;
    font-size: 0;
  }
}
@media (min-width: 640px) {
  .kk-row-sub {
    display: none;
  }
  .kk-pc-only {
    display: inline-flex !important;
  }
  .kk-col-actions {
    width: 120px;
  }
  .kk-col-actions--narrow {
    width: 88px;
  }
  .kk-col-date {
    width: 190px;
  }
}
</style>
