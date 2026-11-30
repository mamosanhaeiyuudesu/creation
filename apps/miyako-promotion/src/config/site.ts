/**
 * ページ内で何度も出てくる値（リンク）をここに集約する。
 * 文言を直接書き換えずに、この値を更新すること。
 */
export const site = {
  domain: 'miyako-promotion.insightlens.jp',
  /** 紹介するサービス本体 */
  miyakoUrl: 'https://miyako.insightlens.jp',
  /** もとになっている会議録（市の公開ページ） */
  sourceUrl: 'https://www.city.miyakojima.lg.jp/gyosei/gikai/gijiroku.html',
  prototyperUrl: 'https://prototyper.insightlens.jp',
  dataVisUrl: 'https://data-vis.insightlens.jp',
} as const
