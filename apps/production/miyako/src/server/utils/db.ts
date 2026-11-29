/** 専用の D1（miyako-db）。素の `nuxt dev` などバインディングが無い環境では null。 */
export function getDb(event: any): any {
  return event.context.cloudflare?.env?.MIYAKO_DB ?? null
}
