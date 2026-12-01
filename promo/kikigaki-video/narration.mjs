// ナレーションを作る。recordings/ の録音（13文を、間を3秒ほど空けて1回で読んだもの）を
// 無音の位置で切り分け、雑音を消して音量をそろえる。声は早回ししない。
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdirSync, writeFileSync, readdirSync, rmSync } from 'node:fs'

const FPS = 30
const SOURCE = `recordings/${readdirSync('recordings').find((f) => /\.(m4a|wav|mp3)$/i.test(f))}`
// 冒頭と締めは台詞が長いので、ナレーション版だけ場面を伸ばす（フレーム）
const EXTRA = { title: 30, end: 30 }

// [始まりのフレーム, 次の台詞までの区切り]。無音版の時間で書き、冒頭を伸ばした分は下でずらす
const SLOTS = [
  [8, 105 + EXTRA.title], [110, 195], [200, 405], [410, 505], [510, 583], [586, 673], [676, 752],
  [755, 865], [870, 1000], [1005, 1090], [1096, 1255], [1260, 1375], [1378, 1525 + EXTRA.end],
]

const detect = (db) => {
  const log = spawnSync('ffmpeg', ['-hide_banner', '-i', SOURCE, '-af', `silencedetect=noise=${db}dB:d=1.2`, '-vn', '-f', 'null', '-']).stderr.toString()
  const total = log.match(/Duration: (\d+):(\d+):([\d.]+)/).slice(1).reduce((n, v) => n * 60 + Number(v), 0)
  const starts = [...log.matchAll(/silence_start: ([\d.-]+)/g)].map((m) => Number(m[1]))
  const ends = [...log.matchAll(/silence_end: ([\d.-]+)/g)].map((m) => Number(m[1]))
  // 声の区間 = 無音と無音の間
  return ends.map((e, i) => [e, starts[i + 1] ?? total]).filter(([a, b]) => b - a > 0.3)
}
// 語尾の小さい声を切らないよう -35dB で区切る。最後の1文は後ろの物音が残るので終わりだけ -30dB で見る
const parts = detect(-35)
if (parts.length !== SLOTS.length) throw new Error(`台詞が${parts.length}個に分かれました（${SLOTS.length}個のはず）`)
parts.at(-1)[1] = Math.min(parts.at(-1)[1], detect(-30).at(-1)[1] + 0.2)

mkdirSync('public/voice', { recursive: true })
const clean = 'public/voice/clean.wav'
// 1) エアコンなどの雑音を、声を聞き分ける方式（RNNoise）で消す。models/sh.rnnn は
//    github.com/GregorR/rnnoise-models の somnolent-hogwash
const DENOISE = 'highpass=f=90,aresample=48000,arnndn=m=models/sh.rnnn'
// 2) 音量は全体を同じだけ上げる（静かな所ほど持ち上げる方式だと、雑音まで大きくなる）。
//    -16 LUFS に足りない分を測って足し、飛び出た山だけを抑える
const probe = spawnSync('ffmpeg', ['-hide_banner', '-i', SOURCE, '-af', `${DENOISE},ebur128`, '-vn', '-f', 'null', '-']).stderr.toString()
const loudness = Number([...probe.matchAll(/^\s+I:\s+(-?[\d.]+) LUFS/gm)].at(-1)[1])
const gain = (-16 - loudness).toFixed(1)
execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', SOURCE, '-af',
  `${DENOISE},volume=${gain}dB,alimiter=limit=0.84:attack=5:release=80:level=false`, '-ar', '48000', clean])

const lines = parts.map(([a, b], i) => {
  const start = Math.max(0, a - 0.1)
  const len = b + 0.15 - start
  const file = `voice/${String(i).padStart(2, '0')}.wav`
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-ss', String(start), '-t', String(len), '-i', clean,
    '-af', `afade=t=in:d=0.05,afade=t=out:st=${(len - 0.12).toFixed(3)}:d=0.12`, `public/${file}`])
  const [slot, until] = SLOTS[i]
  const from = slot + (i > 0 ? EXTRA.title : 0)
  const limit = i > 0 && i < SLOTS.length - 1 ? until + EXTRA.title : i === 0 ? until : until + EXTRA.title
  const frames = Math.ceil(len * FPS)
  console.log(i + 1, `${len.toFixed(2)}s`, from + frames > limit ? `長すぎ +${from + frames - limit}f` : `余り ${limit - from - frames}f`)
  return { file, from, frames }
})
rmSync(clean)
writeFileSync('src/voice.json', JSON.stringify({ extra: EXTRA, lines }, null, 2))
