import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const raiz = new URL('../', import.meta.url);
const fonte = fs.readFileSync(new URL('assets/ab-receita-funil.js', raiz), 'utf8');

const SITE = 'https://fluenciacontabil.com.br';
const QUIZ = SITE + '/receita-federal-2026.html';
const DEPOIS = Date.UTC(2026, 11, 12, 15, 0, 0);   // 12/12/2026: teste aberto
const ANTES = Date.UTC(2026, 11, 9, 22, 0, 0);     // 09/12/2026, 19h de Brasília: ainda é captação
const PAGO = '?utm_source=meta&utm_medium=cpc&utm_campaign=fluente-fgv-perpetuo&src=fv-e5&fbclid=abc';
const CHAVE = 'fc_ab_receita_funil';

function roda({ path = '/receita-federal', search = '', hash = '', storage = {}, sessao = {}, sorteio = 0.1,
                semStorage = false, agora = DEPOIS, fonteUsada = fonte }) {
  const dados = { ...storage };
  const redirecionou = [];
  const trocou = [];
  const dataLayer = [];
  const quebra = { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); } };
  const window = {
    location: { pathname: path, search, hash, origin: SITE, replace: (u) => redirecionou.push(u) },
    localStorage: semStorage ? quebra : { getItem: (k) => (k in dados ? dados[k] : null), setItem: (k, v) => { dados[k] = v; } },
    sessionStorage: semStorage ? quebra : { getItem: (k) => (k in sessao ? sessao[k] : null) },
    history: { replaceState: (a, b, u) => trocou.push(u) },
    dataLayer,
  };
  const Math2 = Object.create(Math); Math2.random = () => sorteio;
  class Date2 extends Date { static now() { return agora; } }
  vm.runInNewContext(fonteUsada, { window, URLSearchParams, JSON, Date: Date2, Math: Math2 });
  return { window, redirecionou, trocou, dataLayer, dados };
}

const guardado = (v, t = DEPOIS) => ({ [CHAVE]: JSON.stringify({ v, t }) });

test('orgânico, e-mail e direto não entram no teste', () => {
  for (const search of ['', '?utm_source=email&utm_medium=email&utm_campaign=or2026-oferta']) {
    const r = roda({ search });
    assert.equal(r.redirecionou.length + r.dataLayer.length + r.trocou.length, 0);
    assert.deepEqual(Object.keys(r.dados), []);
  }
});

test('antes de 10/12 ninguém é sorteado, nem o tráfego pago da captação', () => {
  const r = roda({ search: PAGO, agora: ANTES });
  assert.equal(r.redirecionou.length + r.dataLayer.length + r.trocou.length, 0);
  assert.deepEqual(Object.keys(r.dados), []);
  assert.equal(roda({ path: '/receita-federal-2026.html', search: PAGO, agora: ANTES, storage: guardado('quiz', ANTES) }).dataLayer.length, 0);
});

test('pago sorteado para o funil redireciona com a query, o sck e sem a âncora', () => {
  const r = roda({ search: PAGO, hash: '#oferta', sorteio: 0.1 });
  assert.deepEqual(r.redirecionou, [QUIZ + PAGO + '&sck=abf-quiz']);
  assert.equal(JSON.parse(r.dados[CHAVE]).v, 'quiz');
  assert.equal(r.dataLayer.length, 0);
});

test('pago sorteado para a página fica, ganha o sck e emite o evento', () => {
  const r = roda({ search: PAGO, hash: '#oferta', sorteio: 0.9 });
  assert.equal(r.redirecionou.length, 0);
  assert.deepEqual(r.trocou, ['/receita-federal' + PAGO + '&sck=abf-lp#oferta']);
  assert.equal(r.dataLayer[0].event, 'ab_atribuido');
  assert.equal(r.dataLayer[0].ab_teste, 'receita_funil');
  assert.equal(r.dataLayer[0].ab_variante, 'lp');
  assert.equal(r.dataLayer[0].ab_pct_quiz, 50);
});

test('a divisão publicada é 50/50', () => {
  assert.match(fonte, /pctQuiz: 50/);
  assert.equal(roda({ search: PAGO, sorteio: 0.499 }).redirecionou.length, 1);
  assert.equal(roda({ search: PAGO, sorteio: 0.5 }).redirecionou.length, 0);
});

test('a versão sorteada é a mesma na volta pelo anúncio', () => {
  assert.equal(roda({ search: PAGO, sorteio: 0.1, storage: guardado('lp') }).redirecionou.length, 0);
  assert.equal(roda({ search: PAGO, sorteio: 0.9, storage: guardado('quiz') }).redirecionou.length, 1);
});

test('atribuição com mais de 30 dias é sorteada de novo', () => {
  const velho = guardado('lp', DEPOIS - 31 * 86400000);
  assert.equal(roda({ search: PAGO, sorteio: 0.1, storage: velho }).redirecionou.length, 1);
});

test('quem foi sorteado e volta sem anúncio fica na página, com a versão no sck', () => {
  const email = '?utm_source=email&utm_medium=email&utm_campaign=or2026-oferta';
  const r = roda({ search: email, storage: guardado('quiz') });
  assert.equal(r.redirecionou.length, 0);
  assert.deepEqual(r.trocou, ['/receita-federal' + email + '&sck=abf-quiz']);
  assert.equal(r.dataLayer[0].ab_variante, 'quiz');
  const direto = roda({ search: '', storage: guardado('lp') });
  assert.deepEqual(direto.trocou, ['/receita-federal?sck=abf-lp']);
});

test('sck sozinho não entra por cima da origem que a sessão já guarda', () => {
  const sessao = { fc_origem: JSON.stringify({ utm_source: 'meta', utm_medium: 'cpc', sck: 'abf-lp' }) };
  const r = roda({ search: '', storage: guardado('lp'), sessao });
  assert.equal(r.trocou.length, 0);
  assert.equal(r.dataLayer[0].ab_variante, 'lp');
});

test('um sck que já veio na URL não é trocado', () => {
  const r = roda({ search: PAGO + '&sck=parceiro', sorteio: 0.9 });
  assert.equal(r.trocou.length, 0);
  const q = roda({ search: PAGO + '&sck=parceiro', sorteio: 0.1 });
  assert.deepEqual(q.redirecionou, [QUIZ + PAGO + '&sck=parceiro']);
});

test('o funil emite o evento só para quem veio do sorteio', () => {
  const r = roda({ path: '/receita-federal-2026.html', search: PAGO + '&sck=abf-quiz', storage: guardado('quiz') });
  assert.equal(r.dataLayer[0].ab_variante, 'quiz');
  assert.equal(r.redirecionou.length + r.trocou.length, 0);
  assert.equal(roda({ path: '/receita-federal-2026.html', search: PAGO }).dataLayer.length, 0);
});

test('?ab= força a versão, sem gravar, sem evento e sem sck, mesmo antes do início', () => {
  for (const agora of [ANTES, DEPOIS]) {
    const q = roda({ search: '?ab=quiz', agora });
    assert.deepEqual(q.redirecionou, [QUIZ + '?ab=quiz']);
    assert.deepEqual(Object.keys(q.dados), []);
    const a = roda({ search: '?ab=lp&utm_medium=cpc', sorteio: 0.1, agora });
    assert.equal(a.redirecionou.length + a.dataLayer.length + a.trocou.length, 0);
    assert.equal(a.window.FC_AB.forcado, true);
    const noFunil = roda({ path: '/receita-federal-2026.html', search: '?ab=quiz', agora });
    assert.equal(noFunil.dataLayer.length + noFunil.trocou.length, 0);
  }
});

test('sem storage não quebra a página', () => {
  const r = roda({ search: PAGO, sorteio: 0.9, semStorage: true });
  assert.equal(r.redirecionou.length, 0);
  assert.equal(r.dataLayer[0].ab_variante, 'lp');
});

test('em outra página o script não faz nada', () => {
  for (const path of ['/cursos.html', '/receita-federal-obrigado', '/raio-x-fgv', '/receita-federal-2026-x.html']) {
    const r = roda({ path, search: PAGO });
    assert.equal(r.redirecionou.length + r.dataLayer.length + r.trocou.length, 0);
  }
});

test('o kill switch (ativo: false) para o sorteio e o redirecionamento', () => {
  assert.match(fonte, /ativo: true/);
  const desligado = fonte.replace('ativo: true', 'ativo: false');
  const r = roda({ search: PAGO, sorteio: 0.1, storage: guardado('quiz'), fonteUsada: desligado });
  assert.equal(r.redirecionou.length + r.dataLayer.length + r.trocou.length, 0);
});

test('as duas páginas carregam o script antes do GTM', () => {
  for (const arq of ['receita-federal.html', 'receita-federal-2026.html']) {
    const html = fs.readFileSync(new URL(arq, raiz), 'utf8');
    const tag = html.indexOf('<script src="assets/ab-receita-funil.js?v=');
    assert.ok(tag > 0, arq + ' não carrega assets/ab-receita-funil.js');
    assert.ok(tag < html.indexOf('googletagmanager.com/gtm.js'), arq + ': o script tem de vir antes do GTM');
  }
});

test('o funil segue fora do Google e a página de venda não aponta para ele durante o teste', () => {
  const funil = fs.readFileSync(new URL('receita-federal-2026.html', raiz), 'utf8');
  assert.match(funil, /<meta name="robots" content="noindex, nofollow">/);
  const config = fs.readFileSync(new URL('assets/receita-federal/operacao/config.js', raiz), 'utf8');
  assert.match(config, /FUNIL_URL: ''/);
});
