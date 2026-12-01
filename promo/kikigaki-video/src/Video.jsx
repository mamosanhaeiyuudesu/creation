// 縦型（1080x1920）のプロモーション動画。テロップの文言と各場面の秒数はこのファイルで直す。
// 画面の画像は capture.mjs が public/shots/ に作る。
import React from 'react'
import { AbsoluteFill, Audio, Img, Sequence, staticFile, useCurrentFrame, interpolate, spring, Easing } from 'remotion'
import { loadFont } from '@remotion/google-fonts/NotoSansJP'
import meta from '../public/shots/meta.json'
import voice from './voice.json'

const { fontFamily } = loadFont('normal', { weights: ['500', '700', '900'], ignoreTooManyRequestsWarning: true })

export const FPS = 30
const C = { bg: '#eef4fc', ink: '#17222f', sub: '#4a5a6d', blue: '#1d6fd8', orange: '#f08c1e', white: '#fff' }
// スマホ画面の置き場所。上はテロップ、下はインスタの操作欄に隠れやすいので空ける
const PHONE = { w: 600, h: 1200, x: 240, y: 520 }
const K = PHONE.w / 390
const shot = (n) => staticFile(`shots/${n}.png`)
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
const ease = { ...clamp, easing: Easing.inOut(Easing.cubic) }
const fade = (f, from, len = 8) => interpolate(f, [from, from + len], [0, 1], clamp)

const Rise = ({ delay = 0, children, style }) => {
  const f = useCurrentFrame()
  const s = spring({ frame: f - delay, fps: FPS, config: { damping: 200 } })
  return <div style={{ opacity: s, transform: `translateY(${(1 - s) * 40}px)`, ...style }}>{children}</div>
}

const Caption = ({ step, title, sub }) => (
  <div style={{ position: 'absolute', top: 150, left: 60, right: 60, textAlign: 'center' }}>
    {step && (
      <Rise>
        <span style={{ background: C.blue, color: C.white, fontSize: 34, fontWeight: 700, borderRadius: 99, padding: '6px 30px' }}>{step}</span>
      </Rise>
    )}
    <Rise delay={3} style={{ fontSize: 66, fontWeight: 900, color: C.ink, lineHeight: 1.35, marginTop: 20, whiteSpace: 'pre-line' }}>{title}</Rise>
    {sub && <Rise delay={8} style={{ fontSize: 36, fontWeight: 500, color: C.sub, marginTop: 10 }}>{sub}</Rise>}
  </div>
)

const Phone = ({ children }) => (
  <div style={{ position: 'absolute', left: PHONE.x - 16, top: PHONE.y - 16, padding: 16, borderRadius: 72, background: '#1b2430', boxShadow: '0 30px 70px rgba(20,50,90,.28)' }}>
    <div style={{ width: PHONE.w, height: PHONE.h, borderRadius: 56, overflow: 'hidden', position: 'relative', background: C.white }}>{children}</div>
  </div>
)

const Screen = ({ name, opacity = 1, style }) => (
  <Img src={shot(name)} style={{ position: 'absolute', left: 0, top: 0, width: PHONE.w, opacity, ...style }} />
)

/** 指で押した印。at のフレームで波紋が広がる */
const Tap = ({ shotName, target, at }) => {
  const f = useCurrentFrame()
  const r = meta[shotName].rects[target]
  if (f < at - 12 || f > at + 18) return null
  const x = (r.x + r.w / 2) * K
  const y = (r.y + r.h / 2) * K
  const ring = interpolate(f, [at, at + 16], [0.5, 2], clamp)
  const dot = (size, extra) => <div style={{ position: 'absolute', left: x - size / 2, top: y - size / 2, width: size, height: size, borderRadius: '50%', ...extra }} />
  return (
    <>
      {dot(90, { background: 'rgba(23,34,47,.35)', border: '5px solid #fff', opacity: fade(f, at - 12) * interpolate(f, [at + 8, at + 18], [1, 0], clamp), transform: `scale(${interpolate(f, [at - 2, at, at + 5], [1, 0.75, 1], clamp)})` })}
      {f >= at && dot(120, { border: `7px solid ${C.orange}`, transform: `scale(${ring})`, opacity: interpolate(f, [at, at + 16], [1, 0], clamp) })}
    </>
  )
}

const Title = () => (
  <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', textAlign: 'center', paddingBottom: 140 }}>
    <Rise><Logo size={170} /></Rise>
    <Rise delay={8} style={{ fontSize: 80, fontWeight: 900, color: C.ink, lineHeight: 1.45, marginTop: 70 }}>
      大切な会話を<br />記録して、読み返す。
    </Rise>
    <Rise delay={18} style={{ fontSize: 42, fontWeight: 700, color: C.sub, marginTop: 44 }}>会議の文章から、AIが議事録に</Rise>
  </AbsoluteFill>
)

const Logo = ({ size }) => (
  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
    <svg width={size} height={size} viewBox="0 0 24 24" style={{ background: C.blue, borderRadius: size * 0.24 }}>
      <path d="M7 5h8l3 3v11H7zM10 11.5h5M10 15h5M10 8.5h2.5" fill="none" stroke="#fff" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
    <div style={{ fontSize: size * 0.55, fontWeight: 900, color: C.blue, marginTop: 20 }}>キキガキ</div>
  </div>
)

const Home = () => (
  <>
    <Caption step="1" title={'まずは\n作るボタンを押す'} sub="スマホでもパソコンでも使えます" />
    <Phone>
      <Screen name="home" />
      <Tap shotName="home" target="create" at={65} />
    </Phone>
  </>
)

const Paste = () => {
  const f = useCurrentFrame()
  const t = meta['sheet-empty'].rects.text
  return (
    <>
      <Caption step="2" title={'会議の文章を\n入れるだけ'} sub="貼り付けでも、Word・PDFなどのファイルでも" />
      <Phone>
        <Screen name="sheet-empty" />
        <Screen name="sheet-filled" opacity={fade(f, 55, 6)} />
        <Screen name="sheet-run" opacity={fade(f, 125, 14)} />
        <Tap shotName="sheet-empty" target="text" at={50} />
        {f > 56 && f < 105 && (
          <div style={{ position: 'absolute', left: 0, right: 0, top: (t.y - 42) * K, textAlign: 'center' }}>
            <span style={{ background: C.ink, color: C.white, fontSize: 30, fontWeight: 700, borderRadius: 14, padding: '12px 30px' }}>貼り付け</span>
          </div>
        )}
        <Tap shotName="sheet-run" target="run" at={178} />
      </Phone>
    </>
  )
}

const Waiting = () => {
  const f = useCurrentFrame()
  return (
    <>
      <Caption step="3" title={'AIが\n議事録にまとめます'} sub="画面を閉じても、作成は続きます" />
      <Phone>
        <Screen name="sheet-waiting" />
        {/* 静止画のくるくるを回して見せる代わりの進み具合 */}
        <div style={{ position: 'absolute', left: 0, bottom: 0, height: 10, width: interpolate(f, [0, 100], [0, PHONE.w], clamp), background: C.blue }} />
      </Phone>
      <div style={{ position: 'absolute', top: PHONE.y + PHONE.h + 40, width: '100%', textAlign: 'center', fontSize: 28, color: C.sub, fontWeight: 500 }}>
        ※映像では待ち時間を短くしています
      </div>
    </>
  )
}

const SCROLL = { total: 360, decisions: 80, tasks: 165, topics: 255 }
const Result = () => {
  const f = useCurrentFrame()
  const r = meta['record-full'].rects
  const max = meta['record-full'].page.h - 780
  const to = (k) => Math.min(r[k].y - 40, max)
  const y = interpolate(
    f,
    [0, 55, SCROLL.decisions, SCROLL.tasks - 25, SCROLL.tasks, SCROLL.topics - 25, SCROLL.topics],
    [0, 0, to('decisions'), to('decisions'), to('tasks'), to('tasks'), to('topics')],
    ease,
  )
  const captions = [
    [0, SCROLL.decisions, 'できあがり！', '会議の名前・日付・参加者・概要まで'],
    [SCROLL.decisions, SCROLL.tasks, '決まったことが\nひと目でわかる', null],
    [SCROLL.tasks, SCROLL.topics, '「やること」は\n担当と期限つき', null],
    [SCROLL.topics, SCROLL.total, '話し合った内容も\n話題ごとに整理', null],
  ]
  return (
    <>
      {captions.map(([a, b, title, sub]) => (
        <Sequence key={title} from={a} durationInFrames={b - a}>
          <Caption title={title} sub={sub} />
        </Sequence>
      ))}
      <Phone>
        <Screen name="record-full" style={{ transform: `translateY(${-y * K}px)` }} />
        {/* 画面の下に固定される操作の列 */}
        <Screen name="record-top" style={{ clipPath: `inset(${(716 / 780) * 100}% 0 0 0)` }} />
      </Phone>
    </>
  )
}

const Revise = () => {
  const f = useCurrentFrame()
  const r = meta['revise-typed'].rects.input
  const typed = interpolate(f, [30, 90], [0, 1], clamp)
  const done = fade(f, 135, 10)
  const top = r.y * K
  const left = r.x * K
  return (
    <>
      <Sequence durationInFrames={135}>
        <Caption title={'直したいところは\n言葉で伝えるだけ'} sub="画面で直接書き直すこともできます" />
      </Sequence>
      <Sequence from={135}>
        <Caption title={'AIがまとめて\n直してくれる'} sub="「直す前に戻す」で元にも戻せます" />
      </Sequence>
      <Phone>
        <Screen name="record-top" />
        {f > 30 && (
          // 入力例の文字を白で隠してから、打った文字を左から見せる
          <div style={{ position: 'absolute', left: left + 6, top: top + 6, width: r.w * K - 12, height: r.h * K - 12, background: C.white }} />
        )}
        {f > 30 && (
          <Screen name="revise-typed" style={{ clipPath: `inset(${top}px ${PHONE.w - left - r.w * K * typed}px ${PHONE.h - top - 34 * K}px ${left}px)` }} />
        )}
        <Screen name="revise-typed" opacity={fade(f, 92, 4)} />
        <Tap shotName="revise-typed" target="run" at={112} />
        <Screen name="revise-done" opacity={done} />
      </Phone>
    </>
  )
}

const Pdf = () => {
  const f = useCurrentFrame()
  const s = spring({ frame: f - 42, fps: FPS, config: { damping: 200 } })
  const W = 1000
  return (
    <>
      <Caption title={'PDFにして\nそのまま配れる'} sub="話し合いは、A4横1枚にまとまります" />
      <Phone>
        <Screen name="record-top" />
        <Tap shotName="record-top" target="pdf" at={30} />
        <AbsoluteFill style={{ background: 'rgba(20,34,50,.55)', opacity: s }} />
      </Phone>
      <Img
        src={shot('pdf')}
        style={{ position: 'absolute', width: W, left: (1080 - W) / 2, top: 730, opacity: s, borderRadius: 10, boxShadow: '0 30px 80px rgba(0,0,0,.4)', transform: `translateY(${(1 - s) * 500}px) scale(${interpolate(f, [60, 170], [1, 1.04], clamp)})` }}
      />
    </>
  )
}

const List = () => (
  <>
    <Caption title={'過去の記録を\nいつでも読み返せる'} sub="タグで整理。Googleドライブにも保存できます" />
    <Phone>
      <Screen name="home" />
    </Phone>
  </>
)

const End = () => (
  <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', textAlign: 'center', paddingBottom: 140 }}>
    <Rise><Logo size={170} /></Rise>
    <Rise delay={8} style={{ fontSize: 62, fontWeight: 900, color: C.ink, lineHeight: 1.5, marginTop: 60 }}>
      会議のあとの<br />まとめ作業を、もっとラクに。
    </Rise>
    <Rise delay={18} style={{ marginTop: 70, background: C.orange, color: C.white, borderRadius: 99, padding: '26px 56px', fontSize: 46, fontWeight: 900 }}>
      kikigaki.insightlens.jp
    </Rise>
    <Rise delay={26} style={{ fontSize: 38, fontWeight: 700, color: C.sub, marginTop: 34 }}>「キキガキ」を使ってみる</Rise>
  </AbsoluteFill>
)

// [場面, 長さ（フレーム。30で1秒）]
const SCENES = [
  [Title, 105],
  [Home, 90],
  [Paste, 210],
  [Waiting, 100],
  [Result, SCROLL.total],
  [Revise, 225],
  [Pdf, 165],
  [List, 120],
  [End, 150],
]
export const DURATION = SCENES.reduce((n, [, d]) => n + d, 0)
// ナレーション版は、台詞に合わせて冒頭と締めを伸ばす（秒数は narration.mjs の EXTRA）
export const NARRATION_DURATION = DURATION + voice.extra.title + voice.extra.end
const withExtra = (Scene, d) => d + (Scene === Title ? voice.extra.title : Scene === End ? voice.extra.end : 0)

const Fade = ({ length, last, children }) => {
  const f = useCurrentFrame()
  const out = last ? 1 : interpolate(f, [length - 7, length], [1, 0], clamp)
  return <AbsoluteFill style={{ opacity: fade(f, 0, 7) * out }}>{children}</AbsoluteFill>
}

// 曲は最初と最後だけ少しずつ上げ下げする（大きさは bgm.mjs でそろえてある）
const Bgm = ({ length }) => (
  <Audio src={staticFile('bgm.wav')} volume={(f) => interpolate(f, [0, 20, length - 75, length - 3], [0, 1, 1, 0], clamp)} />
)

export const Video = ({ narration = false, bgm = false }) => {
  let from = 0
  return (
    <AbsoluteFill style={{ background: `linear-gradient(180deg, #ffffff 0%, ${C.bg} 45%, #dce9f9 100%)`, fontFamily }}>
      {bgm && <Bgm length={narration ? NARRATION_DURATION : DURATION} />}
      {narration && voice.lines.map((v) => (
        <Sequence key={v.file} from={v.from} durationInFrames={v.frames}>
          <Audio src={staticFile(v.file)} />
        </Sequence>
      ))}
      {SCENES.map(([Scene, base], i) => {
        const length = narration ? withExtra(Scene, base) : base
        const start = from
        from += length
        return (
          <Sequence key={i} from={start} durationInFrames={length}>
            <Fade length={length} last={i === SCENES.length - 1}><Scene /></Fade>
          </Sequence>
        )
      })}
    </AbsoluteFill>
  )
}
