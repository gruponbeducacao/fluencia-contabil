import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';

const fonte = readFileSync(new URL('./apps-script-directs.gs', import.meta.url), 'utf8');
const AGORA = Date.parse('2027-01-20T12:00:00Z');
const ha = (dias) => new Date(AGORA - dias * 86400000);

function planilha(linhas) {
  const gatilhos = [], abas = linhas ? { Directs: linhas } : {};
  const aba = (dados) => ({
    getLastRow: () => dados.length, getMaxRows: () => dados.length,
    appendRow: (l) => dados.push(l), setFrozenRows() {}, insertRowAfter() {},
    getRange: (l, c, n, m) => ({ getValues: () => dados.slice(l - 1, l - 1 + n).map((r) => r.slice(c - 1, c - 1 + m)) }),
    deleteRows: (l, n) => dados.splice(l - 1, n),
  });
  const ss = {
    getSheets: () => Object.keys(abas),
    getSheetByName: (n) => (abas[n] ? aba(abas[n]) : null),
    insertSheet: (n) => aba((abas[n] = [])),
  };
  const ctx = vm.createContext({
    Date: class extends Date { constructor(...a) { super(...(a.length ? a : [AGORA])); } static now() { return AGORA; } static [Symbol.hasInstance](v) { return Object.prototype.toString.call(v) === '[object Date]'; } },
    Logger: { log() {} }, jsonResponse: (r) => r,
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    SpreadsheetApp: { getActiveSpreadsheet: () => ss },
    ScriptApp: {
      getProjectTriggers: () => gatilhos,
      newTrigger: (f) => ({ timeBased() { return this; }, everyDays() { return this; }, atHour() { return this; }, create() { gatilhos.push({ getHandlerFunction: () => f }); } }),
    },
  });
  vm.runInContext(fonte, ctx);
  return { ctx, gatilhos, abas };
}
const mandar = (ctx, p) => ({ ...ctx.registrarDirect_({ origem: 'instagram_direct', ...p }) });

test('só o direct do Instagram toma o desvio', () => {
  const { ctx } = planilha();
  assert.equal(ctx.ehDirectDoInstagram_({ origem: ' Instagram_Direct ' }), true);
  for (const p of [{}, null, { origem: 'newsletter' }, { origem: 'lives_form' }]) assert.equal(ctx.ehDirectDoInstagram_(p), false);
});

test('lê o corpo em JSON; corpo torto vira nada, sem erro', () => {
  const { ctx } = planilha();
  const ler = (contents) => ({ ...ctx.corpoDoDirect_({ postData: { contents } }) });
  assert.deepEqual(ler('{"email":"a+b@example.invalid"}'), { email: 'a+b@example.invalid' });
  for (const torto of ['', 'null', '{"email":', 'email=a']) assert.deepEqual(ler(torto), {});
  assert.deepEqual({ ...ctx.corpoDoDirect_({}) }, {});
});

test('grava data, e-mail, conta e gesto, e nada do que veio a mais', () => {
  const { ctx, abas } = planilha();
  assert.equal(mandar(ctx, { email: ' Pessoa@Example.invalid ', instagram: '@Pessoa.10', gesto: 'story', texto: 'segredo' }).ok, true);
  assert.equal(mandar(ctx, { email: '{{email}}', instagram: '10.2025' }).ok, true);
  assert.deepEqual(abas.Directs.map((l) => [...l].slice(1)), [
    ['E-mail', 'Instagram', 'Gesto'],
    ['pessoa@example.invalid', "'pessoa.10", 'story'],
    ['', "'10.2025", 'direct'],
  ]);
});

test('sem saber quem é, ou com fórmula no lugar do nome, não grava', () => {
  const { ctx, abas } = planilha();
  for (const p of [{}, { email: '=HYPERLINK("x")', instagram: '=1+1' }, { email: '+a@b.c' }, { email: 'a b@c.d' }, { instagram: 'x'.repeat(31) }])
    assert.equal(mandar(ctx, p).ok, false, JSON.stringify(p));
  assert.equal(abas.Directs, undefined);
});

test('a limpeza apaga as linhas com mais de 7 dias, e só elas', () => {
  const { ctx, abas } = planilha([['Data'], [ha(9)], ['texto'], [ha(8)], [ha(6)], [ha(1)]]);
  assert.equal(ctx.limparDirectsAntigos(), 3);
  assert.deepEqual(abas.Directs.slice(1).map((l) => l[0].getTime()), [ha(6).getTime(), ha(1).getTime()]);
  assert.equal(ctx.limparDirectsAntigos(), 0);
});

test('ligar a limpeza cria a aba e deixa um acionador só', () => {
  const { ctx, gatilhos, abas } = planilha();
  ctx.ligarLimpezaDosDirects(); ctx.ligarLimpezaDosDirects();
  assert.equal(gatilhos.length, 1);
  assert.equal(abas.Directs.length, 1);
});
