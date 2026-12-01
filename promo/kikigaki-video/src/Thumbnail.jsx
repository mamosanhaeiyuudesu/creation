// サムネイル（インスタの表紙・YouTube用。1080x1920）。
// 一覧では上下が切れるので、大事なものは y=270〜1650 に収める。
import React from 'react'
import { AbsoluteFill, Img, staticFile } from 'remotion'
import { loadFont } from '@remotion/google-fonts/NotoSansJP'
import meta from '../public/shots/meta.json'

const { fontFamily } = loadFont('normal', { weights: ['700', '900'], ignoreTooManyRequestsWarning: true })

const W = 640
const K = W / 390

const Badge = ({ children, style }) => (
  <div style={{ position: 'absolute', background: '#fff', color: '#134c9c', fontSize: 52, fontWeight: 900, borderRadius: 99, padding: '16px 40px', boxShadow: '0 16px 40px rgba(6,30,70,.35)', display: 'flex', alignItems: 'center', gap: 16, ...style }}>
    <span style={{ background: '#f08c1e', color: '#fff', borderRadius: '50%', width: 56, height: 56, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 38 }}>✓</span>
    {children}
  </div>
)

export const Thumbnail = () => (
  <AbsoluteFill style={{ background: 'linear-gradient(165deg, #2a86ee 0%, #1560c0 55%, #0e4690 100%)', fontFamily, overflow: 'hidden' }}>
    {/* 下に傾けて置くスマホ画面（「決まったこと」が見える位置） */}
    <div style={{ position: 'absolute', left: (1080 - W - 36) / 2, top: 950, padding: 18, borderRadius: 80, background: '#101a28', transform: 'rotate(-4deg)', boxShadow: '0 40px 90px rgba(4,22,55,.55)' }}>
      <div style={{ width: W, height: 1150, borderRadius: 62, overflow: 'hidden', position: 'relative', background: '#fff' }}>
        <Img src={staticFile('shots/record-full.png')} style={{ position: 'absolute', width: W, top: -(meta['record-full'].rects.decisions.y - 30) * K }} />
      </div>
    </div>

    <div style={{ position: 'absolute', top: 300, width: '100%', textAlign: 'center', lineHeight: 1.22, fontWeight: 900, color: '#fff', textShadow: '0 8px 24px rgba(4,30,75,.35)' }}>
      <div style={{ fontSize: 132 }}>貼るだけで</div>
      <div style={{ fontSize: 236, color: '#ffd84d', letterSpacing: '0.02em' }}>議事録</div>
    </div>
    <div style={{ position: 'absolute', top: 825, width: '100%', display: 'flex', justifyContent: 'center' }}>
      <div style={{ background: '#f08c1e', color: '#fff', fontSize: 58, fontWeight: 900, borderRadius: 18, padding: '12px 44px' }}>AIがまとめる「キキガキ」</div>
    </div>

    <Badge style={{ left: 50, top: 1220, transform: 'rotate(-5deg)' }}>決まったこと</Badge>
    <Badge style={{ right: 50, top: 1430, transform: 'rotate(4deg)' }}>やること</Badge>
  </AbsoluteFill>
)
