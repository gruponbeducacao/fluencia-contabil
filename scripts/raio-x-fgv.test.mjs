import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';

/* Raio-X FGV (/raio-x-fgv): página fixa e ABERTA do PDF da Operação Receita. O endereço dela fica na
   descrição do grupo do WhatsApp, porque quem entra depois não vê as mensagens antigas. O PDF e o grupo
   vêm de assets/receita-federal/operacao/config.js, o mesmo da /receita-federal e do obrigado. */
const raiz = new URL('../', import.meta.url);
const ler = (arq) => readFileSync(new URL(arq, raiz), 'utf8');
const pagina = ler('raio-x-fgv.html');
const captacao = ler('receita-federal.html');
const obrigado = ler('receita-federal-obrigado.html');
const window = {};
vm.runInContext(ler('assets/receita-federal/operacao/config.js'), vm.createContext({ window }));
const C = window.__OR;
const versao = (html) => (html.match(/operacao\/config\.js\?v=([\w.-]+)/) || [])[1];

test('as três páginas carregam a MESMA versão do config.js', () => {
  assert.ok(versao(pagina), 'raio-x-fgv.html carrega o config.js com ?v=');
  assert.equal(versao(captacao), versao(pagina), 'receita-federal.html');
  assert.equal(versao(obrigado), versao(pagina), 'receita-federal-obrigado.html');
});

test('RAIO_X_URL: vazio ou um PDF que existe no repositório', () => {
  if (C.RAIO_X_URL === '') return;
  assert.match(C.RAIO_X_URL, /^(https:\/\/|\/|assets\/)\S+\.pdf(\?\S*)?$/, 'o mesmo formato que as páginas aceitam');
  const local = C.RAIO_X_URL.replace(/^https:\/\/fluenciacontabil\.com\.br\//, '').replace(/^\//, '').replace(/\?.*$/, '');
  if (!/^https:/.test(local)) assert.ok(existsSync(new URL(local, raiz)), `${local} está no repositório`);
});

test('a página é aberta: baixa sem cadastro, mede o download e não é indexada', () => {
  assert.doesNotMatch(pagina, /<form\b/i, 'sem formulário: o cadastro fica na /receita-federal');
  assert.match(pagina, /event: 'raio_x_download', origem: 'raio_x_pagina'/);
  assert.match(pagina, /event: 'grupo_vip_click', origem: 'raio_x_pagina'/);
  assert.match(pagina, /<meta name="robots" content="noindex, nofollow">/);
  assert.doesNotMatch(pagina, /fbq\(/, 'nada de fbq direto na página: a Meta lê pelo GTM');
});

test('sem PDF a página avisa que sai em breve, e o botão do grupo só aparece com o convite válido', () => {
  assert.match(pagina, /id="baixar"[^>]*hidden/);
  assert.match(pagina, /id="breve"[^>]*hidden/);
  assert.match(pagina, /id="grupo"[^>]*hidden/);
  assert.match(pagina, /if \(RAIOX_OK\) \{[^}]*hidden = false[^}]*\}\s*else el\('breve'\)\.hidden = false;/);
});

test('NUMEROS: a data do CSS e os números escritos no HTML batem com o config.js', () => {
  const N = C.NUMEROS;
  const css = ler('assets/receita-federal/operacao/pagina.css');
  assert.match(css, new RegExp(`Fonte: banco da Fluência, ${N.data.replace(/\//g, '\/')}`), 'o rodapé do card do banco (pagina.css) tem a data de NUMEROS.data');
  for (const m of captacao.matchAll(/data-n="(\w+)"[^>]*>([^<]+)</g)) {
    const v = N[m[1]];
    if (v == null) continue;
    const esperado = typeof v === 'number' ? v.toLocaleString('pt-BR') : String(v);
    assert.equal(m[2].trim(), esperado, `receita-federal.html: data-n="${m[1]}" escrito ${m[2]} (sem JS) e ${esperado} no config.js`);
  }
});

/* /raio-x-fgv-baixar: a mesma página para quem JÁ ESTÁ no grupo (descrição e mensagens do grupo), sem o convite. */
const baixar = ler('raio-x-fgv-baixar.html');

test('raio-x-fgv-baixar: sem convite para o grupo, mesmo config.js e download medido à parte', () => {
  assert.doesNotMatch(baixar, /chat\.whatsapp\.com|GRUPO_URL|grupo_vip_click|id="grupo"|Entrar no grupo/, 'nenhum convite para o grupo');
  assert.equal(versao(baixar), versao(pagina), 'mesma versão do config.js da /raio-x-fgv');
  assert.match(baixar, /event: 'raio_x_download', origem: 'raio_x_grupo'/);
  assert.match(baixar, /<meta name="robots" content="noindex, nofollow">/);
  assert.match(baixar, /<link rel="canonical" href="https:\/\/fluenciacontabil\.com\.br\/raio-x-fgv-baixar">/);
  assert.doesNotMatch(baixar, /<form\b/i);
  assert.doesNotMatch(baixar, /fbq\(/);
  assert.match(baixar, /if \(RAIOX_OK\) \{[^}]*hidden = false[^}]*\}\s*else el\('breve'\)\.hidden = false;/);
});
