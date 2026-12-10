import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';

/* Operação Receita (/receita-federal): o estado da página sai só da data, no navegador
   (window.__rfb, no <head> da receita-federal.html), com os valores de
   assets/receita-federal/operacao/config.js. Captação até 09/12/2026 20h, ao vivo até 23h,
   e depois venda SÓ com VENDA_LIBERADA = true; sem ela, "espera". */
const raiz = new URL('../', import.meta.url);
const ler = (arq) => readFileSync(new URL(arq, raiz), 'utf8');
const ms = (iso) => Date.parse(iso);
const html = ler('receita-federal.html');
const obrigado = ler('receita-federal-obrigado.html');
const config = ler('assets/receita-federal/operacao/config.js');

function scriptCom(fonte, marca) {
  const s = [...fonte.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)]
    .map((m) => m[1]).filter((x) => x.includes(marca));
  assert.equal(s.length, 1, `um script com ${marca}`);
  return s[0];
}

function carregar(busca = '') {
  const window = {};
  const ctx = vm.createContext({ window, location: new URL('https://fluenciacontabil.com.br/receita-federal' + busca),
    URLSearchParams, Date, document: { documentElement: { setAttribute() {} } } });
  vm.runInContext(config, ctx);
  vm.runInContext(scriptCom(html, 'window.__rfb='), ctx);
  return window;
}

test('/receita-federal: captação até a live de 09/12, ao vivo até 23h, depois venda só se liberada', () => {
  const { __rfb: R } = carregar();
  const casos = [
    ['2026-11-28T10:00:00-03:00', false, null],
    ['2026-12-09T19:59:59-03:00', true, null],
    ['2026-12-09T20:00:00-03:00', false, 'ao-vivo'],
    ['2026-12-09T22:59:59-03:00', true, 'ao-vivo'],
    ['2026-12-09T23:00:00-03:00', false, 'espera'],
    ['2026-12-09T23:00:00-03:00', true, 'venda'],
    ['2027-01-15T10:00:00-03:00', false, 'espera'],
  ];
  for (const [quando, venda, esperado] of casos) assert.equal(R.estadoEm(ms(quando), venda), esperado, `${quando} venda=${venda}`);
});

test('config: a venda está liberada (OK do Vinícius em 10/12/2026) e o grupo, quando preenchido, é um convite do WhatsApp', () => {
  const { __OR: C } = carregar();
  assert.equal(C.VENDA_LIBERADA, true, 'liberada por ele em 10/12/2026; voltar a false só com ordem dele');
  assert.ok(C.GRUPO_URL === '' || /^https:\/\/chat\.whatsapp\.com\/[A-Za-z0-9]+$/.test(C.GRUPO_URL));
  assert.equal(C.LIVE, '2026-12-09T20:00:00-03:00');
});

test('?estado= força o estado para homologar, e só os conhecidos', () => {
  assert.equal(carregar('?estado=venda').__rfb.estado(), 'venda');
  assert.equal(carregar('?estado=ao-vivo').__rfb.estado(), 'ao-vivo');
  assert.equal(carregar('?estado=qualquer').__rfb.estado(), carregar().__rfb.estadoEm(Date.now(), !!carregar().__OR.VENDA_LIBERADA));
});

test('captura: origem aula_*_whatsapp (Config Aulas), Lead pelo GTM e nada de fbq na página', () => {
  assert.match(html, /ORIGEM_COM_WHATSAPP = 'aula_operacao_receita_2026_whatsapp'/);
  assert.match(html, /event:'lead_capturado'/);
  assert.doesNotMatch(html, /fbq\(/);
  assert.match(html, /location\.href = 'receita-federal-obrigado'/);
});

test('as duas páginas leem a mesma config, com o mesmo cache-buster', () => {
  const v = (f) => (f.match(/operacao\/config\.js\?v=(\d+)/) || [])[1];
  assert.ok(v(html), 'config na página');
  assert.equal(v(html), v(obrigado));
});

test('nome de marca e do órgão não quebram de linha nos títulos', () => {
  for (const fonte of [html, obrigado]) {
    for (const m of fonte.matchAll(/<h1[^>]*>([\s\S]*?)<\/h1>/g)) {
      if (/Receita Federal/.test(m[1])) assert.match(m[1], /<span class="nw">Receita Federal/, m[1]);
    }
  }
});

test('venda: a parcela vem do checkout (sem marcador) antes de liberar; com a jD, só com checkout próprio', () => {
  const { __OR: C } = carregar();
  const marcador = (v) => /\{\{/.test(String(v));
  if (C.VENDA_LIBERADA) {
    assert.ok(!marcador(C.PARCELA_437) && !marcador(C.TOTAL_12X_437), 'PARCELA_437 e TOTAL_12X_437 lidos no checkout');
  }
  if (C.VENDA_LIBERADA && C.OFERTA_JD) {
    assert.match(C.CHECKOUT_URL_JD, /^https:\/\/pay\.kiwify\.com\.br\/[A-Za-z0-9]+$/, 'checkout próprio da oferta de R$ 497');
    assert.ok(!marcador(C.PARCELA_497) && !marcador(C.TOTAL_12X_497), 'PARCELA_497 e TOTAL_12X_497 lidos no checkout');
  }
});

test('venda: sem preço, prazo ou promessa antigos (preços de 30/11/2026: R$ 437 e R$ 497)', () => {
  const funil = ler('receita-federal-2026.html').replace(/<script type="application\/json" id="dados-funil">[\s\S]*?<\/script>/, '');
  for (const [nome, fonte] of [['página', html], ['funil', funil], ['config', config]]) {
    for (const velho of [/R\$ ?297/, /R\$ ?337/, /R\$ ?397/, /PARCELA_337|PARCELA_397|TOTAL_12X_337|TOTAL_12X_397/, /30,72/, /31\/07\/2027/, /até a prova</, /montado sobre o edital de 2022/]) {
      assert.doesNotMatch(fonte, velho, `${nome}: ${velho}`);
    }
  }
  assert.match(html, /R\$ 437,00/); assert.match(html, /R\$ 497,00/);
});

test('página e funil: sem número de questões, sem Auditoria e sem discursiva (ordens de 29/11/2026)', () => {
  const funil = ler('receita-federal-2026.html').replace(/<script type="application\/json" id="dados-funil">[\s\S]*?<\/script>/, '');
  for (const [nome, fonte] of [['página', html], ['funil', funil]]) {
    assert.doesNotMatch(fonte, /365 quest|24 listas|390 quest/, `${nome}: número de questões das listas`);
    assert.doesNotMatch(fonte, /Auditoria/, `${nome}: Auditoria`);
    assert.doesNotMatch(fonte, /discursiva/i, `${nome}: discursiva`);
  }
});

test('nenhum marcador {{…}} vai ao ar na página, no funil ou no config', () => {
  const funil = ler('receita-federal-2026.html');
  for (const [nome, fonte] of [['página', html], ['funil', funil], ['config', config], ['obrigado', obrigado]]) {
    assert.doesNotMatch(fonte, /\{\{/, `${nome}: marcador {{…}}`);
  }
});

test('funil pronto mas escondido: sem link na página e com noindex', () => {
  const { __OR: C } = carregar();
  assert.equal(C.FUNIL_URL, '', 'FUNIL_URL vazio até a ordem dele');
  assert.match(ler('receita-federal-2026.html'), /<meta name="robots" content="noindex, nofollow">/);
});

test('funil: os vídeos dos alunos são os mesmos da /receita-federal (id da Panda, aluno e legenda)', () => {
  const funil = ler('receita-federal-2026.html');
  const figs = (fonte) => [...fonte.matchAll(/<figure class="dv"[\s\S]*?<\/figure>/g)].map((m) => m[0].replace(/\s+/g, ' '));
  const pag = figs(html), fun = figs(funil);
  assert.equal(pag.length, 5, 'cinco vídeos na página');
  assert.deepEqual(fun, pag, 'funil com os mesmos vídeos, na mesma ordem');
  assert.match(funil, /assets\/depo-video\.css\?v=/); assert.match(funil, /assets\/depo-video\.js\?v=/);
});
