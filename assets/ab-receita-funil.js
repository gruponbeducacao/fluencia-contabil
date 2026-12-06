/* Fluência Contábil — ab-receita-funil.js
   Teste A/B do Fluente em FGV: página de venda (/receita-federal) × funil em perguntas
   (/receita-federal-2026.html). Mesmo desenho do ab-assinatura-quiz.js.
   Só entra no teste quem chega de anúncio pago (utm_medium=cpc, fbclid ou gclid).
   E-mail, grupo, orgânico e acesso direto ficam na /receita-federal, sem sorteio.
   A divisão é a do pctQuiz (50/50) e fica gravada no navegador (localStorage, 30 dias):
   quem voltar pelo anúncio vê sempre a mesma versão.
   O teste só começa em CFG.inicio (10/12/2026, 0h de Brasília): antes disso a página ainda
   capta para a live de 09/12 e ninguém é sorteado. A venda da /receita-federal depende de
   VENDA_LIBERADA = true no config.js; ligar um sem o outro manda metade do pago para o funil
   e deixa a outra metade na tela de espera.
   A versão sorteada vai para a Kiwify no parâmetro sck (abf-lp ou abf-quiz), levado pelo
   origem.js: a venda conta para o lado sorteado mesmo quando a pessoa compra na outra página.
   O redirecionamento leva a query string inteira (UTMs e src do anúncio), sem a âncora.
   Desligar o teste: ativo = false (a /receita-federal para de redirecionar na hora).
   QA: ?ab=quiz ou ?ab=lp força a versão, sem gravar, sem evento e sem sck.
   Evento no dataLayer: ab_atribuido { ab_teste, ab_variante: quiz|lp, ab_pct_quiz }.
   Falha de storage não impede a navegação (sem storage, sorteia a cada visita). */
(function () {
  'use strict';
  var CFG = { ativo: true, pctQuiz: 50, chave: 'fc_ab_receita_funil', dias: 30, teste: 'receita_funil',
              inicio: Date.UTC(2026, 11, 10, 3, 0, 0), quiz: '/receita-federal-2026.html' };
  // os mesmos parâmetros que o origem.js guarda como origem da visita
  var DE_ORIGEM = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'src', 'sck', 'fbclid', 'gclid'];

  var loc = window.location;
  var naLp = /\/receita-federal(\.html)?\/?$/.test(loc.pathname);
  var noQuiz = /\/receita-federal-2026(\.html)?\/?$/.test(loc.pathname);
  if (!naLp && !noQuiz) return;

  var p = null;
  try { p = new URLSearchParams(loc.search); } catch (e) {}

  function pago() {
    return !!p && (p.get('utm_medium') === 'cpc' || !!p.get('fbclid') || !!p.get('gclid'));
  }

  function forcado() {
    var v = p && p.get('ab');
    return v === 'quiz' || v === 'lp' ? v : '';
  }

  function lido() {
    try {
      var v = JSON.parse(window.localStorage.getItem(CFG.chave) || 'null');
      if (v && (v.v === 'quiz' || v.v === 'lp') && typeof v.t === 'number'
          && Date.now() - v.t < CFG.dias * 86400000) return v.v;
    } catch (e) {}
    return '';
  }

  function gravar(v) {
    try { window.localStorage.setItem(CFG.chave, JSON.stringify({ v: v, t: Date.now() })); } catch (e) {}
  }

  function emitir(variante) {
    window.FC_AB = { teste: CFG.teste, variante: variante };
    try {
      window.dataLayer = window.dataLayer || [];
      window.dataLayer.push({ event: 'ab_atribuido', ab_teste: CFG.teste, ab_variante: variante, ab_pct_quiz: CFG.pctQuiz });
    } catch (e) {}
  }

  // A query com sck=abf-<versão>. Devolve '' quando não deve mexer: já existe um sck, ou a
  // visita chegou sem etiqueta nenhuma e a sessão já tem origem guardada (o origem.js troca a
  // origem guardada pela da URL, então um sck sozinho apagaria as UTMs do anúncio).
  function comSck(variante) {
    if (!p || p.get('sck')) return '';
    var temEtiqueta = DE_ORIGEM.some(function (k) { return !!p.get(k); });
    if (!temEtiqueta) {
      try {
        var g = window.sessionStorage.getItem('fc_origem');
        if (g && g !== '{}') return '';
      } catch (e) { return ''; }
    }
    var q = new URLSearchParams(loc.search);
    q.set('sck', 'abf-' + variante);
    return '?' + q.toString();
  }

  function etiquetar(variante) {
    var q = comSck(variante);
    if (!q) return;
    try { window.history.replaceState(null, '', loc.pathname + q + loc.hash); } catch (e) {}
  }

  var f = forcado();
  var aberto = CFG.ativo && Date.now() >= CFG.inicio;

  if (naLp) {
    if (f === 'quiz') { loc.replace(loc.origin + CFG.quiz + loc.search); return; }
    if (f) { window.FC_AB = { teste: CFG.teste, variante: f, forcado: true }; return; }
    if (!aberto) return;
    var v = lido();
    if (!pago()) {
      // quem já foi sorteado e volta por e-mail, grupo ou direto fica nesta página, mas a
      // compra continua contando para a versão sorteada
      if (v) { etiquetar(v); emitir(v); }
      return;
    }
    if (!v) {
      v = Math.random() * 100 < CFG.pctQuiz ? 'quiz' : 'lp';
      gravar(v);
    }
    if (v === 'quiz') {
      // replace: o botão Voltar não devolve o visitante para a página que redireciona
      loc.replace(loc.origin + CFG.quiz + (comSck('quiz') || loc.search));
      return;
    }
    etiquetar('lp');
    emitir('lp');
    return;
  }

  // funil: só registra a versão de quem veio do sorteio (ou do ?ab=quiz de QA)
  if (f) { window.FC_AB = { teste: CFG.teste, variante: f, forcado: true }; return; }
  if (!aberto) return;
  var s = lido();
  if (s) { etiquetar(s); emitir(s); }
})();
