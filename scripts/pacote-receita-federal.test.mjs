// Fiscal da /pacote-receita-federal (compra direta do Fluente em FGV + Jurisprudência Descomplicada).
// Só lê arquivos do repositório: sem rede e sem navegador.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const html = readFileSync(join(raiz, 'pacote-receita-federal.html'), 'utf8').replace(/\r\n/g, '\n');
const semEstilo = html.replace(/<style>[\s\S]*?<\/style>/g, '').replace(/<!--[\s\S]*?-->/g, '');
const texto = semEstilo.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<[^>]+>/g, ' ');

test('é página de compra: nada da live, do grupo nem do formulário', () => {
  for (const termo of [/\blives?\b/i, /ao vivo/i, /\bgrupo\b/i, /23\/12/, /gravação/i, /inscreva/i]) assert.doesNotMatch(texto, termo, `achou ${termo}`);
  for (const termo of [/chat\.whatsapp\.com/, /script\.google\.com/, /<form\b/, /lead_capturado/, /data-so=/]) assert.doesNotMatch(semEstilo, termo, `achou ${termo}`);
});

test('não fala de desconto, cupom nem carrinho, e não traz resto de homologação', () => {
  for (const termo of [/cupom/i, /desconto/i, /carrinho/i, /homolog/i, /\bmock\b/i, /a aprovar/i, /na revisão/i]) assert.doesNotMatch(semEstilo, termo, `achou ${termo}`);
});

test('RECEITA FEDERAL por extenso no título e um só h1', () => {
  const h1 = semEstilo.match(/<h1[\s>][\s\S]*?<\/h1>/g) || [];
  assert.equal(h1.length, 1);
  assert.match(h1[0], /RECEITA FEDERAL/);
});

test('uma oferta, um checkout, e cada botão com a sua posição', () => {
  const links = [...semEstilo.matchAll(/href="(https:\/\/pay\.kiwify\.com\.br\/[^"]+)"/g)].map(m => new URL(m[1].replaceAll('&amp;', '&')));
  assert.deepEqual([...new Set(links.map(u => u.pathname))], ['/OQNM9IA']);
  assert.deepEqual([...new Set(links.map(u => u.searchParams.get('utm_campaign')))], ['pacote-receita-federal']);
  assert.deepEqual(links.map(u => u.searchParams.get('utm_content')).sort(),
    ['lp-barra', 'lp-depoimentos', 'lp-final', 'lp-menu', 'lp-pacote', 'lp-passos', 'lp-topo']);
  assert.match(texto, /R\$ 497,00/);
  assert.match(texto, /R\$ 51,40/);
});

test('diz o prazo de acesso, a garantia e que o resto do curso abre 7 dias depois', () => {
  assert.match(texto, /6 meses de acesso/);
  assert.match(texto, /Garantia de 7 dias/);
  assert.match(texto, /módulos 2 a 5 abrem 7 dias depois da compra/);
});

test('as fotos dos professores têm medidas e carregam junto com a página (a do professor não aparecia)', () => {
  for (const f of ['prof', 'thiago']) {
    const tag = semEstilo.match(new RegExp(`<img[^>]*/${f}\\.webp"[^>]*>`));
    assert.ok(tag, `falta a foto ${f}`);
    assert.match(tag[0], /width="\d+" height="\d+"/, f);
    assert.doesNotMatch(tag[0], /loading="lazy"/, `${f}: a foto tem de carregar junto com a página`);
  }
});

test('GTM e origem.js entram uma vez só', () => {
  assert.equal((html.match(/googletagmanager\.com\/gtm\.js/g) || []).length, 1);
  assert.equal((html.match(/<script src="assets\/origem\.js\?v=\d+" defer><\/script>/g) || []).length, 1);
});

test('toda imagem citada existe no repositório', () => {
  const citadas = new Set([...html.matchAll(/assets\/[\w/.-]+\.(?:webp|jpg|png)/g)].map(m => m[0]));
  for (const p of ['fc', 'jd']) for (const d of ['d', 'm']) for (let i = 0; i < 5; i++) citadas.add(`assets/live-receita/du-${p}-${d}-${i}.webp`);
  citadas.add('assets/live-receita/rt-d-sim.webp'); citadas.add('assets/live-receita/rt-m-sim.webp');
  assert.ok(citadas.size > 40);
  const fora = [...semEstilo.matchAll(/(?:src|srcset)="([^"]+)"/g)].map(m => m[1]).filter(u => !/^(?:assets\/|https:\/\/)/.test(u));
  assert.deepEqual(fora, [], 'imagem fora da pasta assets');
  for (const c of citadas) assert.ok(existsSync(join(raiz, c)), `falta ${c}`);
});

test('os depoimentos em vídeo são os da /receita-federal', () => {
  const venda = readFileSync(join(raiz, 'receita-federal.html'), 'utf8');
  const ids = [...semEstilo.matchAll(/data-panda="([0-9a-f-]{36})"/g)].map(m => m[1]);
  assert.equal(ids.length, 5);
  for (const id of ids) assert.ok(venda.includes(`data-panda="${id}"`), `vídeo ${id} não está na /receita-federal`);
});
