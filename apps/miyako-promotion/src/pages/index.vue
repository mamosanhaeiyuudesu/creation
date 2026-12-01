<template>
  <div class="mp-page">

    <!-- 上部の細い帯 -->
    <div class="mp-topbar">
      <div class="mp-wrap mp-topbar-inner">
        <span>宮古島市議会の議事録を、見て・探せるサイト</span>
        <span>運営：<a :href="site.prototyperUrl" target="_blank" rel="noopener">prototyper</a></span>
      </div>
    </div>

    <!-- ヘッダー -->
    <header class="mp-header">
      <div class="mp-wrap mp-header-inner">
        <a href="#top" class="mp-logo">
          <!-- miyako 本体と同じマーク -->
          <span class="mp-logo-mark" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="32" height="32">
              <rect width="24" height="24" rx="6" fill="var(--mp-main)" />
              <g fill="none" stroke="#fff" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" transform="translate(3.6 3.6) scale(0.7)">
                <path d="M4 20h16" /><path d="M7 20v-7M12 20V8M17 20v-4" /><path d="M4 9l8-5 8 5" />
              </g>
            </svg>
          </span>
          <span class="mp-logo-text">
            <span class="mp-logo-name">宮古議事録</span>
            <span class="mp-logo-sub">宮古島市議会・議事録データ分析</span>
          </span>
        </a>
        <nav class="mp-nav" :class="{ 'is-open': isMenuOpen }">
          <a href="#features" @click="isMenuOpen = false">3つの機能</a>
          <a href="#how" @click="isMenuOpen = false">しくみ</a>
          <a href="#usage" @click="isMenuOpen = false">使い方</a>
          <a href="#faq" @click="isMenuOpen = false">よくある質問</a>
          <a :href="site.miyakoUrl" target="_blank" rel="noopener" class="mp-btn mp-btn-accent mp-nav-cta">使ってみる</a>
        </nav>
        <button class="mp-menu-btn" :aria-expanded="isMenuOpen" aria-label="メニュー" @click="isMenuOpen = !isMenuOpen">
          <span /><span /><span />
        </button>
      </div>
    </header>

    <!-- ヒーロー -->
    <section id="top" class="mp-hero">
      <div class="mp-wrap mp-hero-inner">
        <div class="mp-hero-text">
          <p class="mp-hero-tag">宮古島市議会の議事録</p>
          <h1 class="mp-hero-catch">
            <span class="mp-nb">市議会で何が</span><span class="mp-nb">話されたのか。</span><br />
            <span class="mp-nb mp-hero-catch-em">読まなくても、</span><span class="mp-nb mp-hero-catch-em">見えてくる。</span>
          </h1>
          <ul class="mp-hero-chips">
            <li v-for="f in features" :key="f.name">{{ f.name }}</li>
          </ul>
          <p class="mp-hero-sub">
            長い会議録を、言葉の図とAIの要約に変えました。<br class="mp-pc" />
            最近の話題も、約20年の議論の流れも、<br class="mp-pc" />気になる言葉をクリックするだけでたどれます。
          </p>
          <a :href="site.miyakoUrl" target="_blank" rel="noopener" class="mp-btn mp-btn-accent mp-btn-lg">
            使ってみる
            <span class="mp-btn-arrow" aria-hidden="true">→</span>
          </a>
          <p class="mp-btn-note">無料・登録なしで、すぐに開けます</p>
        </div>
        <div class="mp-hero-visual">
          <div class="mp-device">
            <div class="mp-device-bar"><i /><i /><i /></div>
            <img src="/images/trend.png" alt="宮古島市議会の議事録から、最近よく議論された言葉を大きく表示した画面" />
          </div>
          <div class="mp-device mp-device-sub">
            <img src="/images/network.png" alt="議事録の言葉どうしのつながりを表したネットワーク図" />
          </div>
          <div class="mp-badge">
            <span class="mp-badge-small">2005年からの</span>
            <span class="mp-badge-mid">議事録PDF</span>
            <span class="mp-badge-num">160<small>本超</small></span>
            <span class="mp-badge-small">をもとに可視化</span>
          </div>
        </div>
      </div>
    </section>

    <!-- ヒーロー下のカード -->
    <div class="mp-wrap mp-hero-cards">
      <div class="mp-hero-card">
        <div class="mp-hero-card-icon">
          <svg viewBox="0 0 48 48" width="44" height="44" aria-hidden="true">
            <circle cx="24" cy="24" r="17" fill="none" stroke="var(--mp-main)" stroke-width="3" />
            <path d="M17 16l7 9 7-9M24 25v10M18 26h12M18 31h12" fill="none" stroke="var(--mp-accent)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
          <span>利用料</span>
        </div>
        <div class="mp-hero-card-body">
          <p class="mp-hero-card-lead">すべての機能が使えます</p>
          <p class="mp-hero-card-big"><span class="mp-num">0</span>円</p>
          <p class="mp-hero-card-note">会員登録・ログインは不要です</p>
        </div>
      </div>
      <div class="mp-hero-card">
        <div class="mp-hero-card-icon">
          <svg viewBox="0 0 48 48" width="44" height="44" aria-hidden="true">
            <rect x="8" y="11" width="32" height="29" rx="3" fill="none" stroke="var(--mp-main)" stroke-width="3" />
            <path d="M8 20h32M16 7v8M32 7v8" fill="none" stroke="var(--mp-main)" stroke-width="3" stroke-linecap="round" />
            <path d="M17 30l5 5 9-10" fill="none" stroke="var(--mp-accent)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
          <span>更新</span>
        </div>
        <div class="mp-hero-card-body">
          <p class="mp-hero-card-lead">新しい会議録を自動で確認</p>
          <p class="mp-hero-card-big">毎月<span class="mp-num">1</span>日</p>
          <p class="mp-hero-card-note">※「直近の傾向」と「検索して見る」に反映します</p>
        </div>
      </div>
    </div>

    <!-- こんなこと -->
    <section id="worries" class="mp-section">
      <div class="mp-wrap">
        <p class="mp-label">PROBLEM</p>
        <h2 class="mp-title">市議会のこと、<br class="mp-sp" />気になっていても</h2>
        <p class="mp-lead">会議録は公開されています。<br class="mp-pc" />でも、長いPDFの中から知りたいことを見つけるのは、かんたんではありません。</p>
        <div class="mp-worry-grid">
          <div v-for="w in worries" :key="w.title" class="mp-worry">
            <span class="mp-worry-who">{{ w.who }}</span>
            <h3 class="mp-worry-title">{{ w.title }}</h3>
            <ul>
              <li v-for="item in w.items" :key="item">{{ item }}</li>
            </ul>
          </div>
        </div>
      </div>
    </section>

    <!-- 3つの機能 -->
    <section id="features" class="mp-section mp-section-tint">
      <div class="mp-wrap">
        <p class="mp-label">FEATURES</p>
        <h2 class="mp-title">できることは、3つ</h2>

        <div class="mp-ba">
          <div class="mp-ba-col mp-ba-before">
            <span class="mp-ba-tag">Before</span>
            <h3>PDFが並んでいるだけ</h3>
            <p>市議会の会議録は、市のサイトで会期ごとのPDFとして公開されています。2005年からの分は160本以上。1本ずつ読んで市議会の動きをつかむのは、とても大変です。</p>
            <ul class="mp-pdf-list" aria-hidden="true">
              <li v-for="n in 6" :key="n"><span class="mp-pdf-icon">PDF</span>令和{{ 7 - Math.floor((n - 1) / 3) }}年 第{{ 4 - ((n - 1) % 3) }}回 定例会 会議録</li>
              <li class="mp-pdf-more">… ほか150本以上</li>
            </ul>
          </div>
          <div class="mp-ba-arrow" aria-hidden="true">
            <svg viewBox="0 0 40 40" width="40" height="40"><path d="M10 20h20M22 12l8 8-8 8" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" /></svg>
          </div>
          <div class="mp-ba-col mp-ba-after">
            <span class="mp-ba-tag">After</span>
            <h3>眺めて、探せる</h3>
            <p>会議録の文章をもとに、3つの見方を用意しました。気になる言葉を選ぶと、AIがその議論をまとめて表示します。</p>
            <ul class="mp-after-points">
              <li v-for="f in features" :key="f.name">{{ f.point }}</li>
            </ul>
            <a :href="site.miyakoUrl" target="_blank" rel="noopener" class="mp-btn mp-btn-main">実際に触ってみる <span aria-hidden="true">→</span></a>
          </div>
        </div>

        <div class="mp-features">
          <div v-for="(f, i) in features" :key="f.name" class="mp-feature" :class="{ 'is-reverse': i % 2 === 1 }">
            <button class="mp-feature-img" type="button" :aria-label="`${f.name}の画面を拡大する`" @click="openLightbox(f.image, f.alt)">
              <img :src="f.image" :alt="f.alt" loading="lazy" />
            </button>
            <div class="mp-feature-text">
              <p class="mp-feature-num">FEATURE <span class="mp-num">{{ String(i + 1).padStart(2, '0') }}</span></p>
              <p class="mp-feature-name">{{ f.name }}</p>
              <h3>{{ f.title }}</h3>
              <p>{{ f.body }}</p>
              <p class="mp-feature-period">{{ f.period }}</p>
              <a :href="f.url" target="_blank" rel="noopener" class="mp-text-link">この画面を開く →</a>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- しくみ -->
    <section id="how" class="mp-section mp-section-main">
      <div class="mp-wrap">
        <p class="mp-label is-light">HOW</p>
        <h2 class="mp-title is-light">会議録が、図と要約になるまで</h2>
        <ol class="mp-how-list">
          <li v-for="(s, i) in howSteps" :key="s.title" class="mp-how">
            <span class="mp-how-num mp-num">{{ String(i + 1).padStart(2, '0') }}</span>
            <h3>{{ s.title }}</h3>
            <p>{{ s.body }}</p>
          </li>
        </ol>
        <p class="mp-how-note">
          AIの要約には、誤りや抜けが含まれることがあります。正確な内容は、
          <a :href="site.sourceUrl" target="_blank" rel="noopener">市が公開している会議録</a>でお確かめください。
        </p>
      </div>
    </section>

    <!-- 使い方 -->
    <section id="usage" class="mp-section mp-section-tint">
      <div class="mp-wrap">
        <p class="mp-label">HOW TO USE</p>
        <h2 class="mp-title">使い方は、開いてクリックするだけ</h2>
        <ol class="mp-flow">
          <li v-for="(f, i) in flowSteps" :key="f.title">
            <span class="mp-flow-num">STEP <span class="mp-num">{{ i + 1 }}</span></span>
            <h3>{{ f.title }}</h3>
            <p>{{ f.body }}</p>
          </li>
        </ol>
      </div>
    </section>

    <!-- FAQ -->
    <section id="faq" class="mp-section">
      <div class="mp-wrap mp-wrap-narrow">
        <p class="mp-label">FAQ</p>
        <h2 class="mp-title">よくある質問</h2>
        <dl class="mp-faq">
          <div v-for="q in faqs" :key="q.q" class="mp-faq-item">
            <dt>{{ q.q }}</dt>
            <dd>{{ q.a }}</dd>
          </div>
        </dl>
      </div>
    </section>

    <!-- 最後の CTA -->
    <section class="mp-cta">
      <div class="mp-wrap">
        <p class="mp-cta-sub">まずは、気になる言葉をひとつ</p>
        <h2 class="mp-cta-title">市議会の議論を、<br class="mp-sp" />のぞいてみませんか</h2>
        <p class="mp-cta-note">無料・登録なしで使えます。</p>
        <a :href="site.miyakoUrl" target="_blank" rel="noopener" class="mp-btn mp-btn-accent mp-btn-lg">
          使ってみる
          <span class="mp-btn-arrow" aria-hidden="true">→</span>
        </a>
      </div>
    </section>

    <footer class="mp-footer">
      <div class="mp-wrap mp-footer-inner">
        <span>© 宮古議事録 ／ 宮古島市・宮古島市議会が運営する公式サービスではありません</span>
        <span class="mp-footer-links">
          <a :href="site.dataVisUrl" target="_blank" rel="noopener">データ可視化のご依頼（data-vis）</a>
          <a :href="site.prototyperUrl" target="_blank" rel="noopener">運営：prototyper</a>
        </span>
      </div>
    </footer>

    <!-- スクリーンショットの拡大表示 -->
    <Teleport to="body">
      <div v-if="lightbox.open" class="mp-lightbox" @click="closeLightbox">
        <button class="mp-lightbox-close" aria-label="閉じる" @click="closeLightbox">×</button>
        <img :src="lightbox.src" :alt="lightbox.alt" @click.stop />
      </div>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import { site } from '~/config/site'

definePageMeta({ layout: 'miyako-promotion' })

const isMenuOpen = ref(false)

const worries = [
  {
    who: '市民の方',
    title: '暮らしに関わる話を知りたい',
    items: ['子育てや医療が、どう話されているのか', '最近の議会で、何が話題になっているのか'],
  },
  {
    who: '調べもの・取材',
    title: '過去の経緯をたどりたい',
    items: ['ある問題が、いつから話されているのか', 'PDFを1本ずつ開いて探すのは大変'],
  },
  {
    who: '地域の活動',
    title: '議論の全体像をつかみたい',
    items: ['関心のある分野で、何が論点なのか', 'どの話題とどの話題がつながっているのか'],
  },
]

const features = [
  {
    name: '直近の傾向',
    point: '最近の議会でよく議論された言葉が分かる',
    title: '最新の定例会の話題が、ひと目で分かる',
    body: '最新の定例会でよく出て、いつもより多く話された言葉ほど大きく表示します。新しく出てきた話題と、前回から続く話題は色で分けています。言葉をクリックすると、出てきた回数と、AIがまとめた議論の内容が表示されます。',
    period: '対象：最新の定例会（過去の会期にも切り替えられます）',
    image: '/images/trend.png',
    alt: '最近の議会でよく議論された言葉を大きく表示した画面',
    url: site.miyakoUrl,
  },
  {
    name: '全体像を見る',
    point: '分野ごとに、言葉どうしのつながりが見える',
    title: 'つながりの図で、分野ごとの議論を見渡す',
    body: '健康・福祉、子育て・教育、農林水産、観光など11の分野ごとに、その分野でよく話題になる言葉を円の大きさで、一緒に使われた言葉どうしを線で表します。円や線をクリックすると、その議論の移り変わりをAIがまとめます。',
    period: '対象：2005〜2025年の議事録 ／ パソコン向けの画面です',
    image: '/images/network.png',
    alt: '言葉どうしのつながりを表したネットワーク図',
    url: `${site.miyakoUrl}/network`,
  },
  {
    name: '検索して見る',
    point: '言葉ひとつで、2005年からの流れを追える',
    title: '気になる言葉を入れて、議論の流れを追う',
    body: '言葉をひとつ入れると、その言葉をめぐる議論を、AIが時期ごとに区切ってまとめます。いつ何が話され、どう変わってきたかを順にたどれます。「詳しく見る」で、時期ごとの内容も読めます。',
    period: '対象：2005年〜最新の議事録（毎月更新）',
    image: '/images/keyword.png',
    alt: '「サトウキビ」の議論の移り変わりを時期ごとにまとめた画面',
    url: `${site.miyakoUrl}/keyword`,
  },
]

const howSteps = [
  { title: '会議録を集める', body: '市のサイトで公開されている会議録のPDFをもとにしています。毎月1日に確認し、新しいものを取り込みます。' },
  { title: '言葉を数える', body: '文章から言葉を取り出し、出てきた回数や、一緒に使われた回数を数えます。' },
  { title: '図にする', body: '数えた結果を、文字の大きさで見せる一覧や、言葉どうしのつながりの図にします。' },
  { title: 'AIがまとめる', body: '気になる言葉を選ぶと、AIが会議録の内容をもとに、議論の要点をまとめます。' },
]

const flowSteps = [
  { title: 'サイトを開く', body: '登録はいりません。開くと、最新の定例会でよく議論された言葉が表示されます。' },
  { title: '見方を選ぶ', body: '「直近の傾向」「全体像を見る」「検索して見る」を、画面の上で切り替えます。' },
  { title: '言葉を選ぶ', body: '気になる言葉や線をクリックするか、検索欄に言葉を入れます。' },
  { title: '要約を読む', body: 'AIがまとめた内容が表示されます。表示まで少し時間がかかることがあります。' },
]

const faqs = [
  { q: '料金はかかりますか？', a: 'かかりません。会員登録やログインもなしで使えます。' },
  { q: '市の公式サイトですか？', a: 'いいえ。宮古島市や宮古島市議会が運営するサービスではありません。市が公開している会議録をもとに作っています。' },
  { q: 'スマートフォンでも使えますか？', a: '「直近の傾向」と「検索して見る」は使えます。「全体像を見る」は図が大きいため、パソコンでご覧ください。' },
  { q: 'いつの議会まで見られますか？', a: '「直近の傾向」と「検索して見る」は、毎月1日に新しい会議録を確認して取り込みます。会議録は、閉会から2〜3か月ほどで市のサイトに公開されます。「全体像を見る」は2005〜2025年の会議録から作っています。' },
  { q: 'AIの要約は正確ですか？', a: '誤りや抜けが含まれることがあります。内容を引用したり、判断の材料にしたりするときは、市が公開している会議録の原文をご確認ください。' },
  { q: '言葉の大きさは、重要さを表していますか？', a: 'いいえ。大きさは会議録に出てきた回数などから決めたもので、重要さや賛成・反対を表すものではありません。' },
  { q: '気づいたことは、どこから伝えられますか？', a: 'サイトの右上にある「ご意見」から送れます。名前やメールアドレスの入力はいりません。' },
]

/* ---- スクリーンショットの拡大表示 ---- */

const lightbox = reactive({ open: false, src: '', alt: '' })

function openLightbox(src: string, alt: string) {
  lightbox.src = src
  lightbox.alt = alt
  lightbox.open = true
}

function closeLightbox() {
  lightbox.open = false
}

const title = '宮古議事録 | 市議会で何が話されたのか、読まなくても見えてくる'
const description =
  '宮古島市議会の議事録を、言葉の図とAIの要約で見られるサイト。直近の傾向・全体像・キーワード検索の3つの機能を、無料・登録なしで使えます。'

useHead({
  title,
  htmlAttrs: { lang: 'ja' },
  meta: [
    { name: 'description', content: description },
    { property: 'og:title', content: title },
    { property: 'og:description', content: description },
    { property: 'og:type', content: 'website' },
    { property: 'og:url', content: `https://${site.domain}/` },
    { property: 'og:image', content: `https://${site.domain}/og.jpg` },
    { property: 'og:image:width', content: '1200' },
    { property: 'og:image:height', content: '630' },
    // X（旧Twitter）でもサムネイルを大きく出す
    { name: 'twitter:card', content: 'summary_large_image' },
  ],
})
</script>

<style>
@import '~/assets/css/miyako-promotion.css';
</style>
