// E2E do companheiro do jogo no navegador (L6): "Jogar sozinho" → cap. 1 com o Companheiro (não o Seguidor), o mapa
// de apoio carregado sob demanda, e uma pessoa pelo TECLADO (segura →, toca no pulo o tempo todo e aperta E quando o
// companheiro pede a mão) passa a tampa (o companheiro na placa) e a caixa alta (mãos dadas) até a lanterna de x 60.
// Também: o balão do companheiro aparece, o rosto do parceiro abre o leque (Vem / Espera aí / Ajuda aqui) e o
// comando chega ao companheiro.
// Uso: node test/e2e/companheiro.mjs   (PORTA do vite preview, padrão 4853; antes: npx vite build)
import { createRequire } from 'node:module';
const { chromium, devices } = createRequire(import.meta.url)('/opt/node-tools/node_modules/playwright');
import { preview } from 'vite';
import { mkdirSync } from 'node:fs';

const porta = Number(process.env.PORTA ?? 4853);
const saida = new URL('../../test-out/companheiro/', import.meta.url).pathname; mkdirSync(saida, { recursive: true });
const pausa = (ms) => new Promise((r) => setTimeout(r, ms));
let ok = true; const checar = (c, msg) => { console.log(`${c ? 'OK ' : 'FALHOU'} ${msg}`); ok &&= !!c; };

const srv = await preview({ preview: { port: porta, host: '127.0.0.1', strictPort: true }, logLevel: 'error' });
const navegador = await chromium.launch();
const ctx = await navegador.newContext({ ...devices['Pixel 7 landscape'] });
const A = await ctx.newPage();
const erros = [];
A.on('pageerror', (e) => erros.push(e.message));
A.on('console', (m) => { if (m.type() === 'error') erros.push(m.text()); });
try {
  await A.goto(`http://127.0.0.1:${porta}/?q=baixa`);
  await A.waitForSelector('#menu:not([hidden])');
  await A.click('#bt-solo');
  await A.waitForSelector('#quadrinhos:not([hidden])', { timeout: 15000 });
  await A.click('#bt-pular');
  await A.waitForSelector('#mapa:not([hidden])', { timeout: 15000 });
  await A.click('#bt-jogar');
  await A.waitForFunction(() => window.__edm?.cap === 1, null, { timeout: 60000 });
  checar(JSON.stringify(await A.evaluate(() => window.__edm.assentos())) === '["pessoa","ia"]', 'solo: assentos ["pessoa","ia"]');
  await A.waitForFunction(() => window.__edm.companheiro()?.temMapa === true, null, { timeout: 20000 });
  checar(true, 'o Companheiro do jogo está no assento da Bruna e o mapa de apoio do cap. 1 carregou');

  // a pessoa pelo teclado: um laço na página manda as teclas a cada quadro (segura →, toca no pulo assim que pisa no
  // chão, aperta E quando o balão do companheiro pede a mão), como quem joga segurando para a frente
  await A.evaluate(() => {
    const tecla = (tipo, code) => window.dispatchEvent(new KeyboardEvent(tipo, { code }));
    tecla('keydown', 'ArrowRight');
    let pulando = 0, mao = 0;
    const laco = () => {
      const e = window.__edm?.estado(), c = window.__edm?.companheiro();
      if (!e || window.__pararPessoa) { tecla('keyup', 'ArrowRight'); return; }
      const j = e.jogadores[0];
      if (pulando > 0 && --pulando === 0) tecla('keyup', 'Space');
      else if (pulando === 0 && (j.noChao || j.impulso > 0)) { tecla('keydown', 'Space'); pulando = 8; }
      if (c?.fala?.acao === 'mao' && ++mao % 4 === 0) { tecla('keydown', 'KeyE'); tecla('keyup', 'KeyE'); }
      requestAnimationFrame(laco);
    };
    requestAnimationFrame(laco);
    window.__edm.acelerar(2);
  });
  const t0 = Date.now();
  let maxX = 0;
  while (Date.now() - t0 < 150000) {
    const s = await A.evaluate(() => { const e = window.__edm.estado(); return { x: e.jogadores[0].x, cp: e.checkpoint }; });
    maxX = Math.max(maxX, s.x);
    if (s.x > 61 && s.cp >= 1) break;
    await pausa(200);
  }
  await A.evaluate(() => { window.__pararPessoa = true; });
  const cont = await A.evaluate(() => window.__edm.contagem());
  const comp = await A.evaluate(() => window.__edm.companheiro());
  checar(maxX > 61, `a pessoa passou da tampa e da caixa alta (x máx ${maxX.toFixed(1)}; ${((Date.now() - t0) / 1000).toFixed(0)} s reais com o jogo a 2×)`);
  checar((cont['porta-abriu'] ?? 0) >= 1, `a tampa abriu com o companheiro na placa (porta-abriu ${cont['porta-abriu'] ?? 0})`);
  checar((cont.maos ?? 0) >= 1 && (cont.superpulo ?? 0) >= 1, `mãos dadas na caixa (maos ${cont.maos ?? 0}, superpulo ${cont.superpulo ?? 0})`);
  const log = await A.evaluate(() => window.__edm.baloes()?.log ?? []);
  const doComp = log.filter((b) => String(b.id).startsWith('comp:'));
  checar(doComp.length >= 1, `balões do companheiro: ${doComp.length} (${doComp.slice(0, 3).map((b) => `"${b.texto}"`).join(', ')})`);
  await A.screenshot({ path: saida + '1_depois_da_caixa.png' });

  checar((cont.atalho ?? 0) === 0, `sem Atalho da Dona Lume no trecho (atalho ${cont.atalho ?? 0}; trechos ${JSON.stringify(comp.estat.trechos)})`);
  // comandos pelo rosto do parceiro
  checar(!(await A.isVisible('#leque-comp')), 'o leque começa fechado');
  await A.click('#hud-p2 .rosto');
  await pausa(200);
  checar(await A.isVisible('#leque-comp'), 'tocar no rosto da Bruna abre o leque de comandos');
  await A.screenshot({ path: saida + '2_leque.png' });
  const n0 = comp?.estat?.comandos ?? 0;
  await A.click('#leque-comp button[data-cmd="espera"]');
  await pausa(300);
  const c2 = await A.evaluate(() => window.__edm.companheiro());
  checar(c2.estat.comandos === n0 + 1 && !(await A.isVisible('#leque-comp')), `"Espera aí" chegou ao companheiro (comandos ${c2.estat.comandos}) e o leque fechou`);
  await A.keyboard.press('KeyC');
  await pausa(300);
  const c3 = await A.evaluate(() => window.__edm.companheiro());
  checar(c3.estat.comandos === n0 + 2, `tecla C = "Vem!" (comandos ${c3.estat.comandos})`);
  checar(erros.length === 0, `sem erros na página (${erros.slice(0, 3).join(' | ')})`);
} catch (e) {
  checar(false, `exceção: ${e.message}`);
} finally {
  await navegador.close();
  srv.httpServer.close();
}
process.exit(ok ? 0 : 1);
