"""raw/ の会議録（検索システムの本文画面を保存したもの）から画面用の JSON を作る。AI の API は使わない。
語と説明文は手で選んだもの。回数・バズ度・一緒に出た組はここで数える。"""
import json, re, math, itertools, collections, pathlib

root = pathlib.Path(__file__).resolve().parent.parent
BASE = 'http://giji.city.yokohama.lg.jp/tenant/yokohama/MinuteView.html?council_id={}&schedule_id={}&is_search=false&view_years={}'
# council_id: (定例会, 西暦)。古い順。最後が「直近の傾向」で扱う定例会
SESSIONS = {
    '1007': ('2025年第3回定例会', 2025),
    '1012': ('2025年第4回定例会', 2025),
    '1036': ('2026年第1回定例会', 2026),
    '1057': ('2026年第2回定例会', 2026),
}
LATEST = SESSIONS['1057'][0]
PREV = SESSIONS['1036'][0]

# 「直近の傾向」に出す語。(語, 数える表記, 直近の定例会で話されたことの説明)
TERMS = [
    ('喫煙', ['喫煙'], '屋外の喫煙対策。喫煙禁止地区の指定や、喫煙所を増やすことが話されました。'),
    ('公園', ['公園'], '大通り公園のリニューアル（Park-PFI）や、公園の施設づくりが話されました。'),
    ('水道', ['水道'], '水道事業の経営と、上下水道の管の老朽化対策・耐震化が話されました（下水道を含みます）。'),
    ('データ', ['データ'], '中期計画で掲げる「データ駆動型経営」などが話されました。'),
    ('防犯', ['防犯'], '防犯のまちづくり推進条例の制定。防犯灯なども話されました。'),
    ('給食', ['給食'], '学校給食費をめぐる訴えの提起の専決処分や、給食の内容が話されました。'),
    ('中期計画', ['中期計画'], '横浜市中期計画2026～2029の策定。進め方や振り返りの方法が話されました。'),
    ('グリーンエクスポ', ['グリーンエクスポ', 'GREEN×EXPO', 'ＧＲＥＥＮ×ＥＸＰＯ', '園芸博'], '開催を控えた横浜グリーンエクスポと、閉幕後の上瀬谷地区のまちづくりが話されました。'),
    ('運賃改定', ['運賃改定'], '市営バスの運賃を上げる条例改正。経営の悪化と家計への影響が論点になりました。'),
    ('ＡＩ', ['ＡＩ'], 'AIを使った窓口や学習、相談サービスなどが話されました。'),
    ('図書館', ['図書館'], '子どもも利用しやすい図書館づくりや、新しい図書館の計画が話されました。'),
    ('特別市', ['特別市'], '新しい大都市制度「特別市」。必要性を知ってもらうことが話されました。'),
    ('スタートアップ', ['スタートアップ'], 'テック系スタートアップへの支援や実証実験が話されました。'),
    ('産後', ['産後'], '産後ケアや産前産後ヘルパーの使いやすさが話されました。'),
    ('区民文化センター', ['区民文化センター'], '金沢区民文化センターの整備にともなう条例改正が話されました。'),
    ('ハラスメント', ['ハラスメント', 'パワハラ'], '市長の職員への言動に関する疑いと弁護士による調査、ハラスメント防止の仕組みが話されました。'),
    ('中東情勢', ['中東情勢'], '中東情勢が市内の中小事業者に与える影響と支援が話されました。'),
    ('スケートボード', ['スケートボード', 'スケボー'], '舞岡八幡山しぜん公園などのスケートボード場の整備と、利用のルールが話されました。'),
    ('部活動', ['部活動'], '部活動の地域展開、指導員の配置、移動中の安全が話されました。'),
    ('日本丸', ['日本丸'], '帆船日本丸の保存と、来館者を増やす取り組みが話されました。'),
    ('物価高騰', ['物価高騰'], '物価の上昇が家計や事業者に与える影響が話されました。'),
    ('市営住宅', ['市営住宅'], '市営住宅の維持と、入居者の高齢化への対応が話されました。'),
    ('建設業', ['建設業'], '建設業の人手不足と、若い世代に魅力を伝える取り組みが話されました。'),
    ('医療的ケア', ['医療的ケア'], '医療的ケアが必要な子どもと家族への支援が話されました。'),
    ('拉致問題', ['拉致問題'], '拉致問題についての市民や学校での啓発が話されました。'),
    ('インクルーシブ', ['インクルーシブ'], '障害の有無にかかわらず共に学ぶ教育などが話されました。'),
    ('市長公舎', ['市長公舎'], '野毛山の市長公舎を、市民がもっと使えるようにする提案がありました。'),
    ('踏切', ['踏切'], '踏切の安全対策と、高架化などでなくす事業が話されました。'),
    ('地域交通', ['地域交通'], '交通が不便な地域の移動手段と、実証運行が話されました。'),
    ('肥料', ['肥料'], '下水から回収したリンや生ごみを肥料にする取り組みが話されました。'),
    ('耐震化', ['耐震化'], '上下水道の管などの耐震化が話されました。'),
    ('敬老パス', ['敬老パス', '敬老特別乗車証'], '敬老パスの利用者負担と、市営バスの経営との関係が話されました。'),
    ('サーキュラーエコノミー', ['サーキュラーエコノミー'], '資源を循環させる経済への移行が話されました。'),
    ('外国人介護人材', ['外国人介護人材'], '高齢者施設で働く外国人の確保と支援が話されました。'),
    ('外国人児童生徒', ['外国人児童', '外国につながる'], '小中学校に通う外国人の子どもへの支援が話されました。'),
]

# 「全体像を見る」の単語帳。分類: 語（「|」で別の表記も数える）
CATEGORIES = {
    '健康・福祉': '介護 高齢者 医療 病院 認知症 がん検診|検診 ワクチン|予防接種 医療費 障害者|障害児 医療的ケア ケアプラザ 敬老パス 喫煙 熱中症 自殺 ひきこもり 福祉 健康 看護 孤独|孤立 身寄り 介護人材 ペット',
    '子育て・教育': '子育て 保育 保育士 学校 教職員|教員 不登校 いじめ 給食 部活動 児童相談所 虐待 産後 出産 小児医療費 放課後 図書館 英語 インクルーシブ 若者 性暴力 授業 体育館 通学',
    'まち・住まい': '住宅 市営住宅 空き家 公園 再開発 まちづくり 郊外部 都心部|都心臨海部 水道 下水道 道路 老朽化 公共施設 動物園 トイレ 上瀬谷 大通り公園 山下ふ頭 土地利用 建て替え リノベーション',
    '交通': 'バス 地下鉄 運賃 地域交通 踏切 鉄道 運転士 敬老パス 駐車場 自転車 渋滞 バリアフリー 高速道路 インターチェンジ',
    '防災・安全': '防災 地震 避難所 耐震化 浸水|水害 大雨|豪雨 消防 救急 防犯 犯罪 防犯灯 防犯カメラ 詐欺 闇バイト 交通安全 トイレトレーラー 停電 備蓄 猛暑',
    '環境': '脱炭素 グリーンエクスポ ごみ リサイクル サーキュラーエコノミー 緑地|みどり 気候変動 温暖化 再生可能エネルギー ＥＶ 肥料 食品ロス 森林 農地 プラスチック 水素',
    '経済・観光': '中小企業 スタートアップ 誘致 賃上げ 物価高 商店街 観光 来街者 インバウンド 建設業 人手不足 農業 横浜港 クーポン 商品券 イノベーション 雇用 中東情勢',
    '文化・スポーツ': '文化芸術 スポーツ 区民文化センター 音楽 イベント スケートボード|スケボー 日本丸 歴史 美術館 劇場 パレード 花火 国際交流 多文化共生 読書',
    '行政・財政': '財政 予算 税収 補正予算 ふるさと納税 市債 中期計画 特別市 データ ＡＩ ＤＸ|デジタル 区役所 市職員 ハラスメント|パワハラ 指定管理者 選挙 公約 コンプライアンス 公民連携 人口減少 自治会町内会 平和 拉致問題 外国人',
}

speeches = []
for name, council in [('yokohama-past.txt', None), ('yokohama-r8-2.txt', '1057')]:
    for block in (root / 'raw' / name).read_text().split('@@@SCHEDULE ')[1:]:
        marker, body = block.split('\n', 1)
        cid, sid = (council, marker.strip()) if council else marker.split()
        session, year = SESSIONS[cid]
        m_day = re.search(r'定例会[　\s]*(\d\d)月(\d\d)日－', body)
        day = f'{int(m_day[1])}/{int(m_day[2])}'
        cur = None
        for line in body.split('\n'):
            m = re.match(r'^[○◎◆●◯]([^　\s]{0,40}?（[^）]*）|[^　\s]{1,30}君)[　\s]*(.*)$', line)
            if m:
                cur = {'session': session, 'day': day, 'url': BASE.format(cid, sid, year), 'speaker': m[1], 'lines': [m[2]]}
                speeches.append(cur)
            elif re.match(r'^[－―△]', line.strip()):
                cur = None  # 区切り線・議題の見出し・資料は発言に含めない
            elif cur and line.strip():
                cur['lines'].append(line)
order = [v[0] for v in SESSIONS.values()]
speeches.sort(key=lambda s: order.index(s['session']))  # 同じ定例会の中は日付順のまま
for s in speeches:
    s['lines'] = [l.strip() for l in s['lines'] if l.strip()]


def count(text, forms):
    return sum(text.count(f) for f in forms)


lines_of = {n: [l for s in speeches if s['session'] == n for l in s['lines']] for n in order}
size = {n: sum(map(len, lines_of[n])) for n in order}


def session_count(name, forms):
    return sum(count(l, forms) for l in lines_of[name])


# 直近の傾向: バズ度 = 今回の頻度 × log2((今回の頻度+1)/(それ以前の頻度+1))（頻度は10万字あたり。miyako と同じ式）
trend = []
for term, forms, note in TERMS:
    c = session_count(LATEST, forms)
    base = sum(session_count(n, forms) for n in order[:-1])
    rate = c / size[LATEST] * 1e5
    base_rate = base / sum(size[n] for n in order[:-1]) * 1e5
    days = {}
    for s in speeches:
        if s['session'] == LATEST:
            days[s['day']] = days.get(s['day'], 0) + sum(count(l, forms) for l in s['lines'])
    trend.append({'term': term, 'forms': forms, 'note': note, 'count': c, 'prevCount': session_count(PREV, forms),
                  'baseCount': base, 'buzz': rate * math.log2((rate + 1) / (base_rate + 1)), 'byDay': days})
# いつもより増えていない語（点数が0以下）は出さない
dropped = [t['term'] for t in trend if t['buzz'] <= 0]
trend = sorted((t for t in trend if t['buzz'] > 0), key=lambda t: -t['buzz'])

# 全体像: 1年分の回数と、同じ段落に一緒に出た組
words = {}
for cat, text in CATEGORIES.items():
    for item in text.split():
        forms = item.split('|')
        if forms[0] in words:  # 敬老パスのように2つの分類に入る語
            words[forms[0]]['categories'].append(cat)
            continue
        words[forms[0]] = {'word': forms[0], 'categories': [cat], 'forms': forms,
                           'count': sum(session_count(n, forms) for n in order)}
words = {k: v for k, v in words.items() if v['count'] >= 5}
pair_count = collections.Counter()
for n in order:
    for l in lines_of[n]:
        hit = sorted(k for k, v in words.items() if count(l, v['forms']))
        # 片方がもう片方を含む組（水道と下水道など）は一緒に出て当たり前なので結ばない
        pair_count.update((a, b) for a, b in itertools.combinations(hit, 2) if a not in b and b not in a)
pairs = [{'source': a, 'target': b, 'count': c} for (a, b), c in pair_count.most_common() if c >= 3]

out = root / 'src/public/data'
out.mkdir(parents=True, exist_ok=True)
for name, value in [('trend', {'session': LATEST, 'prev': PREV, 'baseSessions': len(order) - 1, 'terms': trend}),
                    ('network', {'categories': list(CATEGORIES), 'words': list(words.values()), 'pairs': pairs}),
                    ('speeches', speeches)]:
    (out / f'{name}.json').write_text(json.dumps(value, ensure_ascii=False))
(out / 'terms.json').unlink(missing_ok=True)
(out / 'pairs.json').unlink(missing_ok=True)

for n in order:
    print(n, size[n], list(dict.fromkeys(s['day'] for s in speeches if s['session'] == n)))
print(' '.join(f"{t['term']}:{t['count']}/{t['baseCount']}:{t['buzz']:.0f}" for t in trend))
print('dropped', dropped)
print('words', len(words), 'pairs', len(pairs))
for cat in CATEGORIES:
    print(cat, ' '.join(f"{w['word']}{w['count']}" for w in sorted(words.values(), key=lambda w: -w['count']) if cat in w['categories']))
