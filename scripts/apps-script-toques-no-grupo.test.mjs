import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';

const fonte = readFileSync(new URL('./apps-script-toques-no-grupo.gs', import.meta.url), 'utf8');

function planilha({ comAba = true } = {}) {
  const abas = {}, travas = [];
  const aba = (dados) => ({ appendRow: (l) => dados.push([...l]), setFrozenRows() {} });
  const ss = {
    getSheets: () => Object.keys(abas),
    getSheetByName: (n) => (abas[n] ? aba(abas[n]) : null),
    insertSheet: (n) => aba((abas[n] = [])),
  };
  const ctx = vm.createContext({
    Logger: { log() {} }, jsonResponse: (r) => r,
    LockService: { getScriptLock: () => travas.push(1) },
    SpreadsheetApp: { getActiveSpreadsheet: () => ss },
    // 30/12, 1h em UTC: no Brasil ainda é dia 29.
    Utilities: { formatDate: (_, fuso, formato) => (fuso === 'America/Sao_Paulo' && formato === 'yyyy-MM-dd' ? '2026-12-29' : 'fuso errado') },
  });
  vm.runInContext(fonte, ctx);
  if (comAba) ctx.criarAbaDosToques();
  return { ctx, abas, travas, mandar: (p) => ctx.registrarToqueNoGrupo_({ origem: 'toque_no_grupo', ...p }).ok };
}

test('só o toque no grupo toma o desvio', () => {
  const { ctx } = planilha();
  assert.equal(ctx.ehToqueNoGrupo_({ origem: ' Toque_No_Grupo ' }), true);
  for (const p of [{}, null, { origem: 'instagram_direct' }, { origem: 'newsletter' }]) assert.equal(ctx.ehToqueNoGrupo_(p), false);
});

test('uma linha por toque: dia, campanha e origem, e nada do que veio a mais', () => {
  const { mandar, abas, travas } = planilha();
  assert.equal(mandar({ campanha: 'turma-2027-quente', utm_source: 'Meta', email: 'pessoa@example.invalid' }), true);
  assert.equal(mandar({ campanha: '2027' }), true);
  assert.deepEqual(abas['Toques no grupo'], [
    ['Dia', 'Campanha', 'Origem'],
    ["'2026-12-29", "'turma-2027-quente", "'meta"],
    ["'2026-12-29", "'2027", ''],
  ]);
  assert.equal(travas.length, 0, 'o envio de e-mails segura a trava do script por minutos');
});

test('fórmula, macro da Meta, maiúscula ou texto longo no lugar da campanha não entra', () => {
  const { mandar, abas } = planilha();
  for (const campanha of [undefined, '', '=1+1', '+a', '{{campaign.name}}', 'Turma-2027', 'a b', 'x'.repeat(121)])
    assert.equal(mandar({ campanha }), false, String(campanha));
  assert.equal(abas['Toques no grupo'].length, 1);
});

test('origem torta entra vazia, sem perder o toque', () => {
  const { mandar, abas } = planilha();
  for (const utm_source of ['=HYPERLINK("x")', 'pessoa@example.invalid', 'x'.repeat(61)]) assert.equal(mandar({ campanha: 'turma', utm_source }), true);
  assert.deepEqual(abas['Toques no grupo'].slice(1).map((l) => l[2]), ['', '', '']);
});

test('sem a aba, o toque não a cria: o cabeçalho poderia sair da primeira linha', () => {
  const { mandar, abas } = planilha({ comAba: false });
  assert.equal(mandar({ campanha: 'turma' }), false);
  assert.deepEqual(abas, {});
});

test('a linha do doPost não depende de o arquivo estar publicado', () => {
  const linha = fonte.match(/^ \*\s+(if \(typeof .*)$/m)[1];
  const passa = (ctx) => vm.runInContext(`(function (p) { ${linha} return 'cadastro'; })`, ctx);
  assert.equal(passa(vm.createContext({}))({ origem: 'toque_no_grupo' }), 'cadastro');
  const { ctx } = planilha();
  assert.equal(passa(ctx)({ origem: 'newsletter', email: 'x' }), 'cadastro');
  assert.equal(passa(ctx)({ origem: 'toque_no_grupo', campanha: 'turma' }).ok, true);
});

test('criar a aba de novo não a duplica', () => {
  const { ctx, abas } = planilha();
  ctx.criarAbaDosToques(); ctx.criarAbaDosToques();
  assert.deepEqual(Object.keys(abas), ['Toques no grupo']);
  assert.equal(abas['Toques no grupo'].length, 1);
});
