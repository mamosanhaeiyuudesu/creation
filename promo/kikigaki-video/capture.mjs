// プロモーション動画用の画面撮影。ローカルの dev（:3009）を開き、
// 認証プラグインを偽物に差し替えて、/api/* には下の架空データを返す。
// DB・AI・Firebase には何も届かない（アプリ側のコードは変えない）。
import { chromium } from 'playwright-core'
import { mkdirSync, writeFileSync, existsSync, readdirSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'

const BASE = process.env.BASE ?? 'http://localhost:3009'
const OUT = resolve('public/shots')
mkdirSync(OUT, { recursive: true })

const p = (content, note = '') => ({ content, note })
const task = (assignee, t, due, dueDate) => ({ assignee, task: t, due, dueDate })

const minutes = {
  mode: 'meeting', layout: 3, onePage: true,
  title: '春の直売イベント 打ち合わせ',
  date: '2026-03-12',
  participants: ['田中', '佐藤', '阪中'],
  summary: '4月の直売イベントに向けて、出す品目と当日の分担を話し合った。野菜の詰め合わせを目玉にし、値段は1袋500円にする。チラシは今月中に配る。雨の場合の扱いは次回決める。',
  decisions: [
    p('直売イベントは4月18日（土）に開く', '時間は午前9時から正午まで'),
    p('野菜の詰め合わせは1袋500円にする'),
    p('会場は公民館の駐車場にする'),
  ],
  discussions: [], keyMessages: [], eventCandidates: [],
  topics: [
    p('出す品目', '春キャベツと新玉ねぎを中心にする。いちごは量が読めないため、当日あれば並べる。'),
    p('値段のつけ方', '会計を早くするため、詰め合わせは500円にそろえる案でまとまった。'),
    p('お知らせの方法', '回覧板とチラシに加えて、直売所の入口に張り紙を出す。'),
    p('雨の日の扱い', '中止か屋内に移すかは決まらず、次回もう一度話し合う。'),
  ],
  taskCandidates: [
    task('佐藤', 'チラシを作って配る', '今月中', '2026-03-31'),
    task('田中', '公民館の駐車場を予約する', '来週まで', '2026-03-19'),
    task('阪中', '詰め合わせ用の袋を用意する', 'イベントの前の週まで', '2026-04-10'),
  ],
  unclearPoints: ['「阪中」さんの漢字が正しいか確かめてください。'],
  tags: ['直売'],
}
const fix = (s) => s.replaceAll('阪中', '坂中')
const revised = { ...JSON.parse(fix(JSON.stringify(minutes))), unclearPoints: [] }

const transcript = `田中：それでは、4月の直売イベントの打ち合わせを始めます。
佐藤：日にちは4月18日の土曜でどうですか。
阪中：大丈夫です。時間は午前中がいいと思います。
田中：では9時から正午までにしましょう。会場は公民館の駐車場で。
佐藤：品目は春キャベツと新玉ねぎが中心ですね。
阪中：詰め合わせは500円にそろえると会計が早いです。
田中：いいですね。チラシは佐藤さん、お願いできますか。
佐藤：今月中に作って配ります。
阪中：雨の日はどうしましょう。
田中：それは次回もう一度話しましょう。`

const item = (id, title, date, mode, tags, summary) => ({ id, title, date, mode, tags, summary, audioName: '', createdAt: `${date}T10:00:00Z` })
const records = [
  item('demo', minutes.title, '2026-03-12', 'meeting', ['直売'], minutes.summary),
  item('r2', '土づくりの勉強会', '2026-03-05', 'talk', ['勉強会'], '堆肥の入れ方と時期についての話。'),
  item('r3', '直売所の当番の相談', '2026-02-24', 'meeting', ['直売'], '春からの当番の回し方を決めた。'),
  item('r4', '先輩農家さんに聞いた苗づくり', '2026-02-10', 'talk', ['勉強会'], '苗づくりで気をつけることを聞いた。'),
  item('r5', '出荷組合の定例会', '2026-01-28', 'meeting', ['組合'], '今年の出荷の予定を共有した。'),
]

let current = minutes
let jobs = []
const state = { user: { id: 'demo', email: 'demo@example.com', displayName: '田中' } }

async function mockApi(route) {
  const url = new URL(route.request().url())
  const path = url.pathname
  const json = (body) => route.fulfill({ json: body })
  if (path === '/api/me') return json({ user: state.user, withdrawn: null, usage: { usedPercent: 12, exhausted: false }, isAdmin: false, pendingApproval: false })
  if (path === '/api/records') return json({ records })
  if (path === '/api/tags') return json({ tags: [{ tag: '直売', count: 2 }, { tag: '勉強会', count: 2 }, { tag: '組合', count: 1 }] })
  if (path === '/api/minutes/jobs') return json({ jobs })
  if (path === '/api/minutes' ) {
    jobs = [{ id: 'job', status: 'pending', mode: 'meeting', recordId: '', error: '', createdAt: new Date().toISOString() }]
    return json({ jobId: 'job' })
  }
  if (path === '/api/minutes/revise') { current = revised; return json({ minutes: revised }) }
  if (path === '/api/records/demo') {
    if (route.request().method() === 'PATCH') return json({ minutes: current })
    return json({ record: { ...records[0], transcript, updatedAt: records[0].createdAt, minutes: current } })
  }
  // 想定していない呼び出しは、dev サーバーへ通さずここで止める
  return json({})
}

async function mockAuthPlugin(route) {
  // 元のモジュールの import 先をそのまま使い、中身だけ差し替える
  const res = await route.fetch()
  const src = await res.text()
  const imports = src.split('\n').filter((l) => /^import .*(defineNuxtPlugin|useState)/.test(l)).join('\n')
  const body = `${imports}
export default defineNuxtPlugin(() => {
  const state = useState('kk-auth', () => ({ user: null, checked: false }))
  state.value = { user: ${JSON.stringify(state.user)}, checked: true }
  return { provide: { fbAuth: { currentUser: { getIdToken: async () => 'demo' } }, fbReady: Promise.resolve() } }
})`
  if (!/defineNuxtPlugin/.test(imports)) throw new Error('認証プラグインの import が読めません:\n' + src.slice(0, 800))
  return route.fulfill({ status: 200, contentType: 'text/javascript', body })
}

function chromePath() {
  const root = join(homedir(), 'Library/Caches/ms-playwright')
  for (const d of readdirSync(root).filter((n) => n.startsWith('chromium-')).sort().reverse()) {
    const f = join(root, d, 'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing')
    if (existsSync(f)) return f
  }
  return '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
}

const browser = await chromium.launch({ executablePath: chromePath() })
const context = await browser.newContext({
  viewport: { width: 390, height: 780 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true,
  locale: 'ja-JP', timezoneId: 'Asia/Tokyo', acceptDownloads: true,
})
await context.addInitScript(() => localStorage.setItem('kk-drive-connected', '1'))
await context.route(/\/api\//, (r) => (new URL(r.request().url()).pathname.startsWith('/api/') ? mockApi(r) : r.continue()))
await context.route(/plugins\/firebase\.client\.ts/, mockAuthPlugin)
// 開発用の道具（Nuxt DevTools）は映さない
const page = await context.newPage()
page.on('pageerror', (e) => console.log('pageerror', e.message))

const meta = {}
const HIDE = '#nuxt-devtools-container, nuxt-devtools-frame, #vue-inspector-container { display:none !important } .kk-notice--error { display:none !important }'
async function ready() {
  await page.addStyleTag({ content: HIDE })
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(900)
}
async function rect(locator) {
  const b = await locator.first().boundingBox()
  return b && { x: b.x, y: b.y, w: b.width, h: b.height }
}
async function shot(name, targets = {}, opts = {}) {
  const rects = {}
  for (const [k, l] of Object.entries(targets)) rects[k] = await rect(l)
  await page.screenshot({ path: join(OUT, `${name}.png`), ...opts })
  const size = await page.evaluate(() => ({ w: document.documentElement.clientWidth, h: document.documentElement.scrollHeight }))
  meta[name] = { rects, page: size }
  console.log('shot', name)
}

await page.goto(BASE + '/', { waitUntil: 'networkidle' })
await page.getByText('これまでの議事録').waitFor({ timeout: 60000 })
await ready()
await shot('home', { create: page.locator('.kk-action--main') })

await page.locator('.kk-action--main').click()
await page.locator('#transcript-text').waitFor()
await page.waitForTimeout(800)
await shot('sheet-empty', { text: page.locator('#transcript-text') })
await page.locator('#transcript-text').fill(transcript)
await page.locator('#transcript-text').evaluate((el) => { el.scrollTop = 0; el.blur() })
const run = page.getByRole('button', { name: /このテキストから/ })
await shot('sheet-filled', { text: page.locator('#transcript-text'), run })
await run.scrollIntoViewIfNeeded()
await page.waitForTimeout(500)
await shot('sheet-run', { run })
await run.click()
await page.getByText('この画面を閉じても、作成は続きます。').waitFor()
await shot('sheet-waiting')
jobs = []

await page.goto(BASE + '/records/demo', { waitUntil: 'networkidle' })
await page.locator('#revise-input').waitFor({ timeout: 60000 })
await ready()
await shot('record-top', { revise: page.locator('.kk-assist'), pdf: page.getByTitle('PDFのダウンロード'), drive: page.getByTitle('Googleドライブに保存') })

// 縦に長い1枚（スクロールの演出用）。下に固定される操作の列は、いったん隠す
const noBar = await page.addStyleTag({ content: '.kk-save-bar{visibility:hidden !important}' })
const heading = (t) => page.locator('.kk-sec-title', { hasText: t })
await shot('record-full', { decisions: heading('決まったこと'), tasks: heading('やること'), topics: heading('話し合ったこと') }, { fullPage: true })
await noBar.evaluate((el) => el.remove())

await page.locator('#revise-input').fill('阪中さんを坂中さんに直して')
await page.locator('#revise-input').evaluate((el) => el.blur())
const fixBtn = page.locator('.kk-assist-run')
await shot('revise-typed', { input: page.locator('#revise-input'), run: fixBtn })
await fixBtn.click()
await page.getByText('AIが直しました').waitFor()
await page.waitForTimeout(3500)
await shot('revise-done', { msg: page.locator('.kk-msg').first() })

// PDF はアプリの実際の機能で作る
await page.reload({ waitUntil: 'networkidle' })
await page.locator('#revise-input').waitFor()
await ready()
const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 90000 }), page.getByTitle('PDFのダウンロード').click()])
await dl.saveAs(join(OUT, 'minutes.pdf'))
console.log('saved pdf')

writeFileSync(join(OUT, 'meta.json'), JSON.stringify(meta, null, 2))
await browser.close()
