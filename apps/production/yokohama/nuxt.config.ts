import { defineNuxtConfig } from 'nuxt/config';

// 手元で見せ方を確かめる試作。公開していないので noindex。デプロイの設定は持たない
export default defineNuxtConfig({
  srcDir: 'src',
  dir: { public: 'src/public' },
  serverDir: 'src/server',
  compatibilityDate: '2026-03-12',
  modules: ['@nuxtjs/tailwindcss'],
  ssr: false,
  // NUXT_OPENAI_API_KEY（.env）
  runtimeConfig: { openaiApiKey: '' },
  app: {
    head: {
      htmlAttrs: { lang: 'ja' },
      link: [{ rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' }],
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
        { name: 'robots', content: 'noindex' },
      ],
    },
  },
  devServer: { port: 3022 },
});
