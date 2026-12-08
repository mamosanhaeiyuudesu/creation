<script setup lang="ts">
useHead({
  link: [
    { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
    { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' },
    { rel: 'stylesheet', href: 'https://fonts.googleapis.com/css2?family=Noto+Sans+JP:wght@400;500;700&display=swap' },
  ],
})
</script>

<template>
  <div class="flex flex-col h-screen yokohama-app">
    <main class="flex-1 min-w-0 overflow-y-auto overflow-x-hidden">
      <slot />
    </main>
  </div>
</template>

<style>
/*
 * 見た目はキキガキ本番版（apps/production/kikigaki/src/assets/css/kikigaki.css）に合わせている。
 * 白い面＋青（#1d6fd6）を基調にし、オレンジは目立たせたい1か所（新しく出てきた話題・選んだ語）だけに使う。
 */
html {
  overflow-x: hidden;
}
.yokohama-app {
  color: #1f2a37;
  background: #f1f6fc;
  font-family: 'Noto Sans JP', 'Hiragino Sans', system-ui, sans-serif;
  -webkit-font-smoothing: antialiased;
}
/* 数字の桁がそろうように、等幅の代わりに等幅数字にする */
.yokohama-app .font-mono {
  font-family: inherit;
  font-variant-numeric: tabular-nums;
}
.yokohama-app :focus-visible {
  outline: 2px solid #1d6fd6;
  outline-offset: 2px;
}
</style>
