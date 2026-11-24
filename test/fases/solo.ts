// Roda um capítulo no modo solo: o JogadorSimples num assento e o Companheiro do jogo no outro.
import { Companheiro } from '../../src/core/companheiro/companheiro';
import { lerMapa, type MapaApoio, type MapaApoioJson } from '../../src/core/companheiro/apoio';
import { estadoInicial, passo } from '../../src/core/sim';
import type { Estado, Fase, Input } from '../../src/core/types';
import { JogadorSimples } from './humano';

const jsons = import.meta.glob<MapaApoioJson>('../../src/core/fases/apoio/cap*.json', { import: 'default', eager: true });
export const mapaDe = (cap: number): MapaApoio => lerMapa(jsons[`../../src/core/fases/apoio/cap${cap}.json`]);

export interface ResultadoSolo {
  concluida: boolean; segundos: number; atalhos: number; reagrupou: number; quedas: number; bolhas: number; voltas: number;
  estrelasHumano: number; estrelasComp: number; maos: number; superpulos: number; e: Estado; comp: Companheiro; humano: JogadorSimples;
  atalhosEm: number[]; log: string[];
  /** eventos do passo (sem pouso, tiro e estrelinha) com o tick e as posições dos dois */
  eventos: { t: number; ev: string; x: [number, number]; y: [number, number] }[];
  /** tempo de CPU do companheiro (ms, soma) */
  msIa: number;
  /** assento da pessoa e do companheiro no fim (depois do ⇄) */
  eu: 0 | 1; ia: 0 | 1;
}

export function jogarSolo(f: Fase, cap: number, eu0: 0 | 1, o: { limite?: number; pedeMao?: boolean; distraido?: boolean; /** troca de personagem (⇄) neste segundo */ trocarEm?: number; e?: Estado; log?: boolean; cada?: (e: Estado, c: Companheiro) => void } = {}): ResultadoSolo {
  const m = mapaDe(cap);
  let eu = eu0;
  const e = o.e ?? estadoInicial(f);
  const comp = new Companheiro(f, m);
  if (o.log) comp.depurar = (s) => r.log.push(`${(e.tick / 60).toFixed(2)}s ${s}`);
  let humano = new JogadorSimples(f, m, { pedeMao: o.pedeMao, distraido: o.distraido });
  let ia = (1 - eu) as 0 | 1;
  const r = { quedas: 0, bolhas: 0, voltas: 0, atalhos: 0, maos: 0, superpulos: 0, atalhosEm: [] as number[], log: [] as string[], eventos: [] as { t: number; ev: string; x: [number, number]; y: [number, number] }[], msIa: 0 };
  let ultimaFala = '';
  for (let t = 0; t < (o.limite ?? 900) * 60 && !e.concluida; t++) {
    if (o.trocarEm !== undefined && t === Math.round(o.trocarEm * 60)) {
      // ⇄: a pessoa passa a controlar o outro personagem e o companheiro assume o dela (memória limpa)
      eu = ia; ia = (1 - eu) as 0 | 1; comp.reiniciar(); humano = new JogadorSimples(f, m, { pedeMao: o.pedeMao, distraido: o.distraido });
    }
    const ents: [Input, Input] = [null!, null!];
    ents[eu] = humano.entrada(e, eu, comp);
    const t0 = performance.now();
    ents[ia] = comp.entrada(f, e, ia);
    r.msIa += performance.now() - t0;
    passo(f, e, ents);
    for (const ev of e.eventos) {
      if (!ev.startsWith('pouso') && !ev.startsWith('tiro') && !ev.startsWith('estrelinha')) r.eventos.push({ t: e.tick, ev, x: [e.jogadores[0].x, e.jogadores[1].x], y: [e.jogadores[0].y, e.jogadores[1].y] });
      if (ev.startsWith('caiu:')) r.quedas++;
      if (ev.startsWith('bolha:')) r.bolhas++;
      if (ev === 'volta-checkpoint') r.voltas++;
      if (ev === 'atalho') { r.atalhos++; r.atalhosEm.push(Math.round(e.jogadores[eu].x)); }
      if (ev.startsWith('maos:')) r.maos++;
      if (ev.startsWith('superpulo:')) r.superpulos++;
    }
    const fala = comp.fala ? `${comp.fala.id}/${comp.fala.acao}` : '';
    if (o.log && fala !== ultimaFala) { r.log.push(`${(e.tick / 60).toFixed(1)}s h(${e.jogadores[eu].x.toFixed(1)},${e.jogadores[eu].y.toFixed(1)}) c(${e.jogadores[ia].x.toFixed(1)},${e.jogadores[ia].y.toFixed(1)}) ${fala}`); ultimaFala = fala; }
    o.cada?.(e, comp);
  }
  return { ...r, concluida: e.concluida, segundos: e.tick / 60, reagrupou: comp.estat.reagrupou, estrelasHumano: e.jogadores[eu].estrelinhas, estrelasComp: e.jogadores[ia].estrelinhas, e, comp, humano, eu, ia };
}
