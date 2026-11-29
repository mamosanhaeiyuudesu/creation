# 宮古議事録（miyako）

宮古島市議会の議事録を分析して見せる公開サービス。 https://miyako.insightlens.jp/

`apps/ai-tools` の `/miyako` を独立させたもの（2026-11-30）。ログイン・課金はなし。専用 D1（`miyako-db`）。
旧 `https://prototype.insightlens.jp/miyako/**` は ai-tools の routeRules で新ドメインの同じパスへ301する。

## 画面

| ルート | 内容 |
|---|---|
| `/` | 宮古島市議会議事録 — トップは「直近の傾向」＝最新の定例会のバズ語ワードクラウド（月1回のcronで更新。上のセットアップ節）。語をクリックで回数・前回比・AIの一文、「詳しく見る」で既存のAI解説 |
| `/network` | 全体像を見る — 単語の共起ネットワーク＋AI解説パネル（2026-09-18まで `/` のトップだったもの。スマホは直近の傾向へ転送） |
| `/keyword` | キーワード検索・議事録テキスト閲覧 |
| `/member` | **ナビから外している（直接URLのみ）**。議員ごとのTF-IDFランキング（単語・カテゴリ別） |
| `/yearly` | **ナビから外している（直接URLのみ）**。年別発言推移グラフ |

※ 全体像・議員で見るの静的データ（`pairs.json`・`speakers_meta.json`・`tfidf_*.csv`）は**2005〜2025年**の会議録から作ったもの（中身から確認: 2007年廃止の「助役」、2023年以降の「宿泊税」、第6期＝2025年〜の議員を含む）。キーワードで見るは Vector Store をその場で検索するので最新まで入る。各ページのこの表記は `components/miyako/MiyakoDataPeriod.vue` に集約してあるので、**静的データを作り直したらここの年も直すこと**。

## サーバーの部品（`src/server/utils/`）

| ファイル | 役割 |
|---|---|
| `miyako-trends.ts` | miyako「直近の傾向」の部品。市の会議録一覧の解析（`parseMinutesList`＝ファイル名に規則が無いのでリンク文字列から会期名と日付を読む）・本文の整形（`normalizeMinutesText`＝空白・改行を全部詰める。バックフィルのスクリプトにも同じ処理がある）・D1（会期の状態・本文・バズ語・実行ログ。語の出現回数は `countTermsBySession` が SQL で数える）・OpenAI Vector Store（PDFの登録と、文字化された本文の取り出し） |
| `miyako-trends-ai.ts` | miyako「直近の傾向」の AI 部分。本文を分けて「具体的な話題を表す語句」の候補を出させる（回数は数えさせない）。429 の待ち・残高切れで止める・崩れた JSON から書き切れた語を拾う・手続き語を落とす、までここで行う |
| `miyako-trends-run.ts` | miyako「直近の傾向」の本処理。cron（毎月1日）と手動実行APIの両方から呼ぶ。会期を古い順に1段ずつ進め、バズ度（`scoreTerms`）を計算する。設計の理由は冒頭コメント |

D1 のテーブル: miyako_sessions（会期と取り込み状況 `status`）/ miyako_texts（定例会の本文。25,000字ずつ）/ miyako_trend_terms（会期ごとのバズ語上位40語）/ miyako_trend_runs（実行ログ）。`ensureMiyakoTrendTables()` で自動生成もされる。

## ローカルで動かす

```bash
cp .env.example .env     # 値を入れる
yarn dev:miyako          # :3020
```

素の `nuxt dev` には D1 が無いので「直近の傾向」は出ない。D1 まで確かめるときは dev を止めてから
`yarn build` → `npx wrangler dev --port 3020`（ローカル D1 には先に `001_init.sql` を流す）。

## デプロイ

`.github/workflows/deploy-miyako.yml`（main への push で自動）。手元からは `npx wrangler deploy`。
secret は `wrangler.toml` の冒頭コメント参照。

## 移行の記録（2026-11-30）

`whisper-db` の `miyako_*` 4テーブルを `miyako-db` へコピーし、件数と本文の文字数が一致することを確認した。
コピーに使った SQL は `~/Development/d1-backups/miyako-tables-2026-11-30.sql`。
`whisper-db` 側のテーブルはまだ残している。
cron（毎月1日）は ai-tools から外して、この Worker に付けた。

## 型チェック

`yarn workspace miyako typecheck` は、ヒートマップ・ワードクラウド・議員別／年別ページの添字まわりで36件のエラーが出る（2026-11-30 時点。移行前から持ち越したコード）。build は通る。

## 「直近の傾向」の仕組みとセットアップ

2026-09-18追加。トップ（最初のタブ「直近の傾向」）に、**最新の定例会でよく議論された言葉（バズ語）のワードクラウド**を出す。
それまでトップだったネットワーク図（全体像を見る）は `/network` に移した（旧URLの `/?cat=…` は全体像へ転送する）。
市の[会議録PDFファイル](https://www.city.miyakojima.lg.jp/gyosei/gikai/gijiroku.html)を **毎月1日 JST 16:00 の cron（miyako-trends）** で見に行き、
新しい会期があれば取り込む。**この cron 枠は mlb-sync のものを回した**（Freeプランの cron はアカウント全体で5個まで。ユーザー判断で mlb を止めた）。
会議録は閉会から2〜3か月後に公開されるので月1回で足りる。詳しい設計は `src/server/utils/miyako-trends-run.ts` の冒頭コメント参照。

**処理の分担（Workers Free の CPU 10ms に収めるため。いずれも実測で決めた）**:
- PDF の文字化は **OpenAI の Vector Store** に任せる（既存の miyako のAI解説と同じ置き場に PDF を登録し、`/vector_stores/{id}/files/{file}/content` で本文を取り出す。373ページでも1回で全文が返った）。副次的に、新しい会期がAI解説の検索対象になる
- 語の切り出しは **AI（gpt-4.1-mini）**。Worker で形態素解析すると43万字で約96ms かかるため。本文を約11万字ずつに分けて候補を出させる（定例会1回分は約32万トークンで、このアカウントの上限＝1分あたり20万トークンを1回で超える）
- **語は2〜4字（カタカナ語だけ6字まで）にそろえる**（2026-09-19）。最初は名詞句を出させていたが、会議録は正式名称で書かれるので平均7.8字になり（「沖縄県消費生活センター宮古分室」など）、他のタブ（形態素で平均2字）と見た目が揃わないという指摘で変えた。**「2〜4文字で」と指示するだけでは守られなかった**（22語中17語が長すぎた）ので、話題名（topic・本文どおりで長くてよい）と短い語（term）を別々に書かせて term だけ使う（使える語が5→14語に増えた）。長さの判定は `isShortWord()`。変更後は平均4.0字。短い呼び方でも数えるので回数はむしろ増える（日米共同訓練53回→共同訓練61回）
- AI は英数字を半角で書くが会議録は全角（「生成ＡＩ」4回・「生成AI」0回）。数える前に語の半角英数を全角にそろえる（`toFullWidth()`）
- 回数を数えるのは **D1 の SQL**（`replace()` で消えた長さ÷語の長さ）。AIの言う回数は使わない。0回の候補＝AIが作った語として落ちる
- **バズ度 = 今回の頻度 × log2((今回の頻度+1)/(過去3年の定例会の頻度+1))**（頻度は10万字あたり）。毎回出る語（学校・予算・職員）は沈む
- 議案・条例の名前や手続きの語（陳情書・議決内容の一部変更・繰越明許費・〜会計補正予算…）は、AIへの指示だけでは守られなかったので `miyako-trends-ai.ts` の `PROCEDURAL_TERM` で機械的にも落とす

**会期の状態**は `miyako_sessions.status` で持ち、found → indexed（Vector Store 登録。臨時会はここで完了）→ stored（本文を D1 に保存。定例会のみ）→ analyzed（バズ語を保存）と1段ずつ進む。
途中で落ちても次回その続きから再開する。1回の呼び出しで本文を扱うのは1会期まで（CPU）、subrequest は48で打ち切る。
- 取り込むのは **2025年以降の会期**（`MIYAKO_INGEST_FROM`）。最初の前処理で入れた会期（`miyako-file-ids.json`）は同じ会期名ならそのファイルを使い回す。**令和7年の第1〜3回はその前処理で漏れていて Vector Store にも features にも無かった**ので、ここで入れ直している
- バズ語を計算するのは **2026年以降の定例会**（`MIYAKO_ANALYZE_FROM`）。それより前は比較対象として本文を持つだけ
- 二重アップロードは、Vector Store の一覧（新しい順1ページ）に同じ会期名の attributes があれば使い回すことで防ぐ（ローカルと本番で D1 が別でも重複しない）

初回セットアップ（**2026-09-18 に本番で実施済み**。作り直すときの手順として残す）:

```bash
wrangler d1 execute miyako-db --remote --file src/server/db/001_init.sql
node scripts/miyako-trends-backfill.mjs --remote     # 比較対象＝2023年以降の定例会11件の本文を D1 へ（約15MB。.env の VECTOR_STORE_ID が vs_ であること）
wrangler secret put NUXT_MIYAKO_ADMIN_KEY
# デプロイ後、deferred が空になるまで繰り返す（初回は3回＝令和7年第3回の本文 → 令和8年第2回 → 令和8年第4回）
curl -X POST https://miyako.insightlens.jp/api/trends/run -H "x-admin-key: $NUXT_MIYAKO_ADMIN_KEY"
```

分析だけやり直す（AIへの指示を変えたとき）: `curl ... -H "Content-Type: application/json" -d '{"reanalyze":"令和8年第4回定例会"}'`。
やり直しが失敗しても前回の結果がページに出続ける（status は成功するまで analyzed のまま）。

作りの前提（触る前に読むこと）:
- **`wrangler d1 execute --file` に流す SQL で `CASE … END,` と書かないこと**。wrangler の SQL 分割は「CASE」を複合文の始まりと見なし、直後に空白か `;` が続く「END」まで区切らないので、後ろの文が全部1つにつながって `SQLITE_TOOBIG` になる（バックフィルで実際に踏んだ）。D1 の1文の上限は UTF-8 で100KB＝全角約3.3万字なので、本文は25,000字ずつに分けている
- AI の JSON 出力は、22語を書いたあと改行を2000行以上出し続けて上限で切れる崩れ方をした（実測）。`parseTerms()` は壊れた応答からも書き切れた語を拾い、説明文に混ざった `}]} Assistant has stopped…` のような残骸は `cleanNote()` が切り落とす
- **OpenAI の残高切れも HTTP 429 で返る**（`type: insufficient_quota`）。1分あたりの上限と違い待っても戻らないので、再試行せずに止める
- 費用は定例会1回あたり約20円（gpt-4.1-mini、約32万トークン）。臨時会はAIを呼ばない
- **本番の CPU 時間の実測（2026-09-18、`wrangler tail`）: 初回の取り込み（PDF7本の登録＋本文54万字の保存）164ms、分析つきの回 62ms・78ms。いずれも outcome=ok**＝Free プランの「10ms」を大きく超えても打ち切られなかった。見積もり（10ms以内）より重かったので、処理を増やすときは tail の `cpuTime` を見ること（どこまで許されるかは確かめていない）
- ローカル確認は `yarn build` 後に `wrangler dev --test-scheduled`（ローカル D1）で行った。`--var NUXT_MIYAKO_VECTOR_STORE_ID:<テスト用のvs>` で本番の Vector Store に触らずに試せる。cron は `curl "http://localhost:8787/__scheduled?cron=0+7+1+*+*"`。**wrangler dev 中にソースを続けて編集すると、自動の再ビルドが2つ重なって wrangler dev ごと落ちる**（止めてから編集する）

- 上の説明にある CPU 時間などの実測値と「実施済み」の記録は、ai-tools で動いていたときのもの
