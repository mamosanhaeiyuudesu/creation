# 横浜市会・議事録データ分析（試作）

`apps/production/miyako` と同じ3画面（直近の傾向・全体像・検索）を横浜市会で作った、手元だけの試作。**未公開**（デプロイ設定なし・noindex）。

```bash
yarn dev:yokohama                 # :3022
python3 scripts/build-data.py     # raw/ の本文から src/public/data/ を作り直す
```

- データは本会議の1年分（令和7年第3回・第4回、令和8年第1回・第2回定例会の18日）。会議録検索システムの本文画面を保存した `raw/yokohama-past.txt`（各日の先頭に `@@@SCHEDULE <council_id> <schedule_id>`）と `raw/yokohama-r8-2.txt`（`@@@SCHEDULE <schedule_id>`、council_id は 1057）
- `raw/` と `src/public/data/` は git に入れない。公開する前に横浜市会の議会局へ利用の可否を確認する
- 「直近の傾向」の語と説明文は `scripts/build-data.py` の `TERMS`、「全体像」のカテゴリ別の単語帳は `CATEGORIES` に手で書いている。ここまでは AI の API を呼ばない
- 画面の「分析」（直近の傾向の右パネル、全体像の円・線、検索）は miyako と同じく押したときに OpenAI（gpt-4.1-mini）で作る。`.env.example` を `.env` にコピーして `NUXT_OPENAI_API_KEY` を入れる（従量課金。結果はブラウザの localStorage に残る）。会議録は `src/server/utils/minutes.ts` が手元の JSON から該当の段落を抜き出して渡す
- 「直近の傾向」は最新の定例会を、それ以前の3回と比べる（バズ度は miyako と同じ式）。分類はしない。定例会を足すときは `SESSIONS` と `TERMS` の説明文を直し、表記の違い（グリーンエクスポ＝GREEN×EXPO）に注意する
