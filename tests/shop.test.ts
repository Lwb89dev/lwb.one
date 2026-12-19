import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkoutAction } from '../src/lib/shop.ts';

test('senza configurazione la bottega è solo vetrina', () => {
  assert.equal(checkoutAction({ btcpayUrl: '', posAppId: '' }), null);
  assert.equal(checkoutAction({ btcpayUrl: 'https://pay.example', posAppId: '' }), null);
  assert.equal(checkoutAction({ btcpayUrl: '', posAppId: 'abc' }), null);
});

test('costruisce l’URL del Point of Sale, anche sotto un sottopercorso', () => {
  assert.equal(
    checkoutAction({ btcpayUrl: 'https://pay.example', posAppId: 'abc' }),
    'https://pay.example/apps/abc/pos',
  );
  assert.equal(
    checkoutAction({ btcpayUrl: 'https://example.org/btcpay', posAppId: 'abc' }),
    'https://example.org/btcpay/apps/abc/pos',
  );
});

test('rifiuta http e URL non validi; http è ammesso solo in locale', () => {
  assert.throws(() => checkoutAction({ btcpayUrl: 'http://pay.example', posAppId: 'abc' }), /https/);
  assert.throws(() => checkoutAction({ btcpayUrl: 'pay.example', posAppId: 'abc' }));
  assert.throws(() => checkoutAction({ btcpayUrl: 'javascript:alert(1)', posAppId: 'abc' }), /https/);
  assert.equal(
    checkoutAction({ btcpayUrl: 'http://localhost:23000', posAppId: 'abc' }),
    'http://localhost:23000/apps/abc/pos',
  );
});

test('l’ID dell’app non può uscire dal suo segmento di percorso', () => {
  assert.equal(
    checkoutAction({ btcpayUrl: 'https://pay.example', posAppId: 'a/b?c' }),
    'https://pay.example/apps/a%2Fb%3Fc/pos',
  );
});

test('checkout esplicitamente disabilitato, anche con una configurazione completa', () => {
  assert.equal(checkoutAction({ btcpayUrl: 'https://pay.example', posAppId: 'abc', enabled: false }), null);
});

test('il checkout non forza Lightning: BTCPay può offrire anche Bitcoin on-chain', () => {
  const action = checkoutAction({ btcpayUrl: 'https://pay.example', posAppId: 'abc', enabled: true });
  assert.equal(action, 'https://pay.example/apps/abc/pos');
  assert.equal(new URL(action!).search, '');
});

test('rifiuta credenziali e parametri negli URL pubblici di pagamento', () => {
  for (const btcpayUrl of ['https://user:example@pay.example', 'https://pay.example?method=BTC-LN', 'https://pay.example#checkout']) {
    assert.throws(() => checkoutAction({ btcpayUrl, posAppId: 'abc' }));
  }
});
