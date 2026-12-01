// QA do L6 (companheiro do modo solo) e da rede (R91–R94), jogado SÓ pelo toque (CDP Input.dispatchTouchEvent).
//  1. solo: cap. 1 e cap. 2 de ponta a ponta jogando de Natan e de Bruna (⇄ no começo), com o companheiro do jogo.
//     A "pessoa" é ingênua (não usa o piloto que prevê o pulo): segura o joystick para a frente, toca no ⬆ quando
//     empaca ou de tempos em tempos, e atende o balão do companheiro (✋ quando ele pede a mão, segura ✋ no fio, vai
//     até a seta, fica parada). Variante `pedeMao`: parada na parede alta ao lado do companheiro, ela mesma toca em ✋
//     (o caso da reclamação: "ela tem que pular para depois eu subir apertando o botão da mão").
//     Mede: tempo de jogo por capítulo, mãos dadas, superpulos, placas, fio, reagrupar, plano B (dica, outra manobra,
//     atalho), quedas, erros.
//  2. dupla: o anfitrião cria a sala por toque, toca em Compartilhar, vai para segundo plano ("mandar o código no
//     WhatsApp": visibilitychange + página congelada + socket derrubado pelo servidor) por AUSENTE_S s; o convidado
//     digita o código e toca em Entrar; o anfitrião volta e os dois chegam ao prólogo sozinhos; depois jogam o começo
//     do cap. 1 com o joystick do convidado.
// Uso: npx vite build && node tools/revisao/qa/l6_toque.mjs [--so solo|dupla] [--caps 1,2] [--quem natan,bruna]
//      Ambiente: DIST (padrão dist), PORTA (4931), ACEL (padrão 2), AUSENTE_S (padrão 20), LIMITE_S (s reais por cap., 600)
// Capturas e resumo em test-out/qa-l6/.
import { PeerServer } from 'peer';
import { preview, createServer } from 'vite';
import { mkdirSync, writeFileSync } from 'node:fs';
import { APARELHOS, playwright, celular, centro } from '../playtester/comum.mjs';
import { gravarRoteiros } from '../../../test/e2e/roteiros.mjs';

const { chromium } = playwright();
const arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; };
const so = arg('--so', null);
const caps = arg('--caps', '1,2').split(',').map(Number);
const quem = arg('--quem', 'natan,bruna').split(',');
const variantes = arg('--variantes', 'normal,pedeMao').split(',');
// capítulos que só servem de caminho (jogados com as entradas gravadas dos bots, depressa): --por 1 começa no cap. 2
const por = arg('--por', '').split(',').filter(Boolean).map(Number);
const roteirosPor = por.length ? await gravarRoteiros(por) : {};
const ACEL = Number(process.env.ACEL ?? 2);
const AUSENTE_S = Number(process.env.AUSENTE_S ?? 20);
const LIMITE_S = Number(process.env.LIMITE_S ?? 600);
const saida = new URL('../../../test-out/qa-l6/', import.meta.url).pathname; mkdirSync(saida, { recursive: true });
const porta = Number(process.env.PORTA ?? 4931);
const pausa = (ms) => new Promise((r) => setTimeout(r, ms));
let ok = true; const res = []; const medidas = [];
const checar = (c, msg) => { console.log(`${c ? 'OK ' : 'FALHOU'} ${msg}`); res.push({ ok: !!c, msg }); ok &&= !!c; };

const clientes = new Map();
let sinal = null;
const portaSinal = await new Promise((r) => { sinal = PeerServer({ port: 0, path: '/', host: '127.0.0.1' }, (s) => r(s.address().port)); });
sinal.on('connection', (c) => clientes.set(c.getId(), c));
sinal.on('disconnect', (c) => { if (clientes.get(c.getId()) === c) clientes.delete(c.getId()); });
const srv = await preview({ ...(process.env.DIST ? { build: { outDir: process.env.DIST } } : {}), preview: { port: porta, host: '127.0.0.1', strictPort: true }, logLevel: 'error' });
const base = `http://127.0.0.1:${porta}/?q=baixa&sinal=127.0.0.1:${portaSinal}`;
const navegador = await chromium.launch();
// a pessoa "vê" a fase: as plataformas fixas e as especiais (carregadas do código do jogo pelo Vite, sem build)
const vs = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error' });
const { faseDoCapitulo } = await vs.ssrLoadModule('/src/core/fases/index.ts');
const fases = Object.fromEntries(caps.map((n) => { const f = faseDoCapitulo(n); return [n, { plat: f.plataformas, esp: f.especiais ?? [], portal: f.portal }]; }));
await vs.close();

async function tocar(C, sel, ms = 70, id = 7) {
  const r = await C.page.locator(sel).first().boundingBox().catch(() => null);
  if (!r || !(await C.page.isVisible(sel).catch(() => false))) return false;
  const p = centro(r);
  await C.toque.baixar(id, p.x, p.y); await pausa(ms); await C.toque.soltar(id);
  await pausa(120);
  return true;
}
const foto = (C, nome) => C.page.screenshot({ path: `${saida}${nome}.png` }).catch(() => {});
const ler = (C) => C.page.evaluate(() => {
  const d = window.__edm; const e = d?.estado?.(); if (!e) return null;
  const c = d.companheiro?.();
  return { tick: e.tick, conc: e.concluida, cp: e.checkpoint, eu: d.eu(), casal: e.estrelinhasCasal,
    j: e.jogadores.map((j) => ({ x: j.x, y: j.y, chao: j.noChao, imp: j.impulso, bolha: !!j.bolha, pend: !!j.pendurado, cor: j.coracoes })),
    esp: (e.especiais ?? []).map((q) => [q.x, q.y, q.ativa]),
    fala: c?.fala ?? null, estat: c?.estat ?? null, cont: d.contagem() };
}).catch((err) => { if (!String(err).includes("Execution context")) console.log("   ler: " + String(err).slice(0, 200)); return null; });

/** a pessoa ingênua, pelo toque: dedo 1 no joystick, 2 no ⬆, 3 no ✋ */
class Pessoa {
  constructor(C, o, fase) { this.C = C; this.o = o; this.fase = fase; this.joy = null; this.dir = 0; this.pulo = 0; this.mao = false; this.hist = []; this.vista = null; this.vistaEm = 0; this.atendeu = {}; this.tMao = 0; }
  async iniciar() {
    this.cJoy = centro(await this.C.page.locator('#joystick').boundingBox());
    this.cPulo = centro(await this.C.page.locator('#bt-pulo').boundingBox());
    this.cMao = centro(await this.C.page.locator('#bt-mao').boundingBox());
  }
  async joystick(dir) {
    if (dir === this.dir) return;
    const T = this.C.toque, j = this.cJoy;
    if (dir === 0) { await T.soltar(1); this.dir = 0; return; }
    if (this.dir === 0) await T.baixar(1, j.x, j.y);
    await T.mover(1, j.x + dir * 30, j.y); await T.mover(1, j.x + dir * 60, j.y);
    this.dir = dir;
  }
  async apertarMao(segurar) {
    const T = this.C.toque;
    if (segurar) { if (!this.mao) { await T.baixar(3, this.cMao.x, this.cMao.y); this.mao = true; } return; }
    if (this.mao) { await T.soltar(3); this.mao = false; }
    await T.baixar(3, this.cMao.x, this.cMao.y); await pausa(60); await T.soltar(3);
  }
  async soltarMao() { if (this.mao) { await this.C.toque.soltar(3); this.mao = false; } }
  async passo(s, agora) {
    const i = s.eu, eu = s.j[i], ele = s.j[1 - i];
    this.hist.push({ t: agora, x: eu.x }); while (this.hist.length && agora - this.hist[0].t > 1200) this.hist.shift();
    const empacou = this.hist.length > 3 && agora - this.hist[0].t > 900 && Math.abs(eu.x - this.hist[0].x) < 0.3;
    // pedido do companheiro, com reação de pessoa (~300 ms de relógio)
    const f = s.fala;
    if ((f?.id ?? null) !== (this.vista?.id ?? null) || f?.acao !== this.vista?.acao) { this.vista = f; this.vistaEm = agora; }
    const pronto = f && agora - this.vistaEm > 300 ? f : null;
    if (pronto && !this.contado?.[pronto.id + pronto.acao]) { (this.contado ??= {})[pronto.id + pronto.acao] = 1; this.atendeu[pronto.acao] = (this.atendeu[pronto.acao] ?? 0) + 1; }
    let dir = 1, pular = false, mao = null;
    const acao = pronto?.acao;
    if (acao === 'parar') dir = 0;
    else if (acao === 'segurar') { dir = pronto.seta && Math.abs(pronto.seta.x - eu.x) > 0.5 ? Math.sign(pronto.seta.x - eu.x) : 0; if (dir === 0) mao = 'segurar'; }
    else if (acao === 'mao') {
      const perto = Math.abs(ele.x - eu.x) <= 1.2;
      if (perto && !ele.bolha) { dir = 0; mao = 'tocar'; }
      else dir = pronto.seta ? (Math.abs(pronto.seta.x - eu.x) > 0.4 ? Math.sign(pronto.seta.x - eu.x) : 0) : Math.sign(ele.x - eu.x);
    } else if (acao === 'ir' && pronto.seta) dir = Math.abs(pronto.seta.x - eu.x) > 0.3 ? Math.sign(pronto.seta.x - eu.x) : 0;
    else if (acao === 'saltar' && pronto.seta) { dir = Math.sign(pronto.seta.x - eu.x) || 1; pular = true; }
    else if (acao === 'pular') pular = true;
    if (eu.bolha) { dir = 0; pular = false; mao = null; }
    // o jeito de quem joga: olha a tela; pula parede e buraco à frente; espera a plataforma que anda; para na estrela
    if (!acao || acao === 'nada') {
      const F = this.fase, pt = F.portal;
      const estrelaAcima = pt.y > eu.y + 1 && Math.abs(eu.x - (pt.x + pt.w / 2)) < 9;
      if (eu.x > pt.x + 0.3 && eu.x < pt.x + pt.w - 0.3 && eu.y >= pt.y - 0.2 && eu.y < pt.y + pt.h) dir = 0;
      else if (estrelaAcima) {
        // a estrela está lá em cima e não dá para subir sozinho: vai até o parceiro e pede a mão
        if (Math.abs(ele.x - eu.x) > 1.0) dir = Math.sign(ele.x - eu.x);
        else { dir = 0; if (eu.chao && ele.chao && Math.abs(ele.y - eu.y) < 0.3 && agora - this.tMao > 900) { mao = 'tocar'; this.tMao = agora; } }
      } else if (eu.x > pt.x + pt.w - 0.3 && Math.abs(eu.x - pt.x) < 8) dir = -1;
      if (eu.imp > 0 && eu.chao) pular = true; // as mãos brilham: pula
      const topoEm = (x, y0) => { let melhor = null; for (const r of F.plat) if (x >= r.x - 0.05 && x <= r.x + r.w + 0.05) { const t = r.y + r.h; if (t <= y0 + 0.35 && (melhor === null || t > melhor)) melhor = t; } return melhor; };
      if (eu.chao && dir !== 0) {
        const parede = F.plat.some((r) => { const bx = dir > 0 ? r.x : r.x + r.w; return dir * (bx - eu.x) > 0 && dir * (bx - eu.x) < 0.9 && r.y < eu.y + 1 && r.y + r.h > eu.y + 0.3; });
        const chaoAFrente = topoEm(eu.x + dir * 1.2, eu.y);
        const buraco = chaoAFrente === null || chaoAFrente < eu.y - 1.5;
        if (parede) pular = true;
        else if (buraco) {
          // tem onde pousar a até 3,5 m? (fixa ou especial ativa)
          let pouso = false;
          for (let d = 1; d <= 3.5 && !pouso; d += 0.25) { const t = topoEm(eu.x + dir * d, eu.y + 1.2); if (t !== null && t > eu.y - 1.2) pouso = true; }
          s.esp.forEach(([qx, qy, at], k) => { const q = F.esp[k]; if (!at || !q) return; const w = q.w ?? 1, h = q.h ?? 0.3; const c = qx + w / 2; if (dir * (c - eu.x) > 0.5 && dir * (c - eu.x) < 3.2 && Math.abs(qy + h - eu.y) < 1.2) pouso = true; });
          const ida = dir;
          if (pouso) { pular = true; this.beira = 0; }
          else { dir = 0; this.beira ||= agora; } // espera na beira a plataforma chegar
          if (!pouso && agora - this.beira > 6000) { this.beira = 0; pular = true; dir = ida; } // cansa e tenta
        } else this.beira = 0;
      }
      if (empacou && eu.chao) pular = true;
      // a reclamação: parado na parede ao lado do companheiro, toca em ✋
      if (this.o.pedeMao && empacou && eu.chao && Math.abs(ele.x - eu.x) <= 1.2 && Math.abs(ele.y - eu.y) < 0.3 && agora - this.tMao > 700) { mao = 'tocar'; this.tMao = agora; }
    }
    await this.joystick(dir);
    if (mao === 'segurar') await this.apertarMao(true);
    else { await this.soltarMao(); if (mao === 'tocar' && agora - (this.tMaoT ?? 0) > 400) { this.tMaoT = agora; await this.apertarMao(false); } }
    if (this.pulo > 0 && agora > this.pulo) { await this.C.toque.soltar(2); this.pulo = 0; }
    if (pular && this.pulo === 0 && (eu.chao || eu.pend || acao === 'saltar')) { await this.C.toque.baixar(2, this.cPulo.x, this.cPulo.y); this.pulo = agora + 420; }
  }
  async parar() { await this.joystick(0); await this.soltarMao(); if (this.pulo) { await this.C.toque.soltar(2); this.pulo = 0; } }
}

/** joga o capítulo aberto até concluir; devolve a medida */
async function jogarCap(C, cap, tag, o) {
  await C.page.waitForFunction((n) => window.__edm?.cap === n, cap, { timeout: 90000 });
  await C.page.waitForFunction(() => window.__edm.companheiro()?.temMapa === true, null, { timeout: 30000 });
  await pausa(500);
  if (o.bruna && (await C.page.evaluate(() => window.__edm.eu())) !== 1) {
    checar(await tocar(C, '#bt-trocar'), `${tag}: ⇄ tocado`);
    await pausa(400);
  }
  const eu = await C.page.evaluate(() => window.__edm.eu());
  checar(eu === (o.bruna ? 1 : 0), `${tag}: jogando de ${eu === 1 ? 'Bruna' : 'Natan'} (assentos ${JSON.stringify(await C.page.evaluate(() => window.__edm.assentos()))})`);
  await C.page.evaluate((k) => window.__edm.acelerar(k), ACEL);
  const P = new Pessoa(C, o, fases[cap]); await P.iniciar();
  const t0 = Date.now(); let s = null, ult = null, quedas = 0, coracoesMin = 99, fotos = [0.25, 0.5, 0.75], bolhaEu = 0, tickIni = null;
  const viu = { mao: 0, segurar: 0 };
  for (;;) {
    s = await ler(C);
    if (!s) break;
    tickIni ??= s.tick;
    ult = s;
    if (s.conc) break;
    if (s.j[s.eu].bolha) bolhaEu++;
    coracoesMin = Math.min(coracoesMin, s.j[s.eu].cor ?? 99);
    await P.passo(s, Date.now());
    if (process.env.TRACE && s.tick - (P.tTrace ?? -999) >= 30) { P.tTrace = s.tick; console.log(`   t${(s.tick / 60).toFixed(1)} eu(${s.j[s.eu].x.toFixed(1)},${s.j[s.eu].y.toFixed(1)}${s.j[s.eu].chao ? ' chão' : ''}) comp(${s.j[1 - s.eu].x.toFixed(1)},${s.j[1 - s.eu].y.toFixed(1)}${s.j[1 - s.eu].bolha ? ' bolha' : ''}) joy ${P.dir} fala ${s.fala ? `${s.fala.acao}/${s.fala.nivel} "${s.fala.texto}"` : '-'}`); }
    if (fotos.length && s.cp >= Math.round(fotos[0] * 4)) { fotos.shift(); await foto(C, `${tag}_cp${s.cp}`); }
    if (Date.now() - t0 > LIMITE_S * 1000) break;
    await pausa(40);
  }
  await P.parar();
  const fim = ult;
  const concluiu = !!fim?.conc || (await C.page.waitForSelector('#concluido:not([hidden])', { timeout: 15000 }).then(() => true).catch(() => false));
  const ticks = fim ? fim.tick - (tickIni ?? 0) : 0;
  const e = fim?.estat ?? {}; const cont = fim?.cont ?? {};
  const m = { tag, cap, quem: o.bruna ? 'Bruna' : 'Natan', variante: o.pedeMao ? 'pedeMao' : 'normal', concluiu, segJogo: +(ticks / 60).toFixed(1), segReal: +((Date.now() - t0) / 1000).toFixed(0),
    maos: cont.maos ?? 0, superpulo: cont.superpulo ?? 0, puxouComp: e.puxou ?? 0, impulsosComp: e.impulsosDados ?? 0, placasComp: e.placas ?? 0, portaAbriu: cont['porta-abriu'] ?? 0,
    fio: Object.entries(cont).filter(([k]) => /fio/.test(k)).map(([k, v]) => `${k}:${v}`).join(' '), quedas: cont.cai ?? 0,
    atalho: Math.max(cont.atalho ?? 0, e.atalhos ?? 0), reagrupou: e.reagrupou ?? 0, motivos: e.motivos, dicas: e.dicas ?? 0, outrasManobras: e.outrasManobras ?? 0,
    estat: e, contagem: cont, atendeu: P.atendeu, quedaTicksBolhaEu: bolhaEu, estrelinhasCasal: fim?.casal };
  medidas.push(m);
  await foto(C, `${tag}_fim`);
  checar(concluiu, `${tag}: cap. ${cap} concluído pelo toque (${m.segJogo} s de jogo, ${m.segReal} s reais); mãos ${m.maos}, superpulo ${m.superpulo}, porta-abriu ${m.portaAbriu}, atalho ${m.atalho}; atendeu ${JSON.stringify(P.atendeu)}`);
  console.log(`   estat do companheiro: ${JSON.stringify({ ...e, trechos: undefined })}`);
  console.log(`   contagem: ${JSON.stringify(cont)}`);
  return m;
}

async function solo(nome, o) {
  const C = await celular(navegador, APARELHOS.android);
  await C.page.goto(base);
  await C.page.waitForSelector('#menu:not([hidden])');
  checar(await tocar(C, '#bt-solo'), `${nome}: toque em "Jogar sozinho"`);
  await C.page.waitForSelector('#quadrinhos:not([hidden])', { timeout: 20000 });
  await tocar(C, '#bt-pular');
  await C.page.waitForSelector('#mapa:not([hidden])', { timeout: 20000 });
  for (const cap of [...por, ...caps]) {
    await tocar(C, '#bt-jogar');
    let m;
    if (por.includes(cap)) {
      await C.page.waitForFunction((n) => window.__edm?.cap === n, cap, { timeout: 90000 });
      await pausa(500);
      await C.page.evaluate((l) => { window.__edm.acelerar(8); return window.__edm.roteiro(l); }, roteirosPor[cap].lista);
      await C.page.waitForSelector('#concluido:not([hidden])', { timeout: 300000 }).catch(() => {});
      m = { concluiu: true };
      console.log(`   cap. ${cap} passado com as entradas gravadas`);
    } else m = await jogarCap(C, cap, `${nome}_cap${cap}`, o);
    if (!m.concluiu) break;
    await C.page.waitForSelector('#concluido:not([hidden])', { timeout: 20000 }).catch(() => {});
    await tocar(C, '#bt-conc-continuar');
    await C.page.waitForSelector('#quadrinhos:not([hidden])', { timeout: 15000 }).catch(() => {});
    await tocar(C, '#bt-pular');
    await C.page.waitForSelector('#mapa:not([hidden])', { timeout: 20000 }).catch(() => {});
    await pausa(400);
  }
  checar(C.erros.length === 0, `${nome}: sem erros no console (${C.erros.slice(0, 3).join(' | ')})`);
  await C.ctx.close();
}

const visibilidade = (p, oculta) => p.evaluate((oculta) => {
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => oculta });
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (oculta ? 'hidden' : 'visible') });
  document.dispatchEvent(new Event('visibilitychange'));
}, oculta);
const noPrologo = (C) => C.page.evaluate(() => !document.querySelector('#quadrinhos').hidden).catch(() => false);

async function dupla(cenario) {
  const tag = `dupla_${cenario}`;
  const A = await celular(navegador, APARELHOS.iphone), B = await celular(navegador, APARELHOS.android);
  await A.ctx.grantPermissions(['clipboard-read', 'clipboard-write']);
  await A.page.goto(base); await B.page.goto(base);
  await A.page.waitForSelector('#menu:not([hidden])'); await B.page.waitForSelector('#menu:not([hidden])');
  checar(await tocar(A, '#bt-criar'), `${tag}: anfitrião toca em Criar sala`);
  await A.page.waitForFunction(() => /^[A-Z0-9]{5}$/.test(document.querySelector('#sala-codigo').textContent), null, { timeout: 30000 });
  const codigo = (await A.page.textContent('#sala-codigo')).trim();
  await tocar(A, '#bt-compartilhar'); await pausa(300);
  const copiado = await A.page.evaluate(() => navigator.clipboard.readText()).catch(() => '');
  checar(copiado.includes(`sala=${codigo}`), `${tag}: Compartilhar dá o link (${copiado})`);
  await foto(A, `${tag}_1_sala`);
  // vai para o WhatsApp
  const idA = [...clientes.keys()].find((k) => k.endsWith(codigo));
  await visibilidade(A.page, true); await pausa(300);
  if (cenario === 'socket') clientes.get(idA)?.getSocket()?.close();
  await A.cdp.send('Debugger.enable'); await A.cdp.send('Debugger.pause');
  const t0 = Date.now();
  await tocar(B, '#codigo'); await B.page.keyboard.type(codigo);
  checar(await tocar(B, '#bt-entrar'), `${tag}: convidado digita ${codigo} e toca em Entrar com o anfitrião fora do jogo`);
  const msgs = new Set();
  while (Date.now() - t0 < AUSENTE_S * 1000) { msgs.add((await B.page.textContent('#menu-erro').catch(() => '')).replace(/ ?\(\d+ s\)/, '')); await pausa(500); }
  await foto(B, `${tag}_2_convidado_esperando`);
  console.log(`   mensagens no convidado: ${[...msgs].filter(Boolean).map((x) => `"${x}"`).join(' | ')}`);
  await A.cdp.send('Debugger.resume'); await visibilidade(A.page, false);
  const tv = Date.now(); let conectou = false;
  while (Date.now() - tv < 30000) { if (await noPrologo(A) && await noPrologo(B)) { conectou = true; break; } await pausa(250); }
  const dt = (Date.now() - tv) / 1000;
  checar(conectou, `${tag}: anfitrião volta depois de ${AUSENTE_S} s e os dois chegam ao prólogo sozinhos (${dt.toFixed(1)} s depois da volta)`);
  medidas.push({ tag, cenario, conectouS: +dt.toFixed(1), mensagens: [...msgs].filter(Boolean) });
  if (conectou) {
    await tocar(A, '#bt-pular');
    await A.page.waitForSelector('#mapa:not([hidden])', { timeout: 20000 }).catch(() => {});
    await tocar(A, '#bt-jogar');
    const jogam = await Promise.all([A, B].map((C) => C.page.waitForFunction(() => window.__edm?.cap === 1, null, { timeout: 90000 }).then(() => true).catch(() => false)));
    checar(jogam.every(Boolean), `${tag}: os dois entram no cap. 1`);
    await pausa(1500);
    const e0 = await ler(A);
    const j = centro(await B.page.locator('#joystick').boundingBox());
    await B.toque.baixar(1, j.x, j.y); await B.toque.mover(1, j.x + 30, j.y); await B.toque.mover(1, j.x + 60, j.y);
    await pausa(2500); await B.toque.soltar(1); await pausa(800);
    const e1 = await ler(A), g = await B.page.evaluate(() => { const e = window.__edm.estado(); return e.jogadores.map((j) => [j.x, j.y]); });
    checar(e1 && e1.j[1].x - e0.j[1].x > 1, `${tag}: joystick do convidado move a Bruna no anfitrião (x ${e0?.j[1].x.toFixed(2)} → ${e1?.j[1].x.toFixed(2)})`);
    const desvio = e1 ? Math.max(...g.map((p, i) => Math.hypot(p[0] - e1.j[i].x, p[1] - e1.j[i].y))) : 99;
    checar(desvio < 0.75, `${tag}: posições iguais nos dois (desvio ${desvio.toFixed(2)} m)`);
    await foto(A, `${tag}_3_jogo_A`); await foto(B, `${tag}_3_jogo_B`);
  }
  checar(A.erros.length === 0 && B.erros.length === 0, `${tag}: sem erros no console (${[...A.erros, ...B.erros].slice(0, 3).join(' | ')})`);
  await A.ctx.close(); await B.ctx.close();
}

try {
  if (!so || so === 'solo') for (const v of variantes) for (const q of quem) await solo(`solo_${q}_${v}`, { bruna: q === 'bruna', pedeMao: v === 'pedeMao' });
  if (!so || so === 'dupla') { await dupla('congelado'); await dupla('socket'); }
} catch (e) { checar(false, `exceção: ${e.stack}`); }
finally {
  writeFileSync(`${saida}resumo.json`, JSON.stringify({ ok, res, medidas }, null, 1));
  await navegador.close(); srv.httpServer.close(); sinal?.close?.();
}
console.log(ok ? '\nTUDO OK' : '\nREPROVADO');
process.exit(ok ? 0 : 1);
