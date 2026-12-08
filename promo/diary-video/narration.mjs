// ナレーションを作る。recordings/ の録音（7文を、間を2秒ほど空けて1回で読んだもの）を
// 無音の位置で切り分け、雑音を消して音量をそろえ、台本の秒数（Video.jsx の SUBS）の位置に置く。声は早回ししない。
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdirSync, writeFileSync, readdirSync, rmSync } from 'node:fs'

const FPS = 30
const SOURCE = `recordings/${readdirSync('recordings').find((f) => /\.(m4a|wav|mp3)$/i.test(f))}`
// [開始秒, 次の字幕が始まる秒]。声がこの枠をはみ出すと「長すぎ」と出る
const SLOTS = [[0.3, 3], [3, 9.2], [9.2, 11], [11, 20.2], [20.2, 22], [22, 28.5], [28.5, 36]]

const detect = (db) => {
  const log = spawnSync('ffmpeg', ['-hide_banner', '-i', SOURCE, '-af', `silencedetect=noise=${db}dB:d=1.0`, '-vn', '-f', 'null', '-']).stderr.toString()
  const total = log.match(/Duration: (\d+):(\d+):([\d.]+)/).slice(1).reduce((n, v) => n * 60 + Number(v), 0)
  const starts = [...log.matchAll(/silence_start: ([\d.-]+)/g)].map((m) => Number(m[1]))
  const ends = [...log.matchAll(/silence_end: ([\d.-]+)/g)].map((m) => Number(m[1]))
  // 声の区間 = 無音と無音の間（録音の先頭が無音なら、その終わりから）
  const begins = starts[0] > 0.3 ? [0, ...ends] : ends
  return begins.map((e, i) => [e, starts[i + (starts[0] > 0.3 ? 0 : 1)] ?? total]).filter(([a, b]) => b - a > 0.3)
}
const parts = detect(-35)
if (parts.length !== SLOTS.length) {
  console.log(parts.map(([a, b]) => `${a.toFixed(1)}-${b.toFixed(1)}s`).join(' '))
  throw new Error(`台詞が${parts.length}個に分かれました（${SLOTS.length}個のはず）。文と文の間をもう少し空けて録り直すか、detect の dB を調整`)
}

mkdirSync('public/voice', { recursive: true })
const clean = 'public/voice/clean.wav'
const DENOISE = 'highpass=f=90,aresample=48000,arnndn=m=models/sh.rnnn'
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
  const from = Math.round(SLOTS[i][0] * FPS)
  const frames = Math.ceil(len * FPS)
  const room = Math.round(SLOTS[i][1] * FPS) - from - frames
  console.log(i + 1, `${len.toFixed(2)}s`, room < 0 ? `長すぎ ${(-room / FPS).toFixed(2)}秒はみ出し` : `余り ${(room / FPS).toFixed(2)}秒`)
  return { file, from, frames }
})
rmSync(clean)
writeFileSync('src/voice.json', JSON.stringify({ lines }, null, 2))
