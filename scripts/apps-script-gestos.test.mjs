import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';

const fonte = readFileSync(new URL('./apps-script-gestos.gs', import.meta.url), 'utf8');
const AGORA = Date.parse('2027-01-20T12:00:00Z');
const ha = (dias) => new Date(AGORA - dias * 86400000);

function planilha(abas) {
  const gatilhos = [], limpas = [];
  const aba = (nome, dados) => ({
    getLastRow: () => dados.length, getLastColumn: () => dados[0].length,
    getRange: (l, c, n = 1, m = 1) => {
      const pega = () => dados.slice(l - 1, l - 1 + n).map((r) => r.slice(c - 1, c - 1 + m));
      return { getDisplayValues: () => pega().map((r) => r.map(String)), getValues: pega, getA1Notation: () => `${l}:${c}` };
    },
    getRangeList: (celulas) => ({ clearContent() { celulas.forEach((x) => { const [l, c] = x.split(':'); dados[l - 1][c - 1] = ''; limpas.push(nome); }); } }),
  });
  const ctx = vm.createContext({
    Date: class extends Date { static now() { return AGORA; } static [Symbol.hasInstance](v) { return Object.prototype.toString.call(v) === '[object Date]'; } },
    Logger: { log() {} },
    SpreadsheetApp: { getActiveSpreadsheet: () => ({ getSheetByName: (n) => (abas[n] ? aba(n, abas[n]) : null) }) },
    ScriptApp: {
      getProjectTriggers: () => gatilhos,
      newTrigger: (f) => ({ timeBased() { return this; }, everyDays() { return this; }, atHour() { return this; }, create() { gatilhos.push({ getHandlerFunction: () => f }); } }),
    },
  });
  vm.runInContext(fonte, ctx);
  return { ctx, gatilhos, limpas };
}

test('apaga só a coluna Gestos, e só depois de 7 dias', () => {
  const newsletter = [
    ['Data', 'E-mail', 'Gestos'],
    [ha(8), 'antiga@example.invalid', 'video=x'],
    [ha(6), 'recente@example.invalid', 'preco=x'],
    [ha(30), 'sem-gesto@example.invalid', ''],
    ['texto', 'sem-data@example.invalid', 'quiz=x'],
  ];
  const { ctx, limpas } = planilha({ Newsletter: newsletter, Lives: [['Data', 'E-mail'], [ha(30), 'y']], 'Bolsão': [['Data', 'Gestos']] });
  assert.equal(ctx.limparGestosAntigos(), 2);
  assert.deepEqual(newsletter.slice(1).map((l) => l[2]), ['', 'preco=x', '', '']);
  assert.deepEqual(newsletter.slice(1).map((l) => l[1].split('@')[0]), ['antiga', 'recente', 'sem-gesto', 'sem-data']);
  assert.deepEqual(limpas, ['Newsletter', 'Newsletter']);
  assert.equal(ctx.limparGestosAntigos(), 0);
});

test('ligar a limpeza duas vezes deixa um acionador só', () => {
  const { ctx, gatilhos } = planilha({});
  ctx.ligarLimpezaDosGestos(); ctx.ligarLimpezaDosGestos();
  assert.equal(gatilhos.length, 1);
});
