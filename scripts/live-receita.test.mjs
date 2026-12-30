// Fiscal da /live-receita (relançamento Receita Federal, live de 23/12/2026).
// Só lê arquivos do repositório: sem rede e sem navegador.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
// No Windows o git pode entregar o arquivo com CRLF: as regras abaixo contam com \n.
const html = readFileSync(join(raiz, 'live-receita.html'), 'utf8').replace(/\r\n/g, '\n');
const semEstilo = html.replace(/<style>[\s\S]*?<\/style>/g, '').replace(/<!--[\s\S]*?-->/g, '');
const script = [...html.matchAll(/<script>\n([\s\S]*?)<\/script>/g)].map(m => m[1]).join('\n');

test('não fala de desconto, cupom nem carrinho, e não traz resto de homologação', () => {
  for (const termo of [/cupom/i, /desconto/i, /carrinho/i, /homolog/i, /\bmock\b/i, /a aprovar/i, /espaço reservado/i]) {
    assert.doesNotMatch(semEstilo, termo, `achou ${termo} na página`);
  }
});

test('RECEITA FEDERAL por extenso no título e um só h1 no HTML', () => {
  const h1 = semEstilo.slice(0, semEstilo.lastIndexOf('<script>\n')).match(/<h1[\s>][\s\S]*?<\/h1>/g) || [];
  assert.equal(h1.length, 1);
  assert.match(h1[0], /RECEITA FEDERAL/);
});

test('uma oferta, um checkout, com a etiqueta da campanha', () => {
  const pagamentos = [...html.matchAll(/https:\/\/pay\.kiwify\.com\.br\/(\w+)/g)].map(m => m[1]);
  assert.deepEqual([...new Set(pagamentos)], ['OQNM9IA']);
  assert.match(script, /pay\.kiwify\.com\.br\/OQNM9IA\?[^'"]*utm_campaign=relancamento-receita-2312/);
  assert.match(semEstilo, /R\$ 497,00/);
  assert.match(semEstilo, /R\$ 51,40/);
});

test('o grupo é o Turbo, o mesmo em todos os botões', () => {
  const grupos = [...html.matchAll(/https:\/\/chat\.whatsapp\.com\/(\w+)/g)].map(m => m[1]);
  assert.ok(grupos.length >= 6);
  assert.deepEqual([...new Set(grupos)], ['CROGP9MrSDA3NetmP6eXtm']);
});

test('estados: a live é em 23/12/2026, das 20h às 23h de Brasília, e ?estado= força', () => {
  assert.match(script, /new Date\('2026-12-23T20:00:00-03:00'\)/);
  assert.match(script, /new Date\('2026-12-23T23:00:00-03:00'\)/);
  assert.match(script, /estado=\(antes\|sala\|ao-vivo\|depois\)/);
});

test('a sala do YouTube abre às 19h45: cada horário dá o estado certo', () => {
  const datas = script.match(/const T_SALA=[^\n]+;/)[0], regra = script.match(/const estado=\(\)=>[^\n]+;/)[0];
  const em = (hora, forcado = '') => new Function('forcado', 'agora',
    `${datas.replaceAll('new Date(', 'new globalThis.Date(')}const Date={now:()=>agora};${regra}return estado()`)(forcado, new Date(`2026-12-23T${hora}-03:00`).getTime());
  for (const [hora, esperado] of [['19:44:59', 'antes'], ['19:45:00', 'sala'], ['19:59:59', 'sala'], ['20:00:00', 'ao-vivo'],
    ['22:59:59', 'ao-vivo'], ['23:00:00', 'depois']]) assert.equal(em(hora), esperado, hora);
  assert.equal(em('12:00:00', 'sala'), 'sala');
});

test('o formulário grava no mesmo Apps Script e na mesma origem da /receita-federal', () => {
  const venda = readFileSync(join(raiz, 'receita-federal.html'), 'utf8');
  const endpoint = (script.match(/const ENDPOINT='([^']+)'/) || [])[1];
  assert.match(endpoint || '', /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/);
  assert.ok(venda.includes(endpoint), 'o endereço do Apps Script não é o da /receita-federal');
  assert.match(script, /const ORIGEM='aula_operacao_receita_2026_whatsapp'/);
  assert.ok(venda.includes('aula_operacao_receita_2026_whatsapp'));
  assert.match(script, /event:'lead_capturado'/);
  assert.match(semEstilo, /portal\.fluenciacontabil\.com\.br\/privacidade/);
});

test('GTM e origem.js entram uma vez só', () => {
  assert.equal((html.match(/googletagmanager\.com\/gtm\.js/g) || []).length, 1);
  assert.equal((html.match(/<script src="assets\/origem\.js\?v=\d+" defer><\/script>/g) || []).length, 1);
});

test('toda imagem citada existe no repositório', () => {
  const citadas = new Set([...html.matchAll(/assets\/(?:live-receita|depoimentos\/video)\/[\w.-]+\.(?:webp|jpg|png)/g)].map(m => m[0]));
  for (const p of ['fc', 'jd']) for (const d of ['d', 'm']) for (let i = 0; i < 5; i++) citadas.add(`assets/live-receita/du-${p}-${d}-${i}.webp`);
  citadas.add('assets/live-receita/rt-d-sim.webp'); citadas.add('assets/live-receita/rt-m-sim.webp');
  assert.ok(citadas.size > 40);
  for (const c of citadas) assert.ok(existsSync(join(raiz, c)), `falta ${c}`);
});

test('os depoimentos em vídeo são os da página de venda', () => {
  const venda = readFileSync(join(raiz, 'receita-federal.html'), 'utf8');
  const ids = [...semEstilo.matchAll(/data-panda="([0-9a-f-]{36})"/g)].map(m => m[1]);
  assert.equal(ids.length, 5);
  for (const id of ids) assert.ok(venda.includes(`data-panda="${id}"`), `vídeo ${id} não está na /receita-federal`);
});

// Roda o trecho de cliques da página com um navegador de mentira e devolve o que foi para o dataLayer.
function pagina({ guardado = {}, semArmazenamento = false } = {}) {
  const ini = script.indexOf('const ORIGEM_GRUPO='), fim = script.indexOf('/* ===== as plataformas por dentro');
  assert.ok(ini > 0 && fim > ini, 'não achei o trecho de cliques');
  const eventos = [], caixa = { ...guardado }, location = { href: '' };
  let aoClicar;
  const localStorage = {
    getItem(k) { if (semArmazenamento) throw new Error('bloqueado'); return caixa[k] ?? null; },
    setItem(k, v) { if (semArmazenamento) throw new Error('bloqueado'); caixa[k] = v; },
  };
  new Function('document', 'localStorage', 'location', 'push', 'setTimeout', 'GRUPO', 'E', 'CAMP', script.slice(ini, fim))(
    { addEventListener: (_, f) => { aoClicar = f; } }, localStorage, location, o => eventos.push(o), () => {}, 'GRUPO', 'antes', 'camp');
  const clica = (destino, extra = {}) => {
    const a = { dataset: { destino, lugar: 'topo' } };
    aoClicar({ target: { closest: () => a }, preventDefault() {}, ...extra });
  };
  return { clica, eventos, location, leads: () => eventos.filter(x => x.event === 'lead_capturado') };
}

test('o clique no botão do grupo conta como cadastro uma vez só, com origem própria', () => {
  const p = pagina();
  p.clica('grupo'); p.clica('grupo');
  assert.equal(p.leads().length, 1);
  assert.equal(p.leads()[0].origem, 'relancamento_receita_2312_grupo');
  assert.equal(p.eventos.filter(x => x.event === 'live_click').length, 2);
});

test('o WhatsApp só abre depois que o GTM recebe o cadastro, e abre também no segundo clique', () => {
  const p = pagina();
  p.clica('grupo');
  assert.equal(p.location.href, '');
  p.leads()[0].eventCallback();
  assert.equal(p.location.href, 'GRUPO');
  p.location.href = '';
  p.clica('grupo');
  p.eventos.at(-1).eventCallback();
  assert.equal(p.location.href, 'GRUPO');
});

test('o clique no grupo não conta de novo para quem já clicou antes ou já preencheu o formulário', () => {
  for (const k of ['fc_live_receita_2312_grupo', 'fc_live_receita_2312']) {
    const p = pagina({ guardado: { [k]: '1' } });
    p.clica('grupo');
    assert.equal(p.leads().length, 0, k);
  }
});

test('conta com o armazenamento bloqueado e ao abrir em outra aba; o YouTube não conta', () => {
  const a = pagina({ semArmazenamento: true });
  a.clica('grupo'); a.clica('grupo');
  assert.equal(a.leads().length, 1);
  const b = pagina();
  b.clica('grupo', { ctrlKey: true });
  assert.equal(b.leads().length, 1);
  const c = pagina();
  c.clica('youtube');
  assert.equal(c.leads().length, 0);
});

test('o toque no grupo conta para o lançamento, venha a pessoa de onde vier', () => {
  const declarada = html.match(/<meta name="fc-campanha" content="([^"]+)">/)?.[1];
  assert.equal(declarada, html.match(/pay\.kiwify\.com\.br\/OQNM9IA\?[^'"]*utm_campaign=([\w-]+)/)[1]);
  // Quem se cadastra é levado ao grupo pela página, sem tocar no botão.
  assert.match(script, /const confirmado=[\s\S]*?FC_ORIGEM\.toqueNoGrupo\(\)[\s\S]*?location\.href=GRUPO/);
});
