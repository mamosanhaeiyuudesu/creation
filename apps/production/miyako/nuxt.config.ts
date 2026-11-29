import { defineNuxtConfig } from 'nuxt/config';

const TITLE = '宮古議事録 — 宮古島市議会キーワード分析';
const DESCRIPTION = '宮古島市議会の議事録をキーワード・議員・年度別に可視化するAI分析ツール';

export default defineNuxtConfig({
  srcDir: 'src',
  // Nuxt 4 から dir.public / serverDir は rootDir 相対で解決される。
  // 明示しないと src/public/ と src/server/ が無視される（kikigaki 本番版と同じ罠）
  dir: {
    public: 'src/public',
  },
  serverDir: 'src/server',
  compatibilityDate: '2026-03-12',
  modules: ['@nuxtjs/tailwindcss'],
  app: {
    head: {
      htmlAttrs: { lang: 'ja' },
      script: [
        { src: 'https://www.googletagmanager.com/gtag/js?id=G-JRBVTJYCEH', async: true },
        {
          innerHTML: `window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
gtag('config', 'G-JRBVTJYCEH');`,
        },
      ],
      link: [
        { key: 'icon', rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' },
        { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' },
      ],
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
        { name: 'description', content: DESCRIPTION },
        // リンクを共有したときの見え方（OGP）。ページは ssr: false なので、サーバーが返す HTML に
        // 載るようにここへ書く（レイアウトの useHead だと SNS が読めない）。画像のURLは絶対URLにすること
        { property: 'og:type', content: 'website' },
        { property: 'og:site_name', content: '宮古議事録' },
        { property: 'og:title', content: TITLE },
        { property: 'og:description', content: DESCRIPTION },
        { property: 'og:url', content: 'https://miyako.insightlens.jp/' },
        { property: 'og:image', content: 'https://miyako.insightlens.jp/og.png' },
        { property: 'og:image:width', content: '2864' },
        { property: 'og:image:height', content: '1532' },
        { property: 'og:locale', content: 'ja_JP' },
        { name: 'twitter:card', content: 'summary_large_image' },
      ],
    },
  },
  runtimeConfig: {
    // サーバー専用（クライアントへは出さない）
    openaiApiKey: '',
    miyakoVectorStoreId: '',
    // お客様の声のメール送信（Resend）。wrangler secret put NUXT_RESEND_API_KEY
    resendApiKey: '',
  },
  nitro: {
    preset: 'cloudflare_module',
    experimental: {
      tasks: true,
    },
    scheduledTasks: {
      // wrangler.toml の [triggers] crons と同じ式にすること（片方だけ変えると動かない）
      '0 7 1 * *': ['miyako-trends'], // 毎月1日 UTC 7:00 ＝ JST 16:00
    },
  },
  devServer: {
    port: 3020,
  },
  devtools: {
    enabled: true,
    vscode: {},
  },
});
