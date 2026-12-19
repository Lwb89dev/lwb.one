export interface ShopConfig {
  btcpayUrl: string;
  posAppId: string;
  enabled?: boolean;
}

/**
 * Indirizzo a cui il form "Compra" invia l'ordine, oppure null se la bottega è solo vetrina.
 * Il sito non invia mai il prezzo: lo decide BTCPay in base all'ID dell'articolo.
 */
export function checkoutAction({ btcpayUrl, posAppId, enabled }: ShopConfig): string | null {
  if (enabled === false || !btcpayUrl || !posAppId) return null;

  const base = new URL(btcpayUrl);
  const locale = base.hostname === 'localhost' || base.hostname === '127.0.0.1';
  if (base.protocol !== 'https:' && !(locale && base.protocol === 'http:')) {
    throw new Error('BTCPay must use https (http is allowed only on localhost).');
  }
  if (base.username || base.password || base.search || base.hash) {
    throw new Error('Use a public BTCPay base URL without credentials, query parameters, or fragments.');
  }

  if (!base.pathname.endsWith('/')) base.pathname += '/';
  return new URL(`apps/${encodeURIComponent(posAppId)}/pos`, base).href;
}
