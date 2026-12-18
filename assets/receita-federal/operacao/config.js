/* ═══════════════════════════════════════════════════════════════
   Operação Receita (lançamento do curso "Fluente em FGV", Receita Federal, banca FGV).
   Os valores que mudam durante a campanha ficam TODOS aqui, num lugar só, e valem para
   receita-federal.html e receita-federal-obrigado.html.

   Trocou algum valor? Suba o ?v= deste arquivo nas DUAS páginas: o CDN guarda assets por 4h.

   GRUPO_URL       convite do grupo "Operação Receita" (https://chat.whatsapp.com/...).
                   Vazio = o botão do grupo some e o Raio-X fica à mostra.
   RAIO_X_URL      PDF do Raio-X FGV. Vazio = o botão de baixar some e aparece
                   "o Raio-X FGV sai em breve, no grupo".
   LIVE_VIDEO      id do vídeo da live de 09/12 no YouTube. Vazio = os links vão para
                   a página /live do canal e o player embutido não aparece.
   VENDA_LIBERADA  false = depois da live a página NÃO mostra a venda (fica no estado
                   "espera"). Só vira true com o OK do Vinícius.
   CHECKOUT_URL    checkout da Kiwify do Fluente em FGV (R$ 437, até 12x). Mesmo produto de antes, preço novo.
   PARCELA_437     parcela de 12x de R$ 437 e TOTAL_12X_437 o total das 12, LIDOS no checkout da Kiwify (preenchidos em 30/11/2026)
                   (o juro é dela). Sem esses valores lidos, a venda não pode ser liberada (o teste barra).
   OFERTA_JD       true (padrão, ordem dele em 29/11) = a oferta PRINCIPAL é Fluente em FGV + Jurisprudência
                   Descomplicada (R$ 497), com o selo FC + jD, e só o Fluente em FGV (R$ 437) é a alternativa.
                   false = cai para a versão só-437 (se a parceria não se confirmar). Para LIBERAR a venda com
                   true, o teste exige o checkout próprio e as parcelas de 497 lidas.
   CHECKOUT_URL_JD checkout da Kiwify da oferta de R$ 497 (produto separado, por causa da coprodução).
   PARCELA_497 / TOTAL_12X_497  como os de 437, lidos no checkout de 497.
   FUNIL_URL       página do funil de venda (perguntas → plano). Vazio = botão some.
   VIDEO_CONVITE   endereço de EMBED do vídeo-convite do professor (Panda ou YouTube). Vazio = o topo
                   mostra a arte do dossiê; preenchido = o vídeo entra por cima dela.
   VIDEO_CAPA      capa do vídeo-convite (em pé, 9:16, como o vídeo). Vazio = a foto antiga do professor.
   NUMEROS         números da FGV no banco e das vagas, num lugar só (cards, fichas do topo, página
                   do Raio-X e aba Questões). Atualize aqui quando entrarem questões novas.
   ═══════════════════════════════════════════════════════════════ */
window.__OR = {
  GRUPO_URL: 'https://chat.whatsapp.com/BYLH1nkFs9lAy0FTIi39RI', /* "Operação Receita · Fluência Contábil", criado em 24/11/2026 */
  RAIO_X_URL: 'assets/receita-federal/operacao/raio-x-fgv.pdf', /* Raio-X FGV final, homologado em 01/12/2026 */
  LIVE_VIDEO: 'VcGGOprCSl4',
  VENDA_LIBERADA: true, /* liberada em 10/12/2026 (escolha dele ao apontar a /links para a venda) */
  CHECKOUT_URL: 'https://pay.kiwify.com.br/oDn2naU',
  PARCELA_437: 'R$ 45,20', TOTAL_12X_437: 'R$ 542,40',
  OFERTA_JD: true,
  CHECKOUT_URL_JD: 'https://pay.kiwify.com.br/OQNM9IA', /* ativo na Kiwify desde 02/12/2026 (coprodução com a jD aceita) */
  PARCELA_497: 'R$ 51,40', TOTAL_12X_497: 'R$ 616,80',
  FUNIL_URL: '',
  VIDEO_CONVITE: 'https://player-vz-7867cfdb-be1.tv.pandavideo.com.br/embed/?v=f5e5360a-8037-417c-a9b1-180b54cceb62', /* 5:33, em pé, gravado em 27/11 */
  VIDEO_CAPA: 'assets/receita-federal/operacao/convite-capa.webp',
  NUMEROS: {
    data: '18/12/2026',          /* data da contagem no banco de produção (até 01/12 era o corte do Raio-X FGV) */
    fgv_total: 1481,             /* questões da FGV publicadas e não anuladas (18/12; era 1.386 em 01/12) */
    questoes_mais_de: '7.400',   /* 18/12: 7.471 publicadas (01/12: 6.907) */
    /* por assunto do catálogo (subassunto), a mesma régua do PDF do Raio-X; até 24/11 era a 1ª referência de cpcRef */
    cpc00: 115, cpc25: 115, cpc09: 102, cpc27: 96, cpc01: 86, cpc03: 76,   /* 18/12 */
    vagas_analista: 116, vagas_auditor: 30   /* Edital nº 1/2026 RFB, DOU 18/12/2026, item 1.1 (iguais à Portaria MGI nº 5.505/2026) */
  },
  LIVE: '2026-12-09T20:00:00-03:00',
  FIM_LIVE: '2026-12-09T23:00:00-03:00'
};
