// L6 · Companheiro controlado pelo jogo no modo solo (ARQUITETURA_MODOS §6; PLANO L6).
// O "jogador humano" é o JogadorSimples (test/fases/humano.ts): anda para a direita, pula os obstáculos e atende o
// que o companheiro pede (✋, segurar ✋, ir até a seta). Ele NÃO conhece o plano do companheiro.
//
// Aceite (pedido do jogador, 2026-11-24): os 7 capítulos concluídos no solo jogando de Natan e jogando de Bruna, sem
// o Atalho da Dona Lume nos caps. 1 e 2 e no máximo 1 atalho por capítulo nos outros; e o trecho reclamado (subir com
// a mão contando com o pulo da Bruna) passando.
import { describe, expect, it } from 'vitest';
import { Companheiro, PLANO_B } from '../src/core/companheiro/companheiro';
import { CAPITULOS } from '../src/core/fases/index';
import { estadoInicial, normalizarInput, passo } from '../src/core/sim';
import { INPUT_NEUTRO, type Input } from '../src/core/types';
import { posicionar } from './fases/bot';
import { JogadorSimples } from './fases/humano';
import { jogarSolo, mapaDe } from './fases/solo';

const NOMES = ['Natan', 'Bruna'] as const;
const relatorio: string[] = [];

describe('L6 · solo: o JogadorSimples + o companheiro concluem os 7 capítulos', () => {
  // duas pessoas: a que espera a ajuda e a que pede a mão sozinha (como quem reclamou)
  for (const pedeMao of [false, true]) for (const eu of [0, 1] as const) {
    for (const f of CAPITULOS) {
      const cap = f.capitulo;
      it(`cap. ${cap} jogando de ${NOMES[eu]} (companheiro: ${NOMES[1 - eu]})${pedeMao ? ', pedindo a mão' : ''}`, () => {
        const r = jogarSolo(f, cap, eu, { limite: 600, pedeMao });
        const ticks = r.e.tick;
        relatorio.push(`cap ${cap} · ${NOMES[eu].padEnd(5)}${pedeMao ? ' (pede ✋)' : '          '} · ${r.segundos.toFixed(1).padStart(6)} s · atalhos ${r.atalhos} · outras manobras ${r.comp.estat.outrasManobras} · dicas ${r.comp.estat.dicas} · reagrupou ${r.reagrupou} · quedas ${r.quedas} · estrelinhas pessoa ${r.estrelasHumano} / companheiro ${r.estrelasComp} · CPU do companheiro ${(1000 * r.msIa / ticks).toFixed(1)} µs/tick`);
        expect(r.concluida, `não concluiu; parou em x ${r.e.jogadores[eu].x.toFixed(1)}`).toBe(true);
        expect(r.atalhos).toBeLessThanOrEqual(cap <= 2 ? 0 : 1);
        // não rouba as estrelinhas: o companheiro pega menos que a pessoa
        expect(r.estrelasComp).toBeLessThan(r.estrelasHumano);
        // nunca as duas bolhas ao mesmo tempo (voltar à lanterna)
        expect(r.voltas).toBe(0);
      }, 120_000);
    }
  }
  it('relatório (tempos por capítulo e plano B)', () => {
    console.log(`\n[L6] solo com o companheiro\n${relatorio.join('\n')}`);
    expect(relatorio.length).toBe(28);
  });
});

/** O trecho da reclamação: cap. 1, caixa alta (x 52–58, 2,8 m). A pessoa aperta ✋ do lado do companheiro; ele pula
 *  com o impulso e, lá de cima, puxa a pessoa pela mão. */
describe('L6 · "subir com a mão contando com o pulo da Bruna" (cap. 1, caixa alta)', () => {
  for (const eu of [0, 1] as const) {
    const ia = 1 - eu;
    it(`jogando de ${NOMES[eu]}: ✋ da pessoa → superpulo do companheiro → ele puxa → a pessoa sobe`, () => {
      const f = CAPITULOS[0];
      const r = jogarSolo(f, 1, eu, { limite: 120, pedeMao: true });
      const naCaixa = (x: number) => x > 47 && x < 59;
      const ev = r.eventos.filter((v) => naCaixa(v.x[eu]));
      const k1 = ev.findIndex((v) => v.ev === `maos:${eu}`);
      expect(k1, 'a pessoa deu a mão ao lado da caixa').toBeGreaterThanOrEqual(0);
      const k2 = ev.findIndex((v, k) => k > k1 && v.ev === `superpulo:${ia}`);
      expect(k2, 'o companheiro pulou com o impulso').toBeGreaterThan(k1);
      expect(ev[k2].t - ev[k1].t, 'pulou a tempo (o impulso dura 0,6 s)').toBeLessThanOrEqual(36);
      const k3 = ev.findIndex((v, k) => k > k2 && v.ev === `maos:${ia}` && v.y[ia] > 2.7);
      expect(k3, 'lá de cima, o companheiro puxou pela mão').toBeGreaterThan(k2);
      const k4 = ev.findIndex((v, k) => k > k3 && v.ev === `superpulo:${eu}`);
      expect(k4, 'a pessoa subiu com o puxão').toBeGreaterThan(k3);
      const pousou = r.eventos.find((v) => v.t > ev[k4].t && v.ev === `pouso:${eu}`) ?? r.eventos.find((v) => v.t > ev[k4].t);
      expect(pousou).toBeDefined();
      expect(r.concluida).toBe(true);
      expect(r.atalhos).toBe(0);
      console.log(`[L6] caixa (${NOMES[eu]}): mão em ${(ev[k1].t / 60).toFixed(2)} s, superpulo do companheiro +${ev[k2].t - ev[k1].t} ticks, puxão +${((ev[k3].t - ev[k2].t) / 60).toFixed(2)} s, pessoa em cima +${((ev[k4].t - ev[k3].t) / 60).toFixed(2)} s`);
    }, 60_000);
  }

  it('sem a pessoa pedir: o companheiro dá o impulso e a pessoa sobe primeiro; depois ela o puxa (o inverso)', () => {
    const f = CAPITULOS[0];
    const r = jogarSolo(f, 1, 0, { limite: 120 });
    const ev = r.eventos.filter((v) => v.x[0] > 47 && v.x[0] < 59);
    const dar = ev.findIndex((v) => v.ev === 'maos:1');
    const sobe = ev.findIndex((v, k) => k > dar && v.ev === 'superpulo:0');
    const puxa = ev.findIndex((v, k) => k > sobe && v.ev === 'maos:0' && v.y[0] > 2.7);
    const vem = ev.findIndex((v, k) => k > puxa && v.ev === 'superpulo:1');
    expect([dar >= 0, sobe > dar, puxa > sobe, vem > puxa]).toEqual([true, true, true, true]);
  }, 60_000);
});

describe('L6 · plano B', () => {
  it('pessoa distraída na caixa alta: dica aos 20 s, outra manobra aos 45 s e o Atalho da Dona Lume aos 60 s', () => {
    const f = CAPITULOS[0];
    const m = mapaDe(1);
    const e = estadoInicial(f);
    posicionar(e, [50.8, 0.05], [48.5, 0.05]);
    const comp = new Companheiro(f, m);
    const pessoa = new JogadorSimples(f, m, { distraido: true });
    const marcas: Record<string, number> = {};
    for (let t = 0; t < 70 * 60; t++) {
      passo(f, e, [pessoa.entrada(e, 0, comp), comp.entrada(f, e, 1)]);
      const s = comp.estat;
      if (s.dicas && marcas.dica === undefined) marcas.dica = e.tick / 60;
      if (s.outrasManobras && marcas.outra === undefined) marcas.outra = e.tick / 60;
      if (e.eventos.includes('atalho')) { marcas.atalho = e.tick / 60; break; }
      marcas.cor0 = e.jogadores[0].coracoes; marcas.cor1 = e.jogadores[1].coracoes;
    }
    expect(marcas.dica).toBeGreaterThanOrEqual(PLANO_B.dica);
    expect(marcas.dica).toBeLessThan(PLANO_B.dica + 2);
    expect(marcas.outra).toBeGreaterThanOrEqual(PLANO_B.outraManobra);
    expect(marcas.outra).toBeLessThan(PLANO_B.outraManobra + 2);
    expect(marcas.atalho).toBeGreaterThanOrEqual(PLANO_B.atalho);
    expect(marcas.atalho).toBeLessThan(PLANO_B.atalho + 2);
    // o atalho levou os dois para cima da caixa, sem perder corações nem estrelinhas
    for (let k = 0; k < 20; k++) passo(f, e, [INPUT_NEUTRO, INPUT_NEUTRO]);
    for (const j of e.jogadores) { expect(j.y).toBeCloseTo(2.8, 1); expect(j.x).toBeGreaterThan(52); }
    expect([e.jogadores[0].coracoes, e.jogadores[1].coracoes]).toEqual([marcas.cor0, marcas.cor1]);
    console.log(`[L6] plano B na caixa: dica ${marcas.dica.toFixed(1)} s, outra manobra ${marcas.outra.toFixed(1)} s, atalho ${marcas.atalho.toFixed(1)} s`);
  });
});

describe('L6 · comportamento', () => {
  it('reagrupar e atalho só valem no aparelho que simula: a rede (normalizarInput) não deixa passar', () => {
    const n = normalizarInput({ x: 1, jump: true, reagrupar: true, atalho: { x: 50, y: 2 } });
    expect(n.reagrupar).toBeUndefined();
    expect(n.atalho).toBeUndefined();
  });

  it('T13: determinístico tick a tick (mesma partida duas vezes)', () => {
    const rodar = () => {
      const r = jogarSolo(CAPITULOS[0], 1, 0, { limite: 120 });
      return { tick: r.e.tick, x: r.e.jogadores.map((j) => j.x.toFixed(6)), ev: r.eventos.length };
    };
    expect(rodar()).toEqual(rodar());
  }, 60_000);

  it('⇄ no meio da fase: a pessoa passa a ser o outro personagem e o companheiro assume; a fase termina igual', () => {
    const r = jogarSolo(CAPITULOS[0], 1, 0, { limite: 300, trocarEm: 20 });
    expect(r.eu).toBe(1);
    expect(r.concluida).toBe(true);
    expect(r.atalhos).toBe(0);
  }, 60_000);

  it('luta: o companheiro usa as armas comuns (Estilingue e Espada) e não gasta munição rara', () => {
    const f = CAPITULOS[0], m = mapaDe(1), e = estadoInicial(f), comp = new Companheiro(f, m), p = new JogadorSimples(f, m);
    let atq = 0;
    for (let t = 0; t < 60 * 60 && !e.concluida; t++) {
      passo(f, e, [p.entrada(e, 0, comp), comp.entrada(f, e, 1)]);
      atq += e.eventos.filter((v) => v.startsWith('tiro:1') || v.startsWith('golpe:1')).length;
    }
    expect(atq).toBeGreaterThan(0);
    // só as armas do começo (corpo a corpo e Estilingue infinito): nenhuma reserva de munição foi usada
    expect(e.jogadores[1].arsenal.reserva.every((v) => v === 0)).toBe(true);
  }, 60_000);

  it('a pessoa vira bolha: o companheiro para no chão e ela renasce encostando nele', () => {
    const f = CAPITULOS[0], m = mapaDe(1), e = estadoInicial(f);
    posicionar(e, [10.5, 0.05], [5, 0.05]);
    for (let k = 0; k < 5; k++) passo(f, e, [INPUT_NEUTRO, INPUT_NEUTRO]);
    Object.assign(e.jogadores[0], { bolha: true, coracoes: 0, y: 4 });
    const comp = new Companheiro(f, m);
    let renasceu = -1, andou = 0;
    for (let t = 0; t < 8 * 60; t++) {
      const x0 = e.jogadores[1].x;
      passo(f, e, [INPUT_NEUTRO, comp.entrada(f, e, 1)]);
      if (e.jogadores[0].bolha) andou += Math.abs(e.jogadores[1].x - x0);
      if (e.eventos.includes('renasce:0')) { renasceu = t; break; }
    }
    expect(renasceu).toBeGreaterThan(0);
    expect(andou).toBeLessThan(0.5);
  });

  it('comandos: "espera" segura o companheiro no lugar; "vem" traz ele até a pessoa', () => {
    const f = CAPITULOS[0], m = mapaDe(1), e = estadoInicial(f);
    const comp = new Companheiro(f, m);
    comp.comandar('espera', e.tick);
    const anda: Input = { ...INPUT_NEUTRO, x: 1 };
    for (let t = 0; t < 120; t++) passo(f, e, [anda, comp.entrada(f, e, 1)]);
    expect(Math.abs(e.jogadores[1].x - 3)).toBeLessThan(0.3);
    comp.comandar('vem', e.tick);
    let chegou = -1;
    for (let t = 0; t < 12 * 60; t++) {
      passo(f, e, [INPUT_NEUTRO, comp.entrada(f, e, 1)]);
      if (!e.jogadores[1].bolha && Math.hypot(e.jogadores[1].x - e.jogadores[0].x, e.jogadores[1].y - e.jogadores[0].y) < 2) { chegou = t; break; }
    }
    expect(chegou).toBeGreaterThan(0);
    expect(chegou / 60).toBeLessThan(8);
  });

  it('comando "ajuda aqui" do lado de uma parede alta: o companheiro dá o impulso', () => {
    const f = CAPITULOS[0], m = mapaDe(1), e = estadoInicial(f);
    posicionar(e, [51.6, 0.05], [50.6, 0.05]);
    for (let k = 0; k < 10; k++) passo(f, e, [INPUT_NEUTRO, INPUT_NEUTRO]);
    const comp = new Companheiro(f, m);
    comp.comandar('ajuda', e.tick);
    let deu = false;
    for (let t = 0; t < 120 && !deu; t++) { passo(f, e, [INPUT_NEUTRO, comp.entrada(f, e, 1)]); deu = e.eventos.includes('maos:1'); }
    expect(deu).toBe(true);
    expect(e.jogadores[0].impulso).toBeGreaterThan(0);
  });
});
