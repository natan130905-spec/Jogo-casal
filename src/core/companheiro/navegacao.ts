// Navegação genérica pelo mapa de apoio: o "piloto" que leva um personagem até um lugar da fase pulando degraus,
// vãos, plataformas que andam, ponteiros, bolhas, gelatinas e argolas, sem roteiro escrito à mão.
//
// Como funciona:
//   1. `Campo`: distância (em ligações) de cada nó do mapa de apoio até um alvo (Dijkstra ao contrário). Cada uso
//      escolhe quais tipos de ligação valem (o companheiro, sozinho, só 'solo'; o jogador também conta as de ajuda).
//   2. `preverCorpo`: a mesma física do passo (src/core/sim.ts) para UM corpo, com as plataformas especiais na posição
//      do tick futuro (as que dependem do tempo são exatas), sem bichinhos, fio nem parceiro. Custa ~1 µs por tick.
//   3. `Piloto`: perto da beira (ou em cima de uma plataforma especial), testa alguns pulos e "andar" pela previsão e
//      executa o que pousa num nó mais perto do alvo. Sem candidato bom, anda até a beira e espera (o ponteiro, o
//      trenzinho e a bolha voltam). No ar, corrige a direção pela previsão.
// Puro e determinístico: só lê a fase e o estado (sem relógio, sem sorteio, sem DOM).
import { moverEixo } from '../colisao';
import { especialNoTempo, retEspecial } from '../plataformas';
import { ARGOLA, DT, FISICA, quinaDosPes, solidos } from '../sim';
import type { DefEspecial, Estado, EstadoJogador, Fase, Input, Retangulo } from '../types';
import { noSobApoio, type LigApoio, type MapaApoio, type TipoLigacao } from './apoio';

const MEIA = FISICA.largura / 2;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

// ------------------------------------------------------------------------------------------------ campo
/** Custo de cada tipo de ligação (ajuda custa mais: o jogador prefere o caminho sozinho quando há um). */
export const CUSTO_LIG: Record<TipoLigacao, number> = { solo: 1, super: 6, fio: 6, porta: 6 };

export class Campo {
  /** distância até o alvo por nó (Infinity = sem caminho) */
  readonly d: Float64Array;
  /** menor distância entre os nós de cada plataforma especial (índice em fase.especiais) e de cada argola */
  readonly esp: Map<number, number> = new Map();
  readonly argola: Map<number, number> = new Map();
  /** `semPorta`: não conta as ligações por esta porta (a que se quer abrir) */
  constructor(readonly m: MapaApoio, alvos: readonly number[], readonly tipos: readonly TipoLigacao[] = ['solo'], readonly semPorta?: string) {
    const n = m.nos.length;
    const d = (this.d = new Float64Array(n).fill(Infinity));
    // ligações ao contrário
    const rev: { de: number; c: number }[][] = m.nos.map(() => []);
    for (let a = 0; a < n; a++) for (const l of m.lig[a]) if (this.vale(l)) rev[l.para].push({ de: a, c: this.custo(a, l.para, l.tipo) });
    // Dijkstra com fila simples (o maior mapa tem ~300 nós)
    const feito = new Uint8Array(n);
    const fila: number[] = [];
    for (const a of alvos) if (a >= 0 && a < n) { d[a] = 0; fila.push(a); }
    while (fila.length) {
      let k = 0;
      for (let q = 1; q < fila.length; q++) if (d[fila[q]] < d[fila[k]]) k = q;
      const u = fila[k]; fila[k] = fila[fila.length - 1]; fila.pop();
      if (feito[u]) continue;
      feito[u] = 1;
      for (const { de, c } of rev[u]) if (!feito[de] && d[u] + c < d[de]) { d[de] = d[u] + c; fila.push(de); }
    }
    for (let a = 0; a < n; a++) {
      const no = m.nos[a];
      if (no.k === undefined || !Number.isFinite(d[a])) continue;
      const mapa = no.tipo === 'argola' ? this.argola : no.tipo === 'fixo' ? null : this.esp;
      if (mapa) mapa.set(no.k, Math.min(mapa.get(no.k) ?? Infinity, d[a]));
    }
  }
  vale(l: LigApoio) { return this.tipos.includes(l.tipo) && !(this.semPorta && l.porta === this.semPorta); }
  /** custo da ligação a → b: o tipo mais um pouco da distância entre os nós (desempata nós a uma ligação do alvo) */
  custo(a: number, b: number, t: TipoLigacao) {
    const A = this.m.nos[a], B = this.m.nos[b];
    return CUSTO_LIG[t] + 0.08 * Math.abs((B.x0 + B.x1) / 2 - (A.x0 + A.x1) / 2) + 0.05 * Math.abs(B.y - A.y);
  }
  /** a melhor ligação saindo de a pelo campo (null = a é o alvo ou não tem caminho) */
  proximo(a: number): LigApoio | null {
    if (a < 0 || !(this.d[a] > 0) || !Number.isFinite(this.d[a])) return null;
    let best: LigApoio | null = null, bd = Infinity;
    for (const l of this.m.lig[a]) {
      if (!this.vale(l)) continue;
      const v = this.custo(a, l.para, l.tipo) + this.d[l.para];
      if (v < bd) { bd = v; best = l; }
    }
    return best;
  }
}

/** Nó (fixo) do mapa onde está quem está em pé em (x, y), ou o primeiro abaixo. */
export function noDe(m: MapaApoio, j: { x: number; y: number }): number {
  // em pé na quina ou no vão de uma porta aberta (até 0,9 m além do nó, na mesma altura): é o nó mais perto
  let melhor = -1, dm = Infinity;
  for (let k = 0; k < m.nos.length; k++) {
    const n = m.nos[k];
    if (n.tipo !== 'fixo' || Math.abs(n.y - j.y) > 0.1) continue;
    const fora = Math.max(n.x0 - j.x, j.x - n.x1, 0);
    if (fora <= 0.9 && fora < dm) { dm = fora; melhor = k; }
  }
  return melhor >= 0 ? melhor : noSobApoio(m, j.x, j.y, 0.08);
}

/** Distância de um lugar de pouso até o alvo do campo. */
export function distPouso(c: Campo, p: { x: number; y: number; plataforma: number; argola?: number }): number {
  if (p.argola !== undefined && p.argola >= 0) return c.argola.get(p.argola) ?? Infinity;
  if (p.plataforma >= 0) return c.esp.get(p.plataforma) ?? Infinity;
  const n = noDe(c.m, p);
  return n >= 0 ? c.d[n] : Infinity;
}

// ------------------------------------------------------------------------------------------------ previsão
export interface Corpo1 {
  x: number; y: number; vx: number; vy: number; noChao: boolean; plataforma: number; arTicks: number;
  lancado: boolean; semCorte: number; pulouSegurado: boolean; puloGuardado: number; impulso: number;
}
export type Politica = (t: number, c: Corpo1) => { x: number; jump: boolean; act?: boolean };
export interface Previsao {
  /** como terminou: pousou (no chão depois de sair dele), andou (o tempo acabou no chão), caiu (passou do fundo),
   *  argola (agarrou), ar (o tempo acabou no ar) */
  fim: 'pousou' | 'andou' | 'caiu' | 'argola' | 'ar';
  x: number; y: number; plataforma: number; argola: number; t: number;
  /** ficou no chão até o fim (andar sem sair do chão) */
  saiu: boolean;
}

export const corpoDe = (j: EstadoJogador): Corpo1 => ({
  x: j.x, y: j.y, vx: j.vx, vy: j.vy, noChao: j.noChao, plataforma: j.plataforma, arTicks: j.arTicks, lancado: j.lancado,
  semCorte: j.semCorte, pulouSegurado: j.pulouSegurado, puloGuardado: j.puloGuardado, impulso: j.impulso,
});

/** Retângulo da especial k no tick `tick` (null = inativa), a partir do estado de agora `e` (para 'cai'). */
function retNoTick(d: DefEspecial, k: number, e: Estado, tick: number, dtick: number): Retangulo | null {
  const p = especialNoTempo(d, tick * DT);
  if (p) return p.ativa ? { x: p.x, y: p.y, w: d.w, h: d.h } : null;
  const s = e.especiais[k];
  if (!s?.ativa) return null;
  if (d.tipo === 'cai') {
    if (s.s >= 2) return null;
    if (s.s === 1 && s.t + dtick * DT >= (d.espera ?? 0.6)) return null;
  }
  return retEspecial(d, s);
}

/**
 * Prevê o corpo do jogador `i` por até `max` ticks com a política dada (mesma física do passo para quem não está
 * em bolha, argola ou fio). Para no primeiro pouso depois de sair do chão, ao agarrar uma argola ou ao cair.
 */
export function preverCorpo(f: Fase, e: Estado, j: EstadoJogador, pol: Politica, max: number, solTodos: readonly Retangulo[] = solidos(f, e)): Previsao {
  const c = corpoDe(j);
  // só os sólidos ao alcance do voo (a 5,2 m/s, 150 ticks dão 13 m; com folga): o custo cai 3–5×
  const alc = (max / 60) * FISICA.velAndar + 2;
  const sol = solTodos.filter((r) => r.x <= j.x + alc && r.x + r.w >= j.x - alc);
  const defs = f.especiais ?? [];
  const argolas = f.argolas ?? [];
  let saiu = !c.noChao;
  let esperaArgola = j.esperaArgola;
  // só as especiais por perto (as que andam vão até ~10 m do lugar de agora)
  const ks: number[] = [];
  for (let k = 0; k < defs.length; k++) { const s = e.especiais[k]; if (s && Math.abs(s.x - j.x) < alc + 12) ks.push(k); }
  const pos = (tick: number, dt: number) => { const r: (Retangulo | null)[] = new Array(defs.length).fill(null); for (const k of ks) r[k] = retNoTick(defs[k], k, e, tick, dt); return r; };
  let antes: (Retangulo | null)[] = pos(e.tick, 0);
  for (let t = 0; t < max; t++) {
    const tick = e.tick + t + 1;
    const agora = pos(tick, t + 1);
    const inp = pol(t, c);
    const x = clamp(inp.x, -1, 1);
    // carregado pela especial
    if (c.noChao && c.plataforma >= 0) {
      const a = antes[c.plataforma], b = agora[c.plataforma];
      if (a && b) { moverEixo(c, FISICA.largura, FISICA.altura, sol, b.x - a.x, 0); c.y += b.y - a.y; }
    }
    if (inp.jump && !c.pulouSegurado) c.puloGuardado = 0;
    esperaArgola = Math.max(0, esperaArgola - DT);
    if (inp.act && !c.noChao && esperaArgola <= 0) {
      for (let k = 0; k < argolas.length; k++) {
        const g = argolas[k];
        if (Math.hypot(g.x - c.x, g.y - (c.y + ARGOLA.maos)) <= ARGOLA.alcance) return { fim: 'argola', x: c.x, y: c.y, plataforma: -1, argola: k, t, saiu: true };
      }
    }
    const alvo = x * FISICA.velAndar;
    const acel = (c.noChao ? FISICA.acelChao : FISICA.acelAr) * DT;
    c.vx += clamp(alvo - c.vx, -acel, acel);
    const coyote = !c.noChao && c.arTicks <= FISICA.coyote && c.vy <= 0;
    const guardado = c.puloGuardado >= 0 && c.puloGuardado <= FISICA.buffer + 1;
    if (guardado && (c.noChao || coyote)) {
      c.vy = c.impulso > 0 ? FISICA.impulsoPulo : FISICA.pulo;
      c.noChao = false; c.impulso = 0; c.puloGuardado = -1; c.arTicks = 99; c.semCorte = FISICA.puloMinimo;
    }
    if (!inp.jump && c.vy > 0 && !c.lancado && c.semCorte <= 0) c.vy *= FISICA.corte;
    c.semCorte = Math.max(0, c.semCorte - 1);
    if (c.puloGuardado >= 0) c.puloGuardado = c.puloGuardado > FISICA.buffer + 1 ? -1 : c.puloGuardado + 1;
    if (c.vy <= 0) c.lancado = false;
    c.pulouSegurado = inp.jump;
    c.impulso = Math.max(0, c.impulso - DT);
    c.vy = Math.max(-FISICA.velQuedaMax, c.vy - FISICA.gravidade * DT);
    const estavaNoChao = c.noChao;
    c.noChao = false;
    const naPlataforma = c.plataforma;
    c.plataforma = -1;
    const xAntes = c.x, dx = c.vx * DT, vxAntes = c.vx;
    if (moverEixo(c, FISICA.largura, FISICA.altura, sol, dx, 0) && !estavaNoChao) quinaDosPes(c as unknown as EstadoJogador, sol, xAntes + dx, vxAntes);
    const yAntes = c.y;
    moverEixo(c, FISICA.largura, FISICA.altura, sol, 0, c.vy * DT, true);
    if (!c.noChao && c.vy <= 0) {
      let melhor = -1, topoMelhor = -Infinity;
      for (const k of ks) {
        const r = agora[k];
        if (!r) continue;
        const topo = r.y + r.h, a = antes[k];
        const topoAntes = topo - (a ? r.y - a.y : 0);
        if (c.x + MEIA <= r.x || c.x - MEIA >= r.x + r.w) continue;
        const tol = naPlataforma === k ? 0.12 : 0.06;
        if (yAntes >= topoAntes - tol && c.y <= topo + 1e-3 && topo > topoMelhor) { melhor = k; topoMelhor = topo; }
      }
      if (melhor >= 0) {
        c.y = topoMelhor; c.vy = 0; c.noChao = true; c.plataforma = melhor;
        const d = defs[melhor];
        if (d.tipo === 'quicante') {
          c.vy = (d.forca ?? 15) * (inp.jump ? 1.2 : 1); c.noChao = false; c.plataforma = -1; c.lancado = true; c.arTicks = 99;
        }
      }
    }
    c.arTicks = c.noChao ? 0 : Math.min(99, c.arTicks + 1);
    c.x = clamp(c.x, 0.3, f.largura - 0.3);
    antes = agora;
    if (c.y < f.fundo) return { fim: 'caiu', x: c.x, y: c.y, plataforma: -1, argola: -1, t, saiu: true };
    if (!c.noChao) saiu = true;
    else if (saiu && t > 0) return { fim: 'pousou', x: c.x, y: c.y, plataforma: c.plataforma, argola: -1, t, saiu };
  }
  return { fim: c.noChao ? 'andou' : 'ar', x: c.x, y: c.y, plataforma: c.plataforma, argola: -1, t: max, saiu };
}

// ------------------------------------------------------------------------------------------------ piloto
/** Uma manobra escolhida: a política e até quando vale. */
interface Plano { pol: Politica; t: number; max: number; nome: string; destino: number }

/** Candidatos de pulo a partir do chão (ou de uma plataforma especial), na direção `dir`. */
function candidatosChao(dir: number, xAlvo: number, comArgola: boolean): { nome: string; pol: Politica; max: number }[] {
  const out: { nome: string; pol: Politica; max: number }[] = [];
  out.push({ nome: 'andar', max: 24, pol: () => ({ x: dir, jump: false }) });
  out.push({ nome: 'descer', max: 90, pol: () => ({ x: dir, jump: false }) });
  for (const seg of [4, 9, 16, 60]) {
    out.push({ nome: `pulo${seg}`, max: 150, pol: (t) => ({ x: dir, jump: t < seg, act: comArgola && t > 4 && (t & 1) === 0 }) });
    out.push({ nome: `pulo${seg}g`, max: 150, pol: (t, c) => ({ x: t < 2 ? dir : clamp((xAlvo - c.x) * 3 / 5.2, -1, 1), jump: t < seg, act: comArgola && t > 4 && (t & 1) === 0 }) });
  }
  for (const atraso of [8, 16]) out.push({ nome: `alto${atraso}`, max: 150, pol: (t) => ({ x: t < atraso ? 0 : dir, jump: t < 60 }) });
  out.push({ nome: 'reto', max: 150, pol: () => ({ x: 0, jump: true }) });
  return out;
}
/** Candidatos no ar (só a direção e se segura o pulo). */
function candidatosAr(): { nome: string; pol: Politica; max: number }[] {
  const out: { nome: string; pol: Politica; max: number }[] = [];
  for (const x of [1, 0.5, 0, -0.5, -1]) for (const jump of [true, false]) out.push({ nome: `ar${x}${jump ? 'p' : ''}`, max: 150, pol: () => ({ x, jump }) });
  return out;
}

export interface OpcoesPiloto {
  /** a cada quantos ticks testa os candidatos (padrão 3) */
  cada?: number;
  /** só testa os pulos a até esta distância da beira (m; padrão 2,2) */
  perto?: number;
}

/**
 * Leva o personagem `i` pelo campo até o alvo. `conduzir` devolve a entrada do tick; `parado` diz se ele chegou ao
 * nó do alvo (ou está esperando sem candidato bom). Não sabe de placas, mãos dadas nem fio: quem usa decide.
 */
export class Piloto {
  private plano: Plano | null = null;
  private tick = 0;
  /** ticks seguidos sem achar um candidato bom (esperando na beira) */
  esperando = 0;
  /** último candidato executado (depuração) */
  ultimo = '';
  constructor(readonly f: Fase, readonly m: MapaApoio, private o: OpcoesPiloto = {}) {}

  reiniciar() { this.plano = null; this.esperando = 0; }
  get executando() { return this.plano !== null; }

  /** Entrada para seguir o campo `c`. `xFinal`: onde parar dentro do nó do alvo (null = em qualquer lugar dele). */
  conduzir(e: Estado, i: 0 | 1, c: Campo, xFinal: number | null, tol = 0.35): Input {
    const j = e.jogadores[i];
    this.tick++;
    const NEU: Input = { x: 0, y: 0, jump: false, act: false, shoot: false };
    if (j.bolha) { this.plano = null; return NEU; }
    if (e.eventos.includes(`caiu:${i}`) || e.eventos.includes(`renasce:${i}`) || e.eventos.includes('volta-checkpoint')) this.plano = null;
    if (j.argola >= 0) return this.naArgola(e, j, c);
    if (j.pendurado) return { x: Math.sign(j.vx) || 1, y: 1, jump: true, act: false, shoot: false };
    // executando um plano: segue até pousar
    if (this.plano) {
      const p = this.plano;
      if ((j.noChao && p.t > 2) || p.t >= p.max) this.plano = null;
      else { const r = p.pol(p.t++, corpoDe(j)); return { x: r.x, y: 0, jump: r.jump, act: !!r.act, shoot: false }; }
    }
    const sol = solidos(this.f, e);
    const aqui = distPouso(c, j);
    if (!j.noChao) {
      // no ar sem plano (empurrão, caiu da beira): escolhe a direção pela previsão
      if (this.tick % 3 === 0) {
        const b = this.melhor(e, j, c, candidatosAr(), sol, Infinity);
        if (b) { this.plano = { ...b, t: 0, destino: b.d }; const r = b.pol(this.plano.t++, corpoDe(j)); return { x: r.x, y: 0, jump: r.jump, act: false, shoot: false }; }
      }
      return { x: 0, y: 0, jump: j.vy > 0, act: false, shoot: false };
    }
    if (aqui === 0) {
      this.esperando = 0;
      if (xFinal === null || Math.abs(xFinal - j.x) < tol) return NEU;
      return { x: clamp((xFinal - j.x) * 4 / 5.2, -1, 1), y: 0, jump: false, act: false, shoot: false };
    }
    // próximo nó pelo campo e a beira deste nó mais perto dele
    const n = j.plataforma >= 0 ? -1 : noDe(this.m, j);
    const pl = n >= 0 ? c.proximo(n) : null;
    const prox = pl ? pl.para : -1;
    const no = n >= 0 ? this.m.nos[n] : null;
    let xAlvo = j.x;
    if (prox >= 0) {
      const q = this.m.nos[prox];
      const cx = (q.x0 + q.x1) / 2;
      xAlvo = no ? clamp(cx, no.x0 + 0.05, no.x1 - 0.05) : cx;
      if (q.tipo !== 'fixo' && no) {
        // plataforma especial ou argola: espera na beira de onde ela passa
        xAlvo = clamp(q.x0 > no.x1 - 0.5 ? no.x1 - 0.1 : q.x1 < no.x0 + 0.5 ? no.x0 + 0.1 : cx, no.x0 + 0.05, no.x1 - 0.05);
      }
    }
    const dirProx = Math.sign((prox >= 0 ? (this.m.nos[prox].x0 + this.m.nos[prox].x1) / 2 : j.x) - j.x) || 1;
    // esperando há muito na beira sem pulo bom: varre um trecho para trás (outro lugar de saída, com corrida)
    if (this.esperando > 45 && no) {
      const k = ((this.esperando - 45) % 240) / 240, vai = k < 0.5 ? k * 2 : 2 - k * 2;
      xAlvo = clamp(xAlvo - dirProx * vai * 2.4, no.x0 + 0.05, no.x1 - 0.05);
    }
    const dir = Math.sign(xAlvo - j.x) || dirProx;
    const naEsp = j.plataforma >= 0;
    const perto = Math.abs(xAlvo - j.x) < (this.o.perto ?? 2.2) || naEsp || this.esperando > 45;
    // esperando há muito (o ponteiro dando a volta), testa a metade das vezes
    const cada = (this.o.cada ?? 3) * (this.esperando > 90 ? 2 : 1);
    if (perto && this.tick % cada === 0) {
      const alvoX = prox >= 0 ? (this.m.nos[prox].x0 + this.m.nos[prox].x1) / 2 : xAlvo;
      const comArgola = (this.f.argolas ?? []).some((g) => Math.abs(g.x - j.x) < 6 && g.y > j.y);
      const cands = [...candidatosChao(dirProx, alvoX, comArgola), ...(naEsp ? candidatosChao(-dirProx, alvoX, false) : [])];
      const b = this.melhor(e, j, c, cands, sol, aqui);
      if (b) {
        this.esperando = 0;
        this.plano = { ...b, t: 0, destino: b.d };
        this.ultimo = b.nome;
        const r = b.pol(this.plano.t++, corpoDe(j));
        return { x: r.x, y: 0, jump: r.jump, act: !!r.act, shoot: false };
      }
    }
    if (perto) this.esperando++;
    if (naEsp) {
      // em cima da especial: fica no meio dela
      const s = e.especiais[j.plataforma], d = this.f.especiais![j.plataforma] as { w: number };
      return { x: clamp((s.x + d.w / 2 - j.x) * 2 / 5.2, -1, 1) * 0.8, y: 0, jump: false, act: false, shoot: false };
    }
    const dx = xAlvo - j.x;
    return { x: Math.abs(dx) < 0.12 ? 0 : clamp(dx * 4 / 5.2, -1, 1), y: 0, jump: false, act: false, shoot: false };
  }

  /** O melhor candidato que pousa mais perto do alvo que `aqui` (empate: o que chega antes). */
  private melhor(e: Estado, j: EstadoJogador, c: Campo, cands: { nome: string; pol: Politica; max: number }[], sol: readonly Retangulo[], aqui: number) {
    let best: { nome: string; pol: Politica; max: number; d: number } | null = null, bd = aqui, bt = Infinity;
    for (const k of cands) {
      const p = preverCorpo(this.f, e, j, k.pol, k.max, sol);
      if (p.fim === 'caiu' || p.fim === 'ar') continue;
      if (k.nome === 'andar' && p.fim === 'andou' && p.plataforma < 0) {
        // andar: vale se passou para outro nó (porta que abriu, rampa)
      }
      const d = distPouso(c, p);
      if (d < bd - 1e-9 || (d === bd && d < aqui && p.t < bt)) { bd = d; bt = p.t; best = { ...k, d, max: Math.min(k.max, p.t + 2) }; }
    }
    return best;
  }

  /** Na argola: desce até o raio de balanço, bombeia e solta quando a previsão do voo pousa mais perto do alvo. */
  private naArgola(e: Estado, j: EstadoJogador, c: Campo): Input {
    const aqui = c.argola.get(j.argola) ?? Infinity;
    const bomba = j.vx >= 0 ? 1 : -1;
    if (j.raioArgola < 2.6) return { x: bomba, y: -1, jump: false, act: false, shoot: false };
    if (this.tick % 2 === 0) {
      // soltar agora: vy = max(vy, 0) + ARGOLA.soltar, vx × 1,1 (fio.ts)
      const solto = { ...j, vx: j.vx * 1.1, vy: Math.max(j.vy, 0) + ARGOLA.soltar, noChao: false, arTicks: 99, puloGuardado: -1, pulouSegurado: true };
      let melhor: Input | null = null, bd = aqui;
      for (const x of [1, -1, 0]) {
        const p = preverCorpo(this.f, e, solto, () => ({ x, jump: true }), 150);
        if (p.fim !== 'pousou') continue;
        const d = distPouso(c, p);
        if (d < bd) { bd = d; melhor = { x, y: 0, jump: true, act: false, shoot: false }; }
      }
      if (melhor) { this.plano = { pol: () => ({ x: melhor!.x, jump: true }), t: 1, max: 150, nome: 'soltar argola', destino: bd }; return melhor; }
    }
    return { x: bomba, y: 0, jump: false, act: false, shoot: false };
  }
}
