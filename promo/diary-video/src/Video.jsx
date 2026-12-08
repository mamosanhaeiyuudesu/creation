// 縦型（1080x1920）の YouTube ショート。日記（書くこと）のメリット2つ。約36秒。
// 絵はすべて SVG（素材ファイルなし）。字幕の文言と秒数は SUBS / TITLES、動きは下の kf(...) で直す。
// ナレーションは narration.mjs が recordings/ の録音を切って public/voice/ と src/voice.json を作る。
import React from 'react'
import { AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame, interpolate, interpolateColors, spring, Easing } from 'remotion'
import { loadFont } from '@remotion/google-fonts/MPLUSRounded1c'
import { loadFont as loadHand } from '@remotion/google-fonts/Yomogi'
import voice from './voice.json'

const { fontFamily } = loadFont('normal', { weights: ['700', '800', '900'], ignoreTooManyRequestsWarning: true })

const handFont = loadHand('normal', { ignoreTooManyRequestsWarning: true }).fontFamily

export const FPS = 30
export const DURATION = 36 * FPS
const s = (sec) => Math.round(sec * FPS)

const C = {
  bg: 'rgb(255,245,230)', ink: 'rgb(59,69,101)', coral: 'rgb(255,138,122)',
  blue: 'rgb(142,201,240)', blueD: 'rgb(104,170,222)', pink: 'rgb(255,170,186)',
  purple: 'rgb(155,140,255)', yellow: 'rgb(255,214,90)',
}
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
/** 区間ごとに値を変える。pts = [[フレーム, 値], ...] */
const kf = (f, pts, easing = Easing.inOut(Easing.cubic)) =>
  interpolate(f, pts.map((p) => p[0]), pts.map((p) => p[1]), { ...clamp, easing })
const rnd = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x) }

// ───────── 台本 ─────────
// [表示開始, 表示終了（秒）, 字幕]。ナレーションの位置も開始秒に合わせる（narration.mjs の SLOTS）
export const SUBS = [
  [0.3, 3, '頭の中でぐるぐる回っていた\n考えが、'],
  [3, 9, '書いて外に出ると、\n文章になります。'],
  [9.2, 11, 'メリットその1。'],
  [11, 20, '形が与えられて、\nぐるぐるが止まります。'],
  [20.2, 22, 'メリットその2。'],
  [22, 28.5, '文字という形で外に出した考えを、\n外から客観的に見ることで、'],
  [28.5, 36, '自分を他人のように\n冷静に眺められます。'],
]
// [表示開始, 表示終了（秒）, ラベル, タイトル]。前のが消えてから次を出す
const TITLES = [
  [0, 8.8, null, '頭のぐるぐるを外に出す'],
  [9.2, 20, 'メリット1', 'ぐるぐるが止まる'],
  [20.2, 36, 'メリット2', '冷静に眺められる'],
]

// ───────── 背景・字幕・タイトル ─────────
const BUBBLES = [[150, 330, 170], [950, 520, 120], [80, 1000, 110], [990, 1190, 190], [260, 1640, 130], [820, 1760, 110], [560, 130, 90]]
const Background = () => {
  const f = useCurrentFrame()
  return (
    <AbsoluteFill style={{ background: C.bg }}>
      {BUBBLES.map(([x, y, r], i) => (
        <div key={i} style={{ position: 'absolute', left: x - r, top: y - r + Math.sin(f / 60 + i * 2) * 14, width: r * 2, height: r * 2, borderRadius: '50%', background: 'rgba(255,190,130,.26)' }} />
      ))}
    </AbsoluteFill>
  )
}

const Subtitles = () => {
  const f = useCurrentFrame()
  const cur = SUBS.find(([a, b]) => f >= s(a) && f < s(b))
  if (!cur) return null
  const [a, b, text] = cur
  const o = kf(f, [[s(a), 0], [s(a) + 5, 1]], Easing.linear) * (b >= 36 ? 1 : kf(f, [[s(b) - 4, 1], [s(b), 0]], Easing.linear))
  return (
    <div style={{ position: 'absolute', left: 40, right: 40, top: 1255, height: 260, background: '#fff', borderRadius: 56, boxShadow: '0 10px 30px rgba(120,80,40,.14)', display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center', opacity: o, transform: `translateY(${(1 - o) * 14}px)` }}>
      <div style={{ fontSize: 56, fontWeight: 900, color: C.ink, lineHeight: 1.45, whiteSpace: 'pre-line' }}>{text}</div>
    </div>
  )
}

const Titles = () => {
  const f = useCurrentFrame()
  return TITLES.map(([a, b, label, text], i) => {
    if (f < s(a) || (i < TITLES.length - 1 && f >= s(b))) return null
    const pop = spring({ frame: f - s(a), fps: FPS, config: { damping: 14, stiffness: 140 } })
    const o = Math.min(1, (f - s(a)) / 6) * (i < TITLES.length - 1 ? kf(f, [[s(b) - 10, 1], [s(b), 0]], Easing.linear) : 1)
    return (
      <div key={i} style={{ position: 'absolute', top: 150, left: 40, right: 40, height: 190, textAlign: 'center', opacity: o, transform: `translateY(${(1 - pop) * 40}px) scale(${0.9 + pop * 0.1})` }}>
        {label && <span style={{ display: 'inline-block', background: C.coral, color: '#fff', fontSize: 40, fontWeight: 800, borderRadius: 99, padding: '4px 36px' }}>{label}</span>}
        <div style={{ fontSize: label ? 92 : 82, fontWeight: 900, color: C.ink, lineHeight: 1.2, marginTop: label ? 12 : 62 }}>{text}</div>
      </div>
    )
  })
}

// ───────── 部品 ─────────
const Spark = ({ x, y, size, color, from, to, phase = 0 }) => {
  const f = useCurrentFrame()
  if (f < from || f > to) return null
  const life = kf(f, [[from, 0], [from + 10, 1], [to - 10, 1], [to, 0]], Easing.linear)
  const k = life * (0.65 + 0.35 * Math.sin(f / 5 + phase))
  return (
    <g transform={`translate(${x} ${y}) rotate(${Math.sin(f / 20 + phase) * 12}) scale(${size * k})`} fill={color}>
      <path d="M0 -1 Q0.14 -0.14 1 0 Q0.14 0.14 0 1 Q-0.14 0.14 -1 0 Q-0.14 -0.14 0 -1Z" />
    </g>
  )
}

const spiral = (() => {
  let d = ''
  for (let t = 0; t < 14.2; t += 0.2) d += `${t === 0 ? 'M' : 'L'}${(8 + 6.4 * t) * Math.cos(t)} ${(8 + 6.4 * t) * Math.sin(t)} `
  return d
})()
const Vortex = ({ x, y, scale, rot, opacity }) => (
  <g transform={`translate(${x} ${y}) scale(${scale}) rotate(${rot})`} opacity={opacity} fill="none" strokeLinecap="round" strokeLinejoin="round">
    <path d={spiral} stroke={C.purple} strokeWidth="16" />
    <path d={spiral} stroke="rgb(200,190,255)" strokeWidth="6" transform="rotate(180) scale(0.8)" />
  </g>
)

// ノートに書かれる文（手書き風フォント。1行9文字まで）
const TEXT = ['Aさんに', '「この資料、', 'ちょっと雑だね」', 'と言われた。', 'なんであんなこと', '言うんだろう…', '明日も会うのに…']
const lineY = (i) => -150 + i * 52
const WRITE_FROM = s(4.7)
const PER_LINE = 15

const Notebook = ({ f }) => {
  const done = kf(f, [[s(8.2), 0], [s(9.2), 1]], Easing.linear)
  const ink = interpolateColors(done, [0, 1], [C.purple, 'rgb(84,94,128)'])
  return (
    <g>
      <rect x="-180" y="-218" width="360" height="460" rx="30" fill="rgba(59,69,101,.13)" />
      <rect x="-180" y="-230" width="360" height="460" rx="30" fill="#fff" />
      <path d="M-150 -230 H-140 V230 H-150 A30 30 0 0 1 -180 200 V-200 A30 30 0 0 1 -150 -230Z" fill={C.coral} />
      {[-150, -50, 50, 150].map((y) => <circle key={y} cx="-160" cy={y} r="11" fill="#fff" />)}
      {TEXT.map((line, i) => {
        const p = kf(f, [[WRITE_FROM + i * PER_LINE, 0], [WRITE_FROM + i * PER_LINE + PER_LINE - 1, 1]], Easing.linear)
        return p > 0 && (
          <g key={i}>
            <clipPath id={`ln${i}`}><rect x="-120" y={lineY(i) - 34} width={p * 310} height="50" /></clipPath>
            <text x="-114" y={lineY(i) + 8} clipPath={`url(#ln${i})`} fill={ink} fontFamily={handFont} fontSize="34" stroke={ink} strokeWidth="0.9" strokeLinejoin="round">{line}</text>
          </g>
        )
      })}
    </g>
  )
}

// ───────── キャラクター ─────────
const Arm = ({ side, to }) => {
  const from = [side * 124, 24]
  const d = `M${from[0]} ${from[1]} Q${(from[0] + to[0]) / 2 + side * 22} ${(from[1] + to[1]) / 2 + 22} ${to[0]} ${to[1]}`
  return (
    <g fill="none" strokeLinecap="round">
      <path d={d} stroke={C.blueD} strokeWidth="46" />
      <path d={d} stroke={C.blue} strokeWidth="36" />
    </g>
  )
}

const Face = ({ expr, f }) => {
  const blink = f % 110 < 4 ? 0.15 : 1
  const dot = (x, y, dy = 0) => <ellipse cx={x} cy={y + dy} rx="10" ry={10 * blink} fill="#1f2433" />
  const arc = (x) => <path d={`M${x - 17} -4 Q${x} -26 ${x + 17} -4`} fill="none" stroke="#1f2433" strokeWidth="7" strokeLinecap="round" />
  const brow = (sg) => <path d={`M${sg * 76} -36 L${sg * 36} -54`} stroke="#1f2433" strokeWidth="6" strokeLinecap="round" />
  const cheeks = expr === 'happy' ? 1.15 : 1
  return (
    <g>
      <ellipse cx="-88" cy="26" rx={24 * cheeks} ry={15 * cheeks} fill={C.pink} />
      <ellipse cx="88" cy="26" rx={24 * cheeks} ry={15 * cheeks} fill={C.pink} />
      {expr === 'worry' && <>{dot(-50, -8)}{dot(50, -8)}{brow(-1)}{brow(1)}<path d="M-20 54 Q0 36 20 54" fill="none" stroke="#1f2433" strokeWidth="6" strokeLinecap="round" /></>}
      {expr === 'focus' && <>{dot(-50, -8, 7)}{dot(50, -8, 7)}<path d="M-13 40 Q0 52 13 40" fill="none" stroke="#1f2433" strokeWidth="6" strokeLinecap="round" /></>}
      {expr === 'relief' && <>{arc(-50)}{arc(50)}<path d="M-24 32 Q0 70 24 32Z" fill="rgb(214,92,110)" stroke="#1f2433" strokeWidth="5" strokeLinejoin="round" /></>}
      {expr === 'calm' && <>{dot(-50, -10, -6)}{dot(50, -10, -6)}<path d="M-17 40 Q0 52 17 40" fill="none" stroke="#1f2433" strokeWidth="6" strokeLinecap="round" /></>}
      {expr === 'happy' && <>{arc(-50)}{arc(50)}<path d="M-30 30 Q0 82 30 30Z" fill="rgb(214,92,110)" stroke="#1f2433" strokeWidth="5" strokeLinejoin="round" /></>}
    </g>
  )
}

const Pen = ({ x, y }) => (
  <g transform={`translate(${x} ${y}) rotate(35)`}>
    <rect x="-7" y="-96" width="14" height="78" rx="4" fill={C.coral} />
    <rect x="-7" y="-96" width="14" height="16" rx="4" fill="rgb(255,214,90)" />
    <path d="M-7 -18 L0 2 L7 -18Z" fill="rgb(255,230,190)" stroke={C.ink} strokeWidth="2" strokeLinejoin="round" />
    <path d="M-2.4 -7 L0 2 L2.4 -7Z" fill={C.ink} />
  </g>
)

const Character = ({ f, expr, R, L, pen }) => {
  const sway = f < s(3) ? Math.sin(f * 1.4) * 4 : 0
  return (
    <g transform={`translate(${sway} ${Math.sin(f / 14) * 5})`}>
      <ellipse cx="-56" cy="128" rx="40" ry="22" fill={C.blueD} />
      <ellipse cx="56" cy="128" rx="40" ry="22" fill={C.blueD} />
      <path d="M-24 -128 Q-18 -182 12 -170 Q22 -160 8 -146 Q2 -140 10 -128Z" fill={C.blue} stroke={C.blueD} strokeWidth="5" strokeLinejoin="round" />
      <ellipse cx="0" cy="0" rx="150" ry="136" fill={C.blue} stroke={C.blueD} strokeWidth="6" />
      <ellipse cx="0" cy="52" rx="92" ry="58" fill="rgba(255,255,255,.28)" />
      <Face expr={expr} f={f} />
      <Arm side={-1} to={L} />
      <Arm side={1} to={R} />
      {pen && <Pen x={R[0] + 8} y={R[1] + 6} />}
    </g>
  )
}

// ───────── 動き ─────────
const mix = (a, b, w) => [a[0] * (1 - w) + b[0] * w, a[1] * (1 - w) + b[1] * w]
const hand = (f, keys) => [kf(f, keys.map(([t, x]) => [t, x])), kf(f, keys.map(([t, , y]) => [t, y]))]
const R_KEYS = [[0, 118, -85], [84, 118, -85], [108, 255, 35], [246, 255, 35], [s(9.2), 150, 100], [s(11), 168, -30], [s(20), 168, -30], [s(20.2), 150, 100], [s(22.5), 100, 38], [s(28.2), 100, 38], [s(28.9), 170, -35], [DURATION, 170, -35]]
const L_KEYS = [[0, -118, -85], [84, -118, -85], [108, -150, 100], [s(11), -168, -30], [s(20), -168, -30], [s(20.2), -150, 100], [s(28.2), -150, 100], [s(28.9), -170, -35], [DURATION, -170, -35]]

const expression = (f) => (f < s(3) ? 'worry' : f < s(9.2) ? 'focus' : f < s(20.2) ? 'relief' : f < s(28.5) ? 'calm' : 'happy')

const Scene = () => {
  const f = useCurrentFrame()
  // ノートとキャラの置き場所（メリット2で、ノートが上へ大きく／キャラが下へ小さく）
  const nb = { x: kf(f, [[s(20.2), 710], [s(22), 540]]), y: kf(f, [[s(20.2), 880], [s(22), 722]]), k: kf(f, [[s(20.2), 1], [s(22), 1.2]]) }
  const ch = { x: kf(f, [[s(20.2), 330], [s(22), 540]]), y: kf(f, [[s(20.2), 900], [s(22), 1142]]), k: kf(f, [[s(20.2), 1], [s(22), 0.65]]) }
  const enter = spring({ frame: f - 66, fps: FPS, config: { damping: 13, stiffness: 120 } })
  const t = f - s(9.2)
  const bounce = t >= 0 ? 1 + Math.exp(-t / 5) * Math.sin(t * 0.95) * 0.08 : 1

  // 書いている間は、ペン先が今書いている行を追う
  const fl = Math.min(6.99, Math.max(0, (f - WRITE_FROM) / PER_LINE))
  const idx = Math.floor(fl)
  const tip = [600 + (fl - idx) * 60 + Math.sin(f * 1.1) * 6 - ch.x, 880 + lineY(idx) + Math.sin(f * 1.7) * 5 - ch.y]
  const w = kf(f, [[WRITE_FROM, 0], [WRITE_FROM + 9, 1], [s(8.1), 1], [s(8.5), 0]], Easing.linear)
  const R = mix(hand(f, R_KEYS), tip, w)
  const L = hand(f, L_KEYS)
  const pen = f >= 100 && f < s(8.6)

  // 渦: 頭の上でぐるぐる → ノートへ飛び込む
  const tt = kf(f, [[90, 0], [138, 1]])
  const vortex = f < 90
    ? { x: 330, y: 640 + Math.sin(f / 9) * 8, k: 1.1 + 0.15 * spring({ frame: f, fps: FPS, config: { damping: 12 } }), o: 1 }
    : { x: 330 + 380 * tt, y: 640 + 190 * tt - 130 * Math.sin(Math.PI * tt), k: 1.25 - 0.95 * tt, o: kf(f, [[130, 1], [142, 0]], Easing.linear) }
  const rot = f * 11 + (f > 90 ? (f - 90) * 12 : 0)

  const yel = C.yellow
  return (
    <svg width="1080" height="1920" viewBox="0 0 1080 1920" style={{ position: 'absolute', left: 0, top: 0 }}>
      <g transform={`translate(${ch.x} ${ch.y}) scale(${ch.k})`}>
        <Character f={f} expr={expression(f)} R={R} L={L} pen={pen} />
      </g>
      {f >= 66 && (
        <g transform={`translate(${nb.x + (1 - enter) * 120} ${nb.y}) scale(${nb.k * bounce * (0.7 + 0.3 * enter)})`} opacity={Math.min(1, enter * 1.5)}>
          <Notebook f={f} />
        </g>
      )}
      {f < 145 && vortex.o > 0 && <Vortex x={vortex.x} y={vortex.y} scale={vortex.k} rot={rot} opacity={vortex.o} />}
      {/* 11〜20秒: 動かなくなった文章のまわり */}
      {[[500, 690, 46, yel], [940, 710, 38, C.pink], [975, 980, 50, yel], [510, 1120, 40, C.pink], [720, 620, 34, yel], [860, 1130, 44, C.pink], [190, 760, 40, yel], [470, 770, 34, C.pink]].map(([x, y, z, c], i) => (
        <Spark key={`a${i}`} x={x} y={y} size={z} color={c} from={s(11) + i * 5} to={s(20)} phase={i * 1.7} />
      ))}
      {/* 28.5〜36秒: ノートの周り */}
      {[[250, 700, 52, yel], [840, 640, 44, C.pink], [815, 960, 54, yel], [290, 990, 42, C.pink], [560, 400, 40, yel], [720, 420, 36, C.pink], [300, 480, 36, C.pink], [800, 800, 34, yel]].map(([x, y, z, c], i) => (
        <Spark key={`b${i}`} x={x} y={y} size={z} color={c} from={s(28.5) + i * 6} to={DURATION} phase={i * 1.3} />
      ))}
    </svg>
  )
}

export const Video = ({ narration = false, bgm = false }) => (
  <AbsoluteFill style={{ fontFamily }}>
    <Background />
    <Scene />
    <Titles />
    <Subtitles />
    {bgm && <Audio src={staticFile('bgm.wav')} volume={(f) => interpolate(f, [0, 20, DURATION - 45, DURATION - 3], [0, 1, 1, 0], clamp)} />}
    {narration && voice.lines.map((v) => (
      <Sequence key={v.file} from={v.from} durationInFrames={v.frames}>
        <Audio src={staticFile(v.file)} />
      </Sequence>
    ))}
  </AbsoluteFill>
)
