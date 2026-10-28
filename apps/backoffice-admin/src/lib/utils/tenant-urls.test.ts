import assert from 'node:assert/strict';
import {
  isLocalEnvironment,
  getTenantStoreUrl,
  getTenantAdminUrl,
  getTenantAllUrls,
} from './tenant-urls';

console.info('--- Testando Tenant URLs: isLocalEnvironment ---');

// 1. Hostnames locais devem ser reconhecidos como ambiente local
assert.equal(isLocalEnvironment('localhost'), true);
assert.equal(isLocalEnvironment('127.0.0.1'), true);
assert.equal(isLocalEnvironment('::1'), true);
assert.equal(isLocalEnvironment('bella-napoli.localhost'), true);
assert.equal(isLocalEnvironment('localhost:3002'), true);
assert.equal(isLocalEnvironment('pizzaria.local'), true);

// 2. Hostnames públicos/produção não devem ser reconhecidos como local
assert.equal(isLocalEnvironment('pizzaria-backoffice-admin.vercel.app'), false);
assert.equal(isLocalEnvironment('forneria-napoletana.vercel.app'), false);
assert.equal(isLocalEnvironment('admin.minhapizzaria.com.br'), false);

console.info('✅ Detecção de ambiente isLocalEnvironment passou!');

console.info('--- Testando getTenantStoreUrl ---');

// 3. Vitrine da Loja no ambiente local
assert.equal(
  getTenantStoreUrl('bella-napoli', { hostname: 'localhost' }),
  'http://bella-napoli.localhost:3000',
);
assert.equal(
  getTenantStoreUrl('bella-napoli', { hostname: 'localhost', port: 3005 }),
  'http://bella-napoli.localhost:3005',
);
assert.equal(
  getTenantStoreUrl('BELLA-NAPOLI', { forceEnv: 'local' }),
  'http://bella-napoli.localhost:3000',
);

// 4. Vitrine da Loja no ambiente de produção / Vercel
assert.equal(
  getTenantStoreUrl('bella-napoli', { hostname: 'pizzaria-backoffice-admin.vercel.app' }),
  'https://bella-napoli.vercel.app',
);
assert.equal(
  getTenantStoreUrl('forneria-napoletana', { forceEnv: 'production' }),
  'https://forneria-napoletana.vercel.app',
);

console.info('✅ Geração de URLs getTenantStoreUrl passou!');

console.info('--- Testando getTenantAdminUrl ---');

// 5. Painel Admin / KDS no ambiente local
assert.equal(
  getTenantAdminUrl('bella-napoli', { hostname: 'localhost' }),
  'http://bella-napoli.localhost:3001',
);
assert.equal(
  getTenantAdminUrl('bella-napoli', { forceEnv: 'local' }),
  'http://bella-napoli.localhost:3001',
);

// 6. Painel Admin / KDS no ambiente de produção / Vercel (com sufixo operacional -gestao)
assert.equal(
  getTenantAdminUrl('bella-napoli', { hostname: 'pizzaria-backoffice-admin.vercel.app' }),
  'https://bella-napoli-gestao.vercel.app',
);
assert.equal(
  getTenantAdminUrl('forneria-napoletana', { forceEnv: 'production' }),
  'https://forneria-napoletana-gestao.vercel.app',
);

console.info('✅ Geração de URLs getTenantAdminUrl passou!');

console.info('--- Testando getTenantAllUrls Bundle ---');

// 7. Bundle consolidado em ambiente Vercel
const prodBundle = getTenantAllUrls('bella-napoli', 'pizzaria-backoffice-admin.vercel.app');
assert.equal(prodBundle.environment, 'production');
assert.equal(prodBundle.isLocal, false);
assert.equal(prodBundle.storeUrl, 'https://bella-napoli.vercel.app');
assert.equal(prodBundle.adminUrl, 'https://bella-napoli-gestao.vercel.app');
assert.equal(prodBundle.localStoreUrl, 'http://bella-napoli.localhost:3000');
assert.equal(prodBundle.localAdminUrl, 'http://bella-napoli.localhost:3001');
assert.equal(prodBundle.productionStoreUrl, 'https://bella-napoli.vercel.app');
assert.equal(prodBundle.productionAdminUrl, 'https://bella-napoli-gestao.vercel.app');

// 8. Bundle consolidado em ambiente localhost
const localBundle = getTenantAllUrls('bella-napoli', 'localhost:3002');
assert.equal(localBundle.environment, 'local');
assert.equal(localBundle.isLocal, true);
assert.equal(localBundle.storeUrl, 'http://bella-napoli.localhost:3000');
assert.equal(localBundle.adminUrl, 'http://bella-napoli.localhost:3001');

console.info('--- Testando Custom URLs personalizadas ---');

// 9. Custom URLs em ambiente de produção
const customBundle = getTenantAllUrls(
  'bella-napoli',
  'pizzaria-backoffice-admin.vercel.app',
  'https://pizzaria-web-client.vercel.app/?tenant=bella-napoli',
  'https://pizzaria-web-gestao.vercel.app/?tenant=bella-napoli',
);
assert.equal(customBundle.hasCustomUrls, true);
assert.equal(customBundle.storeUrl, 'https://pizzaria-web-client.vercel.app/?tenant=bella-napoli');
assert.equal(customBundle.adminUrl, 'https://pizzaria-web-gestao.vercel.app/?tenant=bella-napoli');
assert.equal(
  customBundle.productionStoreUrl,
  'https://pizzaria-web-client.vercel.app/?tenant=bella-napoli',
);
assert.equal(
  customBundle.productionAdminUrl,
  'https://pizzaria-web-gestao.vercel.app/?tenant=bella-napoli',
);
assert.equal(customBundle.localStoreUrl, 'http://bella-napoli.localhost:3000');
assert.equal(customBundle.localAdminUrl, 'http://bella-napoli.localhost:3001');

console.info('✅ Custom URLs personalizadas passaram com sucesso!');
console.info('✅ Pacote getTenantAllUrls passou em todos os testes!');
console.info('🎉 Todos os testes de tenant-urls foram concluídos com sucesso!');
