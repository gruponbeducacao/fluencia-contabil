/**
 * directs_do_instagram.gs — quem respondeu story ou mandou direct (ADR-128 do Gestão).
 *
 * Arquivo AUTÔNOMO, para o projeto "Leads Capture — Unified". O ManyChat avisa por uma
 * Solicitação externa; o Gestão lê a aba `Directs` e liga ao cadastro da pessoa. Coberto
 * pela Política de Privacidade v2.2. Só a data, o e-mail e o nome de usuário: o texto da
 * mensagem nunca vem para cá.
 *
 * Duas partes:
 *
 * 1. O desvio, no `doPost` do Código.gs, ANTES da validação do e-mail (quem manda direct
 *    nem sempre deixou o e-mail no ManyChat):
 *
 *      if (ehDirectDoInstagram_(p)) return registrarDirect_(corpoDoDirect_(e));
 *
 *    No endereço vai só `?origem=instagram_direct`. O e-mail e a conta vêm no corpo, em
 *    JSON: endereço fica em registro de servidor, e dado pessoal não pode estar nele.
 *
 *    Só vale depois de publicar uma versão nova na implantação ativa.
 *
 * 2. A limpeza, abaixo. O Gestão copia em minutos: depois de 7 dias a linha é apagada.
 *    Rodar `ligarLimpezaDosDirects` uma vez, pelo editor. Ela também cria a aba.
 */
var DIRECTS_ABA_ = 'Directs';
var DIRECTS_COLUNAS_ = ['Data', 'E-mail', 'Instagram', 'Gesto'];
var DIRECTS_DIAS_NA_PLANILHA_ = 7;

function ehDirectDoInstagram_(p) {
  return String((p && p.origem) || '').trim().toLowerCase() === 'instagram_direct';
}

function corpoDoDirect_(e) {
  try {
    return JSON.parse(e.postData.contents) || {};
  } catch (err) {
    return {};
  }
}

/** O endereço é público: só entra o que tem forma de e-mail ou de nome de usuário. */
function registrarDirect_(p) {
  var email = String(p.email || '').trim().toLowerCase();
  if (email.length > 254 || !/^[a-z0-9][^\s@]*@[^\s@]+\.[^\s@]+$/.test(email)) email = '';
  var conta = String(p.instagram || '').trim().replace(/^@/, '').toLowerCase();
  if (!/^[a-z0-9._]{1,30}$/.test(conta)) conta = '';
  if (!email && !conta) return jsonResponse({ ok: false, error: 'sem identificação' });
  var gesto = String(p.gesto || '').trim().toLowerCase() === 'story' ? 'story' : 'direct';
  // Apóstrofo: conta como "10.2025" viraria número ou data na planilha.
  abaDosDirects_().appendRow([new Date(), email, conta ? "'" + conta : '', gesto]);
  return jsonResponse({ ok: true, aba: DIRECTS_ABA_ });
}

function abaDosDirects_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var aba = ss.getSheetByName(DIRECTS_ABA_);
  if (aba) return aba;
  aba = ss.insertSheet(DIRECTS_ABA_, ss.getSheets().length);
  aba.appendRow(DIRECTS_COLUNAS_);
  aba.setFrozenRows(1);
  return aba;
}

/** As linhas entram em ordem de data: as vencidas são sempre as primeiras. */
function limparDirectsAntigos() {
  var limite = Date.now() - DIRECTS_DIAS_NA_PLANILHA_ * 24 * 60 * 60 * 1000;
  var trava = LockService.getScriptLock();
  trava.waitLock(30000);
  try {
    var aba = abaDosDirects_();
    var linhas = aba.getLastRow() - 1;
    if (linhas < 1) return 0;
    var datas = aba.getRange(2, 1, linhas, 1).getValues();
    var vencidas = 0;
    while (vencidas < linhas) {
      var em = datas[vencidas][0];
      if (em instanceof Date && em.getTime() >= limite) break;
      vencidas++;
    }
    // A planilha não deixa apagar todas as linhas que não estão congeladas.
    if (vencidas === linhas && aba.getMaxRows() === aba.getLastRow()) aba.insertRowAfter(aba.getLastRow());
    if (vencidas) aba.deleteRows(2, vencidas);
    Logger.log('Directs apagados: ' + vencidas);
    return vencidas;
  } finally {
    trava.releaseLock();
  }
}

/** Cria a aba e liga a limpeza diária, às 3h. Pode rodar de novo: não duplica o acionador. */
function ligarLimpezaDosDirects() {
  abaDosDirects_();
  var existe = ScriptApp.getProjectTriggers().some(function (t) {
    return t.getHandlerFunction() === 'limparDirectsAntigos';
  });
  if (!existe) ScriptApp.newTrigger('limparDirectsAntigos').timeBased().everyDays(1).atHour(3).create();
  Logger.log(existe ? 'A limpeza já estava ligada.' : 'Limpeza ligada.');
}
