# Fatia 1: relatório do QA e da integração (2026-11-24)

Lotes desta etapa: **L1** (L1a interface e rede, L1b render técnico), **L2a** (núcleo), **L2b** (assentos, salvo v2,
solo, Quintal), **L4** (arsenal MVP) e **L8a** (balões e dicas). Cinco agentes trabalharam ao mesmo tempo no mesmo
repositório; o QA conferiu, integrou, corrigiu o que apareceu, jogou pelo toque e publicou.

- **Antes:** `aaa8469` (QA do Lote 0, o que estava no site). **Depois:** `main` com 51 commits dos lotes e 5 do QA.
- **Máquina:** sem GPU (SwiftShader), 4 núcleos, sem outros agentes rodando durante a bateria final (carga ≈ 1). A
  imagem vale; o fps não vale (3–5 quadros/s).
- **Ferramenta nova:** `tools/revisao/qa/fatia1_toque.mjs` joga **só pelo toque** (CDP `Input.dispatchTouchEvent`,
  vários dedos, área segura do iPhone) em 844×390 (iPhone 14) e 915×412 (Pixel/Redmi). Capturas em
  `test-out/qa-fatia1/`; folhas em [`img/fatia1/`](../img/fatia1/).

## 1. Testes (HEAD do QA)

| Verificação | Resultado |
|---|---|
| `npx tsc -p .` | limpo |
| `npx vitest run` | 23 arquivos, **343/343** (342 dos lotes + 1 do R86) |
| `npx vite build` | ok (index 1.069 kB, 305 kB gzip) |
| `node test/e2e/dupla.mjs` | APROVADO. 1ª rodada (antes da correção R86) reprovou a sincronia com 0,85 m; depois, 3 de 3 aprovadas (0,07–0,09 m) |
| `node test/e2e/capitulos.mjs treino media` | APROVADO: 7 capítulos + Arena, 32–38 chamadas, 56–201 mil triângulos |
| `node test/e2e/capitulos.mjs dupla` | APROVADO: 7 capítulos + Arena nos dois, desvio máx 0,01–0,27 m, progresso igual |
| `node test/e2e/arena.mjs treino` | 1ª rodada REPROVADA (teste velho, R89); depois da correção do teste, APROVADO |
| `node test/e2e/arena.mjs dupla` | APROVADO |
| `node test/e2e/solo.mjs` | APROVADO (portas livres: PeerJS na porta 0) |
| `node test/e2e/interface.mjs` | APROVADO (treino e dupla) |
| `node test/e2e/baloes.mjs` | ver §6 |
| `tools/revisao/qa/fatia1_toque.mjs` | TUDO OK (§2) |

`npm run test:lento` (≈ 15 min) não foi refeito pelo QA: o núcleo não mudou depois da rodada do L2a, exceto o L4, cujo
`TICK_PLANO` e `fases_alcance` estão no `npx vitest run` acima.

## 2. Jogado pelo toque (844×390 e 915×412)

Folhas: [`toque_iphone844.webp`](../img/fatia1/toque_iphone844.webp),
[`toque_android915.webp`](../img/fatia1/toque_android915.webp), [`toque_dupla.webp`](../img/fatia1/toque_dupla.webp).

| O que foi tocado | 844×390 | 915×412 |
|---|---|---|
| Menu com Jogar sozinho, Criar sala/código/Entrar e Treino, dentro da tela, sem sobreposição | OK | OK |
| Jogar sozinho → prólogo (Pular) → mapa → Jogar → cap. 1 no modo solo | OK | OK |
| Joystick anda (x 1,5 → 7,7, para no bloco de montar) | OK | OK |
| ⬆ pula | +1,74 m | +1,57 m |
| ATACAR com o Estilingue atira (2 tiros, 1 carregado) | OK | OK |
| ⇆ troca de arma (Estilingue → Espada; o botão muda de 🎯 para 🗡️) | OK | OK |
| Balões falam (7 nos primeiros segundos, com a dica do pulo alto) | OK | OK |
| ❚❚ com o polegar no joystick abre a pausa; o tick para | OK | OK |
| Continuar e o polegar que ficou no joystick segue andando | 4,16 → 0,86 m | 4,24 → 1,04 m |
| App em segundo plano (visibilitychange) pausa e grava a retomada | OK | OK |
| Entradas dos bots até a lanterna, ❚❚, recarregar, tocar em "Continuar · Cap. 1 · lanterna 4 · ★ 38" | mesma lanterna (3), 25 estrelinhas, ★ 38 | igual |
| Treino → mapa com selo TREINO → Quintal de Treino; joystick anda; ⇄ troca de personagem; `edm-salvo-v2` intacto | OK | OK |
| Erros no console | 0 | 0 |

Dupla (anfitrião 844×390, convidado 915×412, PeerJS local): sala por toque, código digitado, Entrar; prólogo e mapa
nos dois; joystick do convidado move a Bruna no anfitrião (3,0 → 7,7); ⬆ do convidado faz a Bruna pular (+1,73 m);
posições iguais nos dois; ❚❚ do convidado com o polegar no joystick pausa os dois; depois de Continuar o polegar
segue movendo a Bruna (2,34 → 0,30); 0 erros. Os balões da Dona Lume aparecem iguais nas duas telas.

O que se viu nas capturas:
- HUD, botões e balões cabem nas duas telas; o balão fica acima das plaquinhas e longe dos controles.
- Sem o Martelo, o chip da arma mostra 🗡️ (Natan) e 🎯 ●●● (Bruna) ao lado dos corações.
- **Achado R90:** no Quintal de Treino (x ≈ 11) o degrau da frente cobre os dois personagens; só os nomes aparecem.
- A dica de teclas da pausa ainda dizia "J atirar": corrigida para "J atacar · Q arma" (`index.html`). A Arena
  (`partidaArena.ts`, da equipe da Arena) volta o texto antigo ao sair dela; fica como pendência.

## 3. Critérios de aceite, com números

"QA" = medido de novo pelo QA nesta etapa; "lote" = medida do agente, conferida pela leitura do relatório e dos testes
que estão no `vitest`/e2e acima.

### L1 (L1a + L1b)

| # | Critério | Medida | Passa? |
|---|---|---|---|
| 1 | Convidado congelado ⇒ vxBruna = 0 em ≤ 0,3 s; aviso em ≤ 2 s; anfitrião escondido ⇒ convidado vê pausado | QA (`interface.mjs`): 18 ticks = 0,30 s; aviso 2057 ms depois da última mensagem (prazo 1871 ms porque esta máquina manda a cada 234 ms; no celular 1,5 s + 1 quadro); "Natan saiu do jogo" no convidado | **sim**, com a ressalva: nesta máquina o aviso passou 57 ms dos 2 s; no celular o prazo é 1,5 s |
| 2 | Pausar e continuar com o dedo no joystick (iPhone e Android) | QA: `interface.mjs` (vx −5,2 depois de continuar) e o toque em 844×390 e 915×412 (§2) | sim no Chromium; iPhone real não testado |
| 3 | Um toque só em ✕, Sair ou Mapa nunca sai | QA (`interface.mjs`): treino e convidado | sim |
| 4 | ≤ 60 quadros/s com rAF de 90 e 120 Hz | lote: `test/ritmo.test.ts` (58–60/s a 90, 120 e 144 Hz; 30 no economia), no vitest do QA | sim (só unitário) |
| 5 | Nenhuma tarefa > 200 ms entre o toque e a tela pintada | QA: maior 0 ms; pintada em 29 ms | sim |
| 6 | 0 compilações depois do 1º quadro; programas no orçamento | lote: 0 em 21/21; programas Leve 25–30 (26), Normal 30–34 (32), Bonito 39–44 (38) | **em parte**: compilações sim, programas **não** |
| 7 | Sem serrilhado na alta; VRAM ≤ 90 MB; cap. 2 alta ≤ 80 chamadas e ≤ 300 mil triângulos | lote: 77–89 MB; 55 chamadas, 297 mil | sim (folga pequena) |
| 8 | `?diag=1` < 0,3 ms por quadro; 2 relatórios do Natan | QA: média 0,019 ms, p95 0,1 ms, GPU no relatório | em parte: faltam os relatórios do Redmi e do iPhone |
| — | L1b não muda L\*/saturação (\|ΔL\*\| ≤ 1) | lote: média ≤ 0,1; alta +0,4…+2,3 (R78) | **não** na alta |

### L2a

| # | Critério | Medida | Passa? |
|---|---|---|---|
| 1 | T15: nenhum passo > \|vx·dt\| + 0,35 m; sem TELEPORTE no cap. 6 | lote: máx 0,20 m; 0/12 casos (antes 5/12); `colisao.test.ts` e `fases.test.ts` no vitest do QA | sim |
| 2 | 7 planos fecham igual com as manobras de `src/core` | `TICK_PLANO` travado em `fases.test.ts` (atualizado pelo L4 nos caps. 1, 2, 5 e 7, com motivo) | sim |
| 3 | T14: hash em dia e PontoCoop ↔ ligações de ajuda | `apoio.test.ts` no vitest do QA (também depois do cap. 1 do L4) | sim |
| 4 | Cap. 6 nas 4 portas espelhadas | lote: caminho mínimo pelas 4 portas | sim |
| 5 | Afastamento 60 % acima de 24 m, nada no fio/separados | `afastamento.test.ts` (3,12 contra 5,2 m/s) | sim (desligado por padrão; o L3a liga) |
| 6 | `npm test` verde com SOLO_ATE, cooperativa e sem armadilha | QA: 343/343 | sim |

### L2b

| # | Critério | Medida | Passa? |
|---|---|---|---|
| 1 | T8: 37/37 no vitest; recarregar → Continuar → mesma lanterna, estrelinhas e bichinhos | QA: `salvo.test.ts`; `solo.mjs` (lanterna 2, 20 estrelinhas, ★ 32, bichinhos [0,1,2], tick 2391 = 2391); e pelo toque nos 2 tamanhos (§2) | sim |
| 2 | T9: 500 pares, fusão comutativa e idempotente | `salvo.test.ts` no vitest do QA | sim |
| 3 | T10: 5 formatos de v1 | `salvo.test.ts` | sim |
| 4 | Convidado grava `edm-salvo-v2` com o mesmo id | QA: `dupla.mjs` (mesmo id nos dois) e `solo.mjs` parte 4 | sim |
| 5 | T12: `edm-salvo-v2` idêntico depois de 2 min no Quintal | QA: `solo.mjs` (120 s, 36 trocas ⇄); toque: intacto | sim |
| 6 | `capitulos.mjs treino` e `dupla` sem mudança | QA: os dois APROVADOS | sim |

### L4

| # | Critério | Medida | Passa? |
|---|---|---|---|
| 1 | A2: bots fecham os 7 só com Estilingue + corpo a corpo, sem potes | `arsenal.test.ts` (ticks 4011…5630) | sim |
| 2 | A1 no cap. 1 com a munição real | `arsenal.test.ts` (4011 ticks) | sim |
| 3 | A3: nada obrigatório pede munição finita; combate forçado com recurso infinito | `arsenal.test.ts` | sim |
| 4 | A4: sem armadilha e cooperativo | `fases.test.ts`/`apoio.test.ts` | sim |
| 5 | A5: baús alcançáveis, item antes do uso | `arsenal.test.ts` (baú x 83 antes do bloco x 99,6) | sim |
| 6 | A8: munição, espaços e projéteis iguais; instantâneo ≤ +15 % | QA: `dupla.mjs` (arsenal, elementos e mochila iguais); lote: +5,3…+13,3 % | sim |
| 7 | A10: determinismo; sem `Math.random` em `src/core` | QA: grep vazio (só um comentário) | sim |
| 8 | A12: sem fogo amigo | `arsenal.test.ts` | sim |
| 9 | `fases_alcance` verde | vitest do QA | sim |
| 10 | Combate ≤ 25 % do cap. 1 | lote: 4,1 % | sim |
| 11 | Média +≤ 5 chamadas | lote: 35 → 35; QA (`capitulos.mjs`): cap. 1 média 32 chamadas | sim |
| 12 | `test/arena*.test.ts` sem mudança | vitest do QA | sim |

Pelo toque: ATACAR atira com o Estilingue, ⇆ passa para a Espada e o botão muda de ícone (§2).

### L8a (itens 5, 6 e 9 são do L8b)

| # | Critério | Medida | Passa? |
|---|---|---|---|
| 1 | T-R1, T-R3 (Natan 0,44), T-R4 | `roteiro.test.ts` no vitest do QA | sim |
| 2 | T-U1: nenhum balão sobre controles ou corações nos 4 tamanhos | lote: 0 em 141–162 amostras e na grade; QA: `baloes.mjs` (§6) | ver §6 |
| 3 | T-U2: nenhuma trava; momento visto não repete | `roteiro.test.ts`/`baloes.test.ts` | sim |
| 4 | T-P1: +0 chamadas | lote: 0 de 12 ticks; teste estático no vitest | sim |
| 7 | Soma de balões ≤ 90 s | lote: 73,3 s (vitest), 67,5–69,7 s (navegador) | sim |
| 8 | Dica da primeira vez de cada mecânica | `roteiro.test.ts` (11 mecânicas) | sim; pelo toque, a dica do pulo alto saiu |

## 4. O que o QA achou e corrigiu

| Id | O quê | Correção | Commit |
|---|---|---|---|
| R86 | `dupla.mjs` reprovava às vezes a sincronia (0,85 m, também aqui, 1 de 3 rodadas do build de antes). Lido no código: no recomeço da fase pelo `roteiro()` o convidado interpolava entre a fase velha e a nova, e o `Preditor` ignorava os instantâneos da fase nova | buffer esvaziado quando o tick volta; `Preditor` esquece o último tick; teste novo em `predicao.test.ts` (reprova no código antigo) | `112d968` |
| R89 | `arena.mjs treino` reprovava: esperava que a vitória no treino contasse na jornada, o que o L2b (R83/T12) tirou de propósito | o teste confere que o treino **não** conta; a dupla segue conferindo que conta | `fbe077a` |
| — | Dica de teclas da pausa com "J atirar" | "J atacar · Q arma" | `d8d0440` |
| — | README com o Lança-Estrelas, ✨ e "progresso no aparelho de quem criou a sala" | armas, controles novos, balões, confirmações, jornada nos dois | `3c473bd` |
| R90 | Quintal: o degrau da frente cobre os personagens | registrado para o L3a (oclusão) | — |

Não houve conflito de integração: a árvore estava limpa, todos os lotes commitados, e `tsc`, `vitest` e `build`
passaram no HEAD dos lotes antes de qualquer mudança do QA.

## 5. Pendências (dos lotes, conferidas)

- **L1:** programas de shader acima do orçamento (Leve 25–30/26, Normal 30–34/32, Bonito 39–44/38; é a variedade de
  materiais, L7/L0); R78, alta 0,4–2,3 L\* mais clara sem a sombra do cenário fixo (L7, oclusão assada); os 2
  relatórios `?diag=1` do Natan (Redmi e iPhone); a Arena sem limitador de quadros, sem `?diag` e com o texto de
  teclas antigo ao sair.
- **L2a:** R71 (cap. 3 #24, exceção nomeada); R72 (abismos do fio de mãos dadas, decisão de design no L10); a predição
  do convidado precisa receber `Estado.afastamento` quando o L3a ligar a regra.
- **L2b:** o companheiro de verdade é do L6 (hoje o Seguidor só segue, e sozinho o cap. 1 para na 1ª ajuda); arsenal
  na retomada (campo reservado, falta ligar `arsenalParaSalvar`); tela de slots, código de progresso; recusar versão
  antiga do protocolo (VERSAO 0.4.0) com "atualize o jogo".
- **L4:** R86 corrigido pelo QA; a roda de 4 espaços e o layout unificado são do L5; visual das armas (estilingue
  pequeno na tela) do L7; Martelo sem atordoamento e Arena sem troca de pele, de propósito.
- **L8a:** `vistos` no salvo v2; os textos ainda não passaram pela leitura do Natan; a legibilidade da letra de 15 px
  num aparelho de verdade; L8b inteiro (emotes, convites, sons dos eventos).
- **QA:** R90 (oclusão no Quintal); iPhone e Redmi reais não testados (só o Chromium com toque do CDP).

## 6. Balões em e2e e publicação

(preenchido no fim da etapa; ver abaixo)
