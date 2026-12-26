/**
 * gestos_das_paginas.gs — o que a pessoa fez nas páginas de venda (ADR-100 do Gestão).
 *
 * Arquivo AUTÔNOMO, para o projeto "Leads Capture — Unified". SÓ PUBLICAR com a
 * Política de Privacidade v2.1 no ar. Não substitui nada do Código.gs.
 *
 * Duas partes:
 *
 * 1. A coluna. Em `origem_toques.gs`, a lista ORIGEM_TOQUES_COLUNAS_ ganha uma linha
 *    no fim (atenção à vírgula na linha de cima):
 *
 *      ['Gclid', 'gclid'],
 *      ['Gestos', 'gestos']
 *
 *    Quem grava continua sendo o `leadTrackingRow_`. Vale para o formulário só depois
 *    de publicar uma versão nova na implantação ativa.
 *
 * 2. A limpeza, abaixo. O Gestão copia o que precisa em minutos: depois de 7 dias a
 *    célula fica vazia. Rodar `ligarLimpezaDosGestos` uma vez, pelo editor.
 */
var GESTOS_ABAS_ = ['Newsletter', 'Lista de Espera', 'Lead Magnet - Dicionário', 'Lives', 'Bolsão', 'Aulas ao Vivo'];
var GESTOS_DIAS_NA_PLANILHA_ = 7;

/** Esvazia só a coluna Gestos, e só nas linhas com mais de 7 dias (ou sem data legível). */
function limparGestosAntigos() {
  var limite = Date.now() - GESTOS_DIAS_NA_PLANILHA_ * 24 * 60 * 60 * 1000;
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var limpas = 0;
  GESTOS_ABAS_.forEach(function (nome) {
    var aba = ss.getSheetByName(nome);
    if (!aba || aba.getLastRow() < 2) return;
    var cabecalho = aba.getRange(1, 1, 1, aba.getLastColumn()).getDisplayValues()[0];
    var colGestos = cabecalho.indexOf('Gestos') + 1;
    var colData = cabecalho.indexOf('Data') + 1;
    if (!colGestos || !colData) return;
    var linhas = aba.getLastRow() - 1;
    var gestos = aba.getRange(2, colGestos, linhas, 1).getDisplayValues();
    var datas = aba.getRange(2, colData, linhas, 1).getValues();
    var celulas = [];
    for (var i = 0; i < linhas; i++) {
      if (!gestos[i][0]) continue;
      var em = datas[i][0] instanceof Date ? datas[i][0].getTime() : NaN;
      if (em >= limite) continue;
      celulas.push(aba.getRange(i + 2, colGestos).getA1Notation());
    }
    // Célula a célula, e não a coluna inteira: uma captura pode chegar no meio.
    if (celulas.length) aba.getRangeList(celulas).clearContent();
    limpas += celulas.length;
  });
  Logger.log('Gestos apagados: ' + limpas);
  return limpas;
}

/** Liga a limpeza diária, às 3h. Pode rodar de novo: não cria um segundo acionador. */
function ligarLimpezaDosGestos() {
  var existe = ScriptApp.getProjectTriggers().some(function (t) {
    return t.getHandlerFunction() === 'limparGestosAntigos';
  });
  if (!existe) ScriptApp.newTrigger('limparGestosAntigos').timeBased().everyDays(1).atHour(3).create();
  Logger.log(existe ? 'A limpeza já estava ligada.' : 'Limpeza ligada.');
}
