// BGMを用意する。bgm/ に音楽ファイルがあればそれを、無ければここで作る曲（外部の素材は使わない）を使う。
// どちらも声より小さい音量にそろえて public/bgm.wav に書き出す。
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, writeFileSync, readdirSync, rmSync } from 'node:fs'

const SECONDS = 36
const RATE = 44100
const BEAT = 60 / 78
const hz = (note) => 440 * 2 ** ((note - 69) / 12) // MIDIの音番号
// C → G → Am → F を1小節（4拍）ずつ
const CHORDS = [
  { bass: 36, notes: [64, 67, 71, 76] },
  { bass: 33, notes: [64, 69, 72, 76] },
  { bass: 41, notes: [65, 69, 72, 77] },
  { bass: 43, notes: [62, 67, 71, 74] },
]
const ARP = [0, 2, 3, 2, 1, 2, 3, 1] // 8分音符の分散和音

function compose() {
  const n = SECONDS * RATE
  const L = new Float64Array(n)
  const R = new Float64Array(n)
  const add = (start, len, pan, fn) => {
    const from = Math.floor(start * RATE)
    for (let i = 0; i < len * RATE && from + i < n; i++) {
      const v = fn(i / RATE)
      L[from + i] += v * (1 - pan)
      R[from + i] += v * pan
    }
  }
  const sine = (f, t) => Math.sin(2 * Math.PI * f * t)
  const bar = BEAT * 4
  for (let b = 0; b * bar < SECONDS; b++) {
    const c = CHORDS[b % CHORDS.length]
    const at = b * bar
    // 後ろでのびる和音
    for (const note of c.notes.slice(0, 3)) {
      add(at, bar + 0.6, 0.5, (t) => Math.min(1, t / 0.7) * Math.min(1, (bar + 0.6 - t) / 0.6) * 0.05 * (sine(hz(note), t) + sine(hz(note) * 1.003, t)))
    }
    // 低音（1拍目と3拍目）
    for (const beat of [0, 2]) {
      add(at + beat * BEAT, BEAT * 1.8, 0.5, (t) => Math.min(1, t / 0.02) * Math.exp(-t * 2.2) * 0.2 * sine(hz(c.bass), t))
    }
    // 木琴のような音。最初の1小節は入れず、少しずつ始める
    if (b === 0) continue
    ARP.forEach((idx, i) => {
      const f = hz(c.notes[idx] + 12)
      add(at + i * BEAT * 0.5, 1.6, i % 2 ? 0.65 : 0.35, (t) => Math.min(1, t / 0.005) * (i % 4 === 0 ? 0.13 : 0.09) * (Math.exp(-t * 3.2) * sine(f, t) + 0.3 * Math.exp(-t * 9) * sine(f * 2.01, t) + 0.12 * Math.exp(-t * 22) * sine(f * 5.4, t)))
    })
  }
  const pcm = Buffer.alloc(44 + n * 4)
  pcm.write('RIFF', 0); pcm.writeUInt32LE(36 + n * 4, 4); pcm.write('WAVEfmt ', 8)
  pcm.writeUInt32LE(16, 16); pcm.writeUInt16LE(1, 20); pcm.writeUInt16LE(2, 22)
  pcm.writeUInt32LE(RATE, 24); pcm.writeUInt32LE(RATE * 4, 28); pcm.writeUInt16LE(4, 32); pcm.writeUInt16LE(16, 34)
  pcm.write('data', 36); pcm.writeUInt32LE(n * 4, 40)
  for (let i = 0; i < n; i++) {
    pcm.writeInt16LE(Math.round(Math.max(-1, Math.min(1, L[i])) * 32767), 44 + i * 4)
    pcm.writeInt16LE(Math.round(Math.max(-1, Math.min(1, R[i])) * 32767), 46 + i * 4)
  }
  return pcm
}

mkdirSync('public', { recursive: true })
const own = existsSync('bgm') ? readdirSync('bgm').find((f) => /\.(mp3|m4a|wav)$/i.test(f)) : null
const source = own ? `bgm/${own}` : 'public/bgm.raw.wav'
if (!own) writeFileSync(source, compose())
// 声（-16 LUFS）より 14 小さくする。大きさを変えるときは I= を直す
execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-stream_loop', '-1', '-i', source, '-t', String(SECONDS),
  '-af', 'loudnorm=I=-30:TP=-6:LRA=7', '-ar', '48000', 'public/bgm.wav'])
if (!own) rmSync(source)
console.log('BGM:', own ? source : '自作の曲')
