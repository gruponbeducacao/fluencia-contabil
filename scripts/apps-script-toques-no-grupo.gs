/**
 * toques_no_grupo.gs — quem tocou no botão do grupo de um lançamento (ADR-133 do Gestão).
 *
 * Arquivo AUTÔNOMO, para o projeto "Leads Capture — Unified". O `assets/origem.js` do site
 * manda o primeiro toque de cada navegador; o Gestão lê a aba e soma. Não há dado de
 * pessoa: só o dia, a etiqueta da campanha e a origem da visita (utm_source).
 *
 * O desvio vai no `doPost` do Código.gs, ANTES da validação do e-mail:
 *
 *      if (typeof ehToqueNoGrupo_ === 'function' && ehToqueNoGrupo_(p)) return registrarToqueNoGrupo_(p);
 *
 * O `typeof` é para os formulários: a linha roda em todo cadastro, e sem este arquivo na
 * versão publicada ela derrubaria todos.
 *
 * Nesta ordem: rodar `criarAbaDosToques` uma vez, pelo editor; publicar uma versão nova na
 * implantação ativa; mandar um cadastro de teste.
 *
 * Uma linha por toque, sem somar aqui: somar pede a trava do script, e o envio de e-mails
 * a segura por minutos, na mesma hora em que mais gente toca no botão. `appendRow` não
 * precisa de trava.
 */
var TOQUES_ABA_ = 'Toques no grupo';
var TOQUES_COLUNAS_ = ['Dia', 'Campanha', 'Origem'];

function ehToqueNoGrupo_(p) {
  return String((p && p.origem) || '').trim().toLowerCase() === 'toque_no_grupo';
}

/** O endereço é público: só entra o que tem a forma de uma etiqueta do Gestão. */
function registrarToqueNoGrupo_(p) {
  var campanha = String(p.campanha || '').trim();
  if (!/^[a-z0-9][a-z0-9._-]{0,119}$/.test(campanha)) return jsonResponse({ ok: false, error: 'sem campanha' });
  var fonte = String(p.utm_source || '').trim().toLowerCase();
  if (!/^[a-z0-9][a-z0-9._-]{0,59}$/.test(fonte)) fonte = '';
  var dia = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'yyyy-MM-dd');
  // A aba nasce pelo editor. Criada aqui, dois toques juntos poriam o cabeçalho fora da linha 1.
  var aba = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(TOQUES_ABA_);
  if (!aba) return jsonResponse({ ok: false, error: 'sem a aba ' + TOQUES_ABA_ });
  // Apóstrofo: sem ele, a planilha faria do dia uma data, e de uma etiqueta como "2027", um número.
  aba.appendRow(["'" + dia, "'" + campanha, fonte ? "'" + fonte : '']);
  return jsonResponse({ ok: true, aba: TOQUES_ABA_ });
}

/** Pelo editor, uma vez, antes de publicar. Pode rodar de novo: não mexe na aba que existe. */
function criarAbaDosToques() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss.getSheetByName(TOQUES_ABA_)) {
    var aba = ss.insertSheet(TOQUES_ABA_, ss.getSheets().length);
    aba.appendRow(TOQUES_COLUNAS_);
    aba.setFrozenRows(1);
  }
  Logger.log('Aba pronta: ' + TOQUES_ABA_);
}
