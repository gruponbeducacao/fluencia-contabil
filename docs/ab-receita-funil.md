# Teste A/B: /receita-federal × receita-federal-2026.html

Código: `assets/ab-receita-funil.js` (carregado no `<head>` das duas páginas, antes do GTM).
Testes: `scripts/ab-receita-funil.test.mjs` (rodam no workflow `origem.yml`).
Mesmo desenho de `docs/ab-assinatura-quiz.md`.

## Como funciona
- Só entra no teste quem chega de anúncio pago: `utm_medium=cpc`, `fbclid` ou `gclid`. E-mail, grupo, orgânico e direto ficam na `/receita-federal`.
- Começa sozinho em 10/12/2026, 0h de Brasília (`inicio`). Antes disso a página capta para a live de 09/12 e ninguém é sorteado.
- 50/50 (`pctQuiz`). O sorteio fica no `localStorage` (`fc_ab_receita_funil`, 30 dias): quem volta pelo anúncio vê a mesma versão.
- Sorteado para o funil: `location.replace('/receita-federal-2026.html' + query)`, sem a âncora. As UTMs e o `src` do anúncio chegam ao funil e o `origem.js` os leva até a Kiwify.
- A versão sorteada entra na URL como `sck=abf-lp` ou `sck=abf-quiz`, e o `origem.js` leva o `sck` ao checkout. Um `sck` que já veio na URL não é trocado.
- Quem foi sorteado e volta sem anúncio (e-mail, grupo, direto) fica na `/receita-federal`, mas continua com o `sck` da versão sorteada.
- Evento no dataLayer, uma vez por visita: `ab_atribuido` com `ab_teste=receita_funil`, `ab_variante=lp|quiz`, `ab_pct_quiz`.

## Antes de ligar
- `VENDA_LIBERADA = true` em `assets/receita-federal/operacao/config.js`. Sem isso, a metade sorteada para a página cai na tela de espera.
- `FUNIL_URL` vazio durante o teste, para a página não mandar gente para o funil. O teste do script reprova se for preenchido.
- O funil segue com `noindex`.

## Como ler
- Venda: `sck` na Kiwify (`abf-lp` × `abf-quiz`) diz a versão sorteada; `s3` (`host + pathname`) diz em qual página foi o clique; `src` e `utm_term` trazem o criativo.
- Clique em comprar: `checkout_click` traz `pagina` e `cta_location`; no GA4, cruzar com `ab_variante`.
- Dentro do funil: `rfb_funil_inicio`, `rfb_funil_resposta`, `rfb_funil_tela`.
- Métrica principal: `checkout_click` por visitante sorteado de cada versão; a venda confirma.

## Ligar, mudar e desligar
- Mudar a proporção: `pctQuiz` no arquivo (quem já foi sorteado mantém a versão).
- Parar o teste: `ativo = false` e subir o `?v=` nas duas páginas. A `/receita-federal` deixa de redirecionar.
- QA: `?ab=quiz` ou `?ab=lp` força a versão, sem gravar, sem evento e sem `sck`. Funciona antes do início.
- Depois de publicar um `?v=` novo, só pedir o arquivo quando o deploy terminar: o Cloudflare guarda um 404 por 4 horas.
