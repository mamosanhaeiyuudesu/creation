// ナレーションの音声を作る（試聴用）。macOS の標準音声は公開する動画には使わないこと。
// 公開用の声に差し替えるときは、synth() だけを直す。
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync, rmSync } from 'node:fs'

const FPS = 30
const synth = (text, file) => {
  const raw = file.replace(/\.wav$/, '.raw.wav')
  execFileSync('say', ['-v', 'Kyoko', '-r', '200', '-o', raw, '--data-format=LEI16@44100', text])
  // 音量をSNS向けの大きさにそろえる
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', raw, '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11', '-ar', '44100', file])
  rmSync(raw)
}

// [始まりのフレーム, 次の台詞が始まるまでのフレーム, 読む文]
const LINES = [
  [8, 105, '大切な会話を記録して、読み返す。'],
  [110, 195, 'まず、作るボタンを押します。'],
  [200, 405, '会議の文章を、貼り付けるだけ。ワードやPDFのファイルも使えます。'],
  [410, 505, 'AIが、議事録にまとめます。'],
  [510, 585, 'できあがりです。'],
  [590, 670, '決まったことが、ひと目でわかります。'],
  [673, 760, 'やることは、担当と期限つき。'],
  [752, 865, '話し合った内容も、話題ごとに整理されます。'],
  [870, 1000, '直したいところは、言葉で伝えるだけ。'],
  [1005, 1090, 'AIがまとめて直してくれます。'],
  [1096, 1255, 'PDFにして、そのまま配れます。'],
  [1260, 1375, '過去の記録は、いつでも読み返せます。'],
  [1376, 1525, '会議のあとのまとめを、もっとラクに。キキガキを、お試しください。'],
]

mkdirSync('public/voice', { recursive: true })
const out = LINES.map(([from, until, text], i) => {
  const name = `voice/${String(i).padStart(2, '0')}.wav`
  synth(text, `public/${name}`)
  const info = execFileSync('afinfo', [`public/${name}`]).toString()
  const frames = Math.ceil(Number(info.match(/estimated duration: ([\d.]+)/)[1]) * FPS)
  const over = from + frames - until
  console.log(i, (frames / FPS).toFixed(2) + 's', over > 0 ? `長すぎ +${over}f` : `余り ${-over}f`, text)
  return { file: name, from, frames }
})
writeFileSync('src/voice.json', JSON.stringify(out, null, 2))
