# Registro de problemas e lições — Entre Dois Mundos

Mantido pela direção técnica. Cada entrada tem: **id**, **sintoma** (o que se vê), **causa** (*confirmada* = lida no
código ou medida; *hipótese* = ainda não provada), **correção** (com o estado e o lote do `PLANO.md`) e **teste que
impede a volta**. A última linha diz de onde veio. Entradas novas entram no fim, com o próximo número. Não se apaga
entrada: quando a correção chega, atualiza-se o estado e o commit.

Estados: **corrigido** (commit citado) · **em andamento** (sem commit) · **planejado** (lote) · **lição** (não é
defeito do jogo; é regra de trabalho).

Preenchido em 2026-11-24 com o que a etapa de diagnóstico encontrou (base `f6a32a9`).

---

## Imagem e arte

### R01 · Véu branco na qualidade alta
- **Sintoma:** a alta fica esbranquiçada, sem contraste e com menos cor que a média. No cap. 1, L\* 62,3 contra 51,9
  na média, saturação 0,47 contra 0,63 e % de sombra 8,3 contra 17,3.
- **Causa (confirmada por experimento):** o `UnrealBloomPass` (`pos.ts:16`, força 0,55, raio 0,65, limiar 0,82) age
  sobre a cena HDR antes da curva de tons. O céu do horizonte, o sol, os raios aditivos e as cascatas passam do limiar
  em áreas grandes, e o raio espalha o brilho pela tela. Desligando só o bloom, os 7 capítulos vão de L\* 49,4 para
  46,2 e a saturação de 0,581 para 0,632. Sombras, Standard × Lambert e névoa mudam ≤ 1 ponto.
- **Correção:** bloom seletivo marcado no alfa (só lanternas, janelas, cristais, estrelas e faíscas), a ¼ da
  resolução, força 0,3, raio 0,3, `?bloom=0` para medir. Estado: **em andamento** (L0, `src/render/pos.ts`, sem
  commit).
- **Teste que impede a volta:** `capturas.mjs` + `comparar.mjs` com alta × `?bloom=0`: \|ΔL\*\| ≤ 1,5 e Δsat ≥ −0,02
  nos 7 capítulos; alta × média: \|ΔL\*\| ≤ 3 e Δsat ≥ −0,03 (faixa no `ALVO`). A proposta é virar e2e de imagem
  no L9.
- Fonte: ARTE_DIAGNOSTICO §3 (C1); PESQUISA_ARTE_CAMERA §3.2.

### R02 · Lago azul-claro e vaga-lumes lavados
- **Sintoma:** o lago `#1a296b` (azul-marinho) aparecia como ≈ `#5970ad`.
- **Causa (confirmada no código):** `agua.ts:74` e `efeitos.ts:57` usavam `setHex(hex, LinearSRGBColorSpace)` com
  cores escritas em sRGB.
- **Correção:** cores do tema tratadas como sRGB; cascata e lago com a mesma curva de tons nas três qualidades.
  Estado: **corrigido** (`f4ccace`).
- **Teste que impede a volta:** proposto no L0: cor medida do lago na captura igual à do tema com ΔE ≤ 5. Ainda falta
  um vitest que proíba `LinearSRGBColorSpace` em `setHex` de cores de tema (grep).
- Fonte: ARTE_DIAGNOSTICO §3 (C5).

### R03 · A qualidade muda a composição
- **Sintoma:** no mesmo tick, a média e a alta mostram adereços diferentes no fundo (cap. 1: blocos verdes × bola e
  urso; cap. 5: outro castelo).
- **Causa (hipótese):** o sorteio dos adereços era consumido de forma diferente conforme a qualidade.
- **Correção:** uma semente por grupo de peças (`semear`), e a qualidade só acrescenta. Estado: **em andamento** (L0).
- **Teste que impede a volta:** `test/render_cenario.test.ts` (sem commit): a grama e os adereços da baixa estão no
  mesmo lugar na média e na alta.
- Fonte: ARTE_DIAGNOSTICO §0.4.

### R04 · Fundo pastel e claro demais (caps. 1, 5 e 6)
- **Sintoma:** de 10 % a 26 % da tela quase branca, contra 3,4 % na arte conceitual; o terço de cima vira uma parede
  clara e lisa.
- **Causa (confirmada por medida e no código):** silhuetas e névoa já pintadas em rosa e lilás claros (`tema.ts`,
  `silhuetas`), com L\* 75–90.
- **Correção:** paleta da ARTE §6.2 (silhuetas e névoa com L\* 35–55, campo `estilo` por capítulo). Estado: **em
  andamento** (L0).
- **Teste que impede a volta:** `comparar.mjs` com % quase branco ≤ 4 e L\* do capítulo ±6.
- Fonte: ARTE_DIAGNOSTICO §2.2 e §4.1.6.

### R05 · Sombra dos personagens borrada (sem "cel")
- **Sintoma:** a sombra dos personagens é um degradê suave, não as faixas de desenho animado.
- **Causa (confirmada no código):** `personagem.ts:337` usa `LinearFilter` no `gradientMap` de 3 tons.
- **Correção:** `NearestFilter` e sombra colorida do capítulo. Estado: **planejado** (L7).
- **Teste que impede a volta:** retrato (`test/retrato/`): 3 faixas de tom distintas medidas no rosto. Proposta: um
  vitest que confere `minFilter`/`magFilter === NearestFilter` no material do personagem.
- Fonte: ARTE_DIAGNOSTICO §4.1.8.

### R06 · "Blocos com enfeites": o mesmo chão em todos os mundos
- **Sintoma:** floresta, quarto, cidade do relógio e reino dos doces têm a mesma laje com bordas caídas, só
  recolorida; arestas retas e enfeites espalhados de forma regular.
- **Causa (confirmada no código):** `cenario.ts:62` (`penhasco` = caixa deformada) e `aderecos.ts:3` ("o chão… é o
  mesmo, com a paleta do tema").
- **Correção:** `Kit.chao()` por capítulo (tapete, trilho e livros no 1; raízes no 2; pedra e engrenagem no 3; areia
  e píer no 4; bolo no 5; cristal e runa no 6; ilhas com raízes no 7), marcos e primeiro plano. Estado: **planejado**
  (L7 no cap. 1; L10 nos outros).
- **Teste que impede a volta:** revisão cega (5 de 5 acertam o capítulo por um recorte só do chão); medida de % de
  tampo ≤ 12 %.
- Fonte: ARTE_DIAGNOSTICO §4.1; PESQUISA_ARTE_CAMERA §0.4.

### R07 · Personagens pequenos
- **Sintoma:** 17,9 % da altura da tela juntos, 10,5 % a 8 m e 6,4 % a 20 m (22–25 px). Nos 10 % piores momentos,
  31–33 px. Na arte conceitual são ≈ 21–23 %.
- **Causa (confirmada pela geometria e pela projeção):** câmera compartilhada no meio dos dois, com distância
  `clamp(6 + 0,9·sep, 7,6, 22)` e FOV 42° (`cena.ts:294–302`).
- **Correção:** câmera por celular, com o personagem a 23 %, os dois enquadrados até 8 m, zonas de câmera e
  indicador do parceiro. Estado: **planejado** (L3a).
- **Teste que impede a volta:** altura projetada entre 21 % e 25 % nos pontos normais e ≥ 15 % no pior caso
  (`capturar_camera.mjs` e `capturas.mjs --eu`).
- Fonte: PESQUISA_ARTE_CAMERA §3.1; PLAYTEST §3.5; ARTE_DIAGNOSTICO §0.3.

### R08 · A câmera mostra o tampo das plataformas como um tabuleiro
- **Sintoma:** de 25 % a 35 % do quadro é uma área chapada de uma cor só (caps. 1 e 5), estimado nas capturas.
- **Causa (confirmada no código):** a câmera fica ≈ 2,5 m acima e olha ≈ 9° para baixo, e a faixa de chão tem 4 m
  de fundo.
- **Correção:** olho a 1,7 m sem inclinar, pés a 30 % da tela, chão como faixa fina. Estado: **planejado** (L3a e
  L7).
- **Teste que impede a volta:** % de tampo ≤ 12 % (máscara por normal na ferramenta de capturas, a criar no L7).
- Fonte: PESQUISA_ARTE_CAMERA §0.4; ARTE_DIAGNOSTICO §4.1.2.

## Movimento e fases

### R09 · Pulo sem tolerância (sem coyote time nem jump buffer)
- **Sintoma:** apertar 1 tick depois de sair da quina faz cair; apertar 1 tick antes de pousar e segurar não pula.
- **Causa (confirmada, medida 0 tick):** `sim.ts` exigia `noChao` no tick e `pulouSegurado` ficava verdadeiro no ar.
- **Correção:** coyote 6 ticks e buffer 7 ticks. Estado: **corrigido** (`572e276`).
- **Teste que impede a volta:** `test/sim.test.ts` trava os números (`NUCLEO.md`).
- Fonte: AUDITORIA_MOVIMENTO §3.

### R10 · Toque rápido sobe pouco
- **Sintoma:** um toque de 1 tick subia 0,73 m e um de 100 ms, 1,23 m (70 % do pulo).
- **Causa (confirmada):** corte `vy *= 0,88` desde o primeiro tick sem o botão.
- **Correção:** o corte só vale depois de 8 ticks (pulo mínimo 1,38 m). Estado: **corrigido** (`572e276`).
- **Teste que impede a volta:** `test/sim.test.ts`.
- Fonte: AUDITORIA_MOVIMENTO §1.

### R11 · Pisão sem segurar quicava 0,47 m
- **Sintoma:** pisar num bichinho sem segurar o pulo dava um quique fraco.
- **Causa (confirmada no código):** `sim.ts:265` dava `vy = 9` mas não ligava `lancado`, e o corte derrubava o quique.
- **Correção:** `lancado = true` no pisão. O quique solto vai a 1,27 m. Estado: **corrigido** (`572e276`).
- **Teste que impede a volta:** `test/sim.test.ts`.
- Fonte: AUDITORIA_MOVIMENTO §3.4.

### R12 · Sem correção de quina para os pés
- **Sintoma:** quem chegava 1 cm abaixo do topo de um degrau batia na parede e caía; o degrau máximo era 1,74 m.
- **Causa (confirmada):** não existia a regra.
- **Correção:** no ar, contra a parede, o corpo sobe para um topo até 0,20 m acima dos pés (com vy ≤ 4). O degrau
  máximo passa a 1,90 m. Estado: **corrigido** (`572e276`).
- **Teste que impede a volta:** `test/sim.test.ts`.
- Fonte: AUDITORIA_MOVIMENTO §3.

### R13 · Lição: a quina da cabeça de 0,20 m quebra o capítulo 3
- **Sintoma:** com a proposta de 0,20 m (no lugar de 0,32), o cap. 3 ficou com 206 pares de posições sem saída e os
  bots pararam em x 164,7.
- **Causa (confirmada por medida):** um trecho do cap. 3 depende do deslize de 0,32 m.
- **Correção:** fica 0,32 m (comentado em `colisao.ts`) até o trecho ser redesenhado no R3 (L10). Estado: **lição**.
- **Teste que impede a volta:** `fases.test.ts` (bots vencem) e o "sem armadilha" do grafo. **Regra:** mudança de
  física só com nova rodada de alcance.
- Fonte: NUCLEO.md (tabela de 2026-11-24).

### R14 · Com o coyote, os abismos do fio passavam sozinhos
- **Sintoma:** pulo correndo da ponta do galho (cap. 2, x 44) e da ponte de luz (cap. 7, x 72) pousava do outro lado
  sem o fio.
- **Causa (confirmada pela busca):** um vão de 5,6 m com 3 m de queda passou a ser vencível, porque o coyote dá
  ≈ 0,52 m a mais.
- **Correção:** abismos do fio com 6,2 m (caps. 2, 4 e 7). Estado: **corrigido** (`7cca84c`).
- **Teste que impede a volta:** `test/fases/alcance_teste.ts` (`SOLO_ATE`: sozinho, a busca não passa da primeira
  ajuda). **Regra:** todo movimento novo (planar, gancho, pulo duplo) roda esse teste de novo.
- Fonte: commit `7cca84c`; LEIAME das fases.

### R15 · Estrelinhas das gelatinas fora da trajetória real
- **Sintoma:** estrelinhas do cap. 5 (#6–9, #31–38) só saíam por 17 a 64 combinações; o quique segurado passava 2 m
  acima.
- **Causa (confirmada):** o arco foi desenhado por fórmula (`arco()`), não pela trajetória simulada.
- **Correção:** recolocadas sobre a trajetória gravada. Estado: **corrigido** (`f79a88a`).
- **Teste que impede a volta:** `fases_alcance*.test.ts` (folga ≥ 15 no CI) e a regra no LEIAME ("estrelinha de pulo
  especial vai na trajetória simulada"). No `test:lento` (L2a), folga ≥ 100.
- Fonte: AUDITORIA_MOVIMENTO §2.3.

### R16 · Estrelinhas acima da tela
- **Sintoma:** cap. 3 #31/#32 ficavam 2,55 m acima da tela com a dupla no chão; cap. 5 #14, 0,38 m acima.
- **Causa (confirmada pela projeção da câmera):** posições altas para a câmera de 42° a 7,6 m.
- **Correção:** relógio grande à vista e posições revistas. Estado: **corrigido para a câmera antiga** (`f79a88a`);
  **refazer com a câmera nova** (L3a).
- **Teste que impede a volta:** `visibilidade.ts` com a câmera do render no `test:lento`, mais a lista aprovada de
  segredos.
- Fonte: AUDITORIA_MOVIMENTO §2.3.

### R17 · Estrelinhas "de dupla" sem aviso
- **Sintoma:** 6 estrelinhas (cap. 1 #22–24; cap. 2 #18–20) só saem com mãos dadas; no treino e no solo não saem e
  nada avisa.
- **Causa (confirmada pela busca):** são segredos de dupla de propósito, sem sinal na tela.
- **Correção:** marca de mãos dadas a até 6 m (`marcas: [{ tipo: 'maos-dadas' }]`). Estado: **corrigido**
  (`f79a88a`). No solo, o companheiro dá a mão (L6).
- **Teste que impede a volta:** lista aprovada de estrelinhas só em dupla em `fases_alcance*.test.ts` (uma nova quebra
  o teste).
- Fonte: AUDITORIA_MOVIMENTO §2.3.

### R18 · Medidas do pulo erradas nos documentos
- **Sintoma:** LEIAME e comentários diziam de 5 a 15 cm a mais que o real (≈ 1,8 m; 4,5 m; 3,75/5,4 m).
- **Causa (confirmada):** valores escritos à mão, não medidos.
- **Correção:** números medidos em `NUCLEO.md` e no LEIAME. Estado: **corrigido** (`3754f5b`).
- **Teste que impede a volta:** `test/sim.test.ts` trava a envoltória. **Regra:** documento cita o número do teste.
- Fonte: AUDITORIA_MOVIMENTO §1.

### R19 · O convidado vê o próprio personagem com ≈ 220 ms de atraso
- **Sintoma:** a Bruna precisa pular ≈ 1 m antes da quina que vê; "não alcanço" no celular dela.
- **Causa (confirmada pela medida e pelo código):** não há predição local; o instantâneo sai a cada 3 ticks e o
  convidado interpola 100 ms no passado (`partida.ts:136`). São 220 ms com rede de 0 ms e ≈ 2 × latência + 130 ms no
  celular. A 5,2 m/s isso dá 1,1–1,4 m.
- **Correção:** predição do próprio personagem, entradas com tick e redundância, coyote de rede. Estado:
  **planejado** (L3b; canal não confiável no L13).
- **Teste que impede a volta:** `latencia.mjs`: mediana do convidado ≤ anfitrião + 2 quadros; `medir.mjs rede` com
  150 ms: reação ≤ 1 quadro.
- Fonte: AUDITORIA_MOVIMENTO §4; TECNICO_DESEMPENHO §10.

### R20 · Teleporte no capítulo 6
- **Sintoma:** um superpulo de mãos dadas para a esquerda, saindo de x 30,4–30,71, leva o Natan de x 29,5 a x 66,1 em
  1 tick e pula as duas portas espelhadas.
- **Causa (confirmada e reproduzida tick a tick):** em `moverEixo` (`colisao.ts`), o empurrão de quina deixa o corpo
  1e-4 m dentro do piso vizinho (o vão de 0,6 m é igual à largura do corpo). A resolução horizontal escolhe o lado pela
  direção do movimento, não pela menor penetração, e encadeia o empurrão até o fim do piso de 34 m. Isso também cria
  uma ligação falsa no grafo de alcance.
- **Correção:** resolver pelo lado de menor penetração; empurrão de quina só para lugar livre. Estado: **corrigido**
  (L2a, `ac61f15`). Os 7 planos de bots fecham no mesmo tick e com o mesmo rastro de posições; a ligação falsa 0 → 2
  do cap. 6 sumiu do grafo (o caminho mínimo voltou às 4 portas espelhadas + o muro, `test/apoio.test.ts`). Efeito
  colateral medido: a colisão dos bichinhos usa a mesma função, e no cap. 7 os bots pegam 39 estrelinhas em vez de 38
  (uma estrelinha solta por bichinho cai noutro lugar), sem mudar tick nem posições dos jogadores.
- **Teste que impede a volta:** T15: nos 7 planos, nenhum passo move o corpo mais que \|vx·dt\| + 0,35 m na horizontal
  (`fases.test.ts`; maior medido 0,20 m no cap. 3, o deslize da quina da cabeça); `teleporte_cap6.ts` como caso fixo
  e 3 casos de `moverEixo` (`test/colisao.test.ts`, 3 de 4 reprovam com o código antigo).
- Fonte: ARQUITETURA_MODOS §3.

## Armas e combate

### R21 · Munição finita trava capítulos; combate forçado no cap. 3
- **Sintoma (medido nos bots):** sem nenhum tiro, os caps. 3, 5 e 7 não fecham; o cap. 7 não fecha nem com 20 tiros
  por jogador (27 de 80 tiros batem no Rei fechado).
- **Causa:** **confirmada** no cap. 3 (o espinhudo de x 87 patrulha sob uma tábua com a face de baixo a 1,3 m: não dá
  para pular por cima) e no cap. 7 (o Rei só leva dano aberto). **Hipótese** no cap. 5 (os bots não desviam na chuva
  de bichinhos).
- **Correção:** regra do recurso infinito (Estilingue de 3 pedrinhas que voltam e corpo a corpo); tiro defendido vira
  miçanga; lista de combate forçado (`COMBATE_FORCADO` em `src/core/arsenal.ts`). Estado: **corrigido** (L4,
  `f71834d`): os 7 capítulos fecham com os bots só com o Estilingue ∞ e o corpo a corpo, potes desligados; no cap. 7
  o Rei cai em 5630 ticks (28 pedrinhas defendidas viram miçanga, nenhuma "perdida").
- **Teste que impede a volta:** A2 e A3 em `test/arsenal.test.ts` (7 capítulos sem potes; nos pontos de combate
  forçado os dois sempre têm Estilingue + corpo a corpo; elemento que abre porta só com recurso infinito; bloco
  rachado nunca obrigatório e com o baú do Martelo antes).
- Fonte: DESIGN_ARMAS §1.2 e §6.

## Modos, salvamento e rede

### R22 · Não existe campanha solo
- **Sintoma:** a campanha só começa com o convidado conectado; o "treino" deixa o outro personagem parado; sozinho,
  nenhum capítulo passa da primeira ajuda (22 % a 43 % do comprimento).
- **Causa (confirmada no código):** `iniciarSessao()` só em `aoMudarEstado('conectado')` (`main.ts:272–273`);
  `INPUT_NEUTRO` no outro assento (`partida.ts:150`).
- **Correção:** assentos, campanha sem sala e companheiro controlado pelo jogo. Estado: **em parte** — L2b
  (`6191def`, `d7c86a3`): `src/core/assento.ts`, laço da partida com `assentos[i].entrada(...)`, menu com "Jogar
  sozinho" que abre a campanha sem sala e o `Seguidor` provisório no outro assento (anda atrás, pula degrau e vão; não
  coopera). L6 (`528478e`, `5827c93`, `de218cf`): o `Companheiro` do jogo (`src/core/companheiro/companheiro.ts`)
  ocupa o assento no lugar do Seguidor: placa, porta dupla, mãos dadas nos dois sentidos, fio, luta, bolha, plano B e
  comandos. Estado: **corrigido** (ver R95).
- **Teste que impede a volta:** `test/assento.test.ts`; `test/e2e/solo.mjs` (modo solo, assentos `['pessoa','ia']`,
  nenhum pedido ao PeerJS, a Bruna segue); `test/companheiro.test.ts` (os 7 capítulos no solo, nos dois sentidos) e
  `test/e2e/companheiro.mjs`.
- Fonte: ARQUITETURA_MODOS §0–1; AUDITORIA_MOVIMENTO §5.

### R23 · O progresso fica só no aparelho de quem criou a sala
- **Sintoma:** se a Bruna criar a sala, a jornada recomeça do zero; o convidado zera os capítulos ao entrar.
- **Causa (confirmada no código):** só o anfitrião grava (`main.ts:224`); o convidado recebe `capitulos: {}`
  (`main.ts:342`).
- **Correção:** salvo v2 do casal com fusão por união, máximo e OU, gravado nos dois aparelhos (`'salvo'` nos dois
  sentidos; o anfitrião que ainda não jogou nenhuma fase adota a do convidado). Estado: **corrigido** (`9219a50`,
  `d7c86a3`, `cf75eab`).
- **Teste que impede a volta:** T9 e T10 em `test/salvo.test.ts`; `dupla.mjs` (o convidado grava com o mesmo `id`);
  `solo.mjs` parte 4 (a Bruna cria a sala num aparelho novo e os dois ficam com a jornada do Natan).
- Fonte: ARQUITETURA_MODOS §0.2.

### R24 · Nada é salvo no meio do capítulo
- **Sintoma:** fechar o navegador (ou o iOS descartar a aba) volta ao começo do capítulo.
- **Causa (confirmada):** só se grava na conclusão e no `arena7`.
- **Correção:** `ResumoLanterna` (≈ 160 B), gravado ao acender a lanterna, ao ir ao mapa e em
  `pagehide`/`visibilitychange`, e o botão "Continuar" (menu e mapa). Estado: **corrigido** (`9219a50`, `d7c86a3`).
- **Teste que impede a volta:** T8 em `test/salvo.test.ts` (37/37) e `test/e2e/solo.mjs` (recarrega no meio do
  cap. 1 → "Continuar" → mesma lanterna, estrelinhas, bichinhos e tick).
- Fonte: ARQUITETURA_MODOS §2.2.

### R25 · Se a conexão cai, os dois param
- **Sintoma:** pausa geral; a queda só é declarada depois de 7 s de silêncio.
- **Causa (confirmada):** `main.ts:267`, `rede.ts:18` (7 s), `rede.ts:137` (o anfitrião espera 20 s).
- **Correção:** em etapas (PLANO C17): primeiro, entrada neutra e aviso (L1); depois, a IA assume em 1 s sem pausar
  (L11). Estado: **planejado**.
- **Teste que impede a volta:** T5 (com o convidado offline, a IA assume em ≤ 70 ticks e o tick continua avançando).
- Fonte: ARQUITETURA_MODOS §0.4.

### R26 · O convidado sai do app e a Bruna continua andando
- **Sintoma:** com o dedo no joystick, o celular do convidado vai para segundo plano e a Bruna segue a −5,2 m/s; o
  anfitrião não pausa nem avisa (medido com a página congelada por 180 ticks).
- **Causa (confirmada no código):** `partida.ts:98` reaproveita a última entrada recebida sem prazo; não há
  `visibilitychange`/`pagehide` em `src/`.
- **Correção:** entrada do convidado vale no máximo 6 ticks sem nova (a Bruna para em ≤ 18 ticks = 0,3 s depois da
  última mensagem); 1,5 s sem nada do outro aparelho pausa com "Bruna/Natan saiu do jogo" (o prazo cresce para 8 × o
  intervalo típico quando o aparelho já mandava devagar, e só depois de 10 mensagens, para não pausar à toa); quem
  pausa é sempre o anfitrião: o convidado só avisa (se parasse de mandar entradas, o anfitrião acharia que foi ele
  quem saiu); `visibilitychange`/`pagehide` nos dois (mensagem `ausente`, pausa, música e `AudioContext` suspensos).
  Estado: **corrigido** (L1a, `58ccd30`, `c80ff3f`, `888d95c`, `6f17bbd`).
- **Teste que impede a volta:** `test/e2e/interface.mjs` (dupla): convidado sem mandar nada ⇒ `vxBruna = 0` em 18
  ticks e aviso "Bruna saiu do jogo"; anfitrião escondido ⇒ o convidado vê "Natan saiu do jogo". Ver R74 (o
  "congelado" do CDP não congelava).
- Fonte: PLAYTEST §2.1; TECNICO_DESEMPENHO A7.

## Interface e controles no celular

### R27 · Não dá para pausar com o polegar no joystick
- **Sintoma:** ❚❚, ⇄, Continuar e os botões das telas não respondem enquanto outro dedo está na tela.
- **Causa:** **confirmada no Chromium**: os botões usam `onclick` (`main.ts:361–364`), e o navegador não gera
  `click` com outro dedo encostado. No Safari é **hipótese** forte.
- **Correção:** `tocavel()` (`src/ui/telas.ts`): ❚❚ no `pointerdown`, os outros no `pointerup` dentro do botão, com
  captura; o `click` de compatibilidade é descartado. A pausa deixa o toque passar fora do cartão e o joystick
  segurado continua valendo ao continuar. Estado: **corrigido** (L1a, `c9b3ffe`, `0bc19fe`, `ab17eda`).
- **Teste que impede a volta:** `test/e2e/interface.mjs`: ❚❚, Continuar e ⇄ com o polegar no joystick, e o joystick
  anda depois de continuar sem levantar o dedo; `jogo.mjs` (com R73 corrigido).
- Fonte: PLAYTEST §2.2.

### R28 · Saídas destrutivas sem confirmação
- **Sintoma:** o ✕ do mapa e Sair derrubam a sala dos dois; "Mapa da jornada" abandona a fase e fica 8 px abaixo de
  Continuar.
- **Causa (confirmada no código):** `main.ts:290, 354, 363, 364` chamam `sair()` e a troca de tela direto.
- **Correção:** `comConfirmacao()`: o 1º toque troca o texto ("Toque de novo: sair (a Bruna também sai)") por 3 s
  (pela hora do toque, não por timer: R77); Mapa e Sair em cor neutra, 14 px abaixo de Continuar. Estado:
  **corrigido** (L1a, `c45d8d4`, `ab17eda`).
- **Teste que impede a volta:** `test/e2e/interface.mjs`: um toque em ✕, Sair ou Mapa nunca sai (treino e convidado);
  o segundo sai.
- Fonte: PLAYTEST §2.3.

### R29 · Os controles tapam estrelinhas, bichinhos e pousos
- **Sintoma:** uma estrelinha visível fica atrás de um controle ou do HUD 15–28 % do tempo, e um bichinho, 19–56 %.
  Placas ficam sob o joystick; no fio do cap. 2, a beirada de pouso fica sob ✋/⬆.
- **Causa (confirmada pela projeção validada, ±5 px):** os botões ocupam a faixa onde chega o chão da frente; a câmera
  não tem respiro à frente.
- **Correção:** layout único (PLANO C4) com botões mais baixos e mais transparentes, câmera com olhar à frente.
  Estado: **planejado** (L3a e L5).
- **Teste que impede a volta:** `projecao.mjs`: estrelinhas ≤ 8 % e bichinhos ≤ 10 % do tempo tapados, nos 7
  capítulos.
- Fonte: PLAYTEST §3.1.

### R30 · O jogo não ensina nada dentro da fase
- **Sintoma:** nenhuma dica, seta ou ícone de contexto no 2.5D (mãos dadas, ancorar o fio, placa e porta, bolha).
- **Causa (confirmada no código):** `#aviso` só é usado na arena (`partidaArena.ts`); o ✋ tem sempre o mesmo ícone.
- **Correção:** sistema único de dicas e balões (PLANO C16), com ✋ de contexto e fio de luz entre placa e porta.
  Estado: **corrigido em parte** (L8a, `c983e2b`, `e7d4a75`): `src/ui/dicas.ts` + roteiro do cap. 1 dão a dica da
  primeira vez das 11 mecânicas do capítulo (andar, pular, atirar, lanterna, bolha, placa, mãos dadas, puxar,
  trenzinho, marca das mãos, placa no alto); 20 s depois, sem usar a mecânica, a mesma dica volta uma vez com o botão
  piscando; com os balões desligados a dica vai para o `#aviso`. `Dicas.nivel()` (45 s "deixa comigo", 60 s atalho) fica
  para o companheiro (L6). Faltam o ✋ de contexto e o fio de luz entre placa e porta (L5) e as dicas dos caps. 2–7
  (L10).
- **Teste que impede a volta:** `test/roteiro.test.ts` › "dicas da primeira vez": para cada mecânica de
  `MECANICAS_CAP`, a fala de dica existe e sai num cenário de quem não sabe (simulação de verdade); dica de mecânica já
  usada não sai; a repetição de 20 s sai uma vez só; T-R1.
- Fonte: PLAYTEST §4.1.

### R31 · iPhone: sem tela cheia no Safari; controles encostam na barra de início
- **Sintoma:** no Safari o jogo perde ≈ 50 px de altura (esse valor é **hipótese**, a conferir); o ⬆ termina a ≈ 1 px
  da barra.
- **Causa:** **confirmada** (o iPhone não tem `requestFullscreen`, e ele falha em silêncio em `main.ts:298`; os
  controles usam `bottom: 5vh` sem `safe-area-inset-bottom`).
- **Correção:** cartão "Adicionar à Tela de Início" no iOS fora do modo standalone, uma vez (`src/ui/plataforma.ts`);
  `env(safe-area-inset-bottom)` somado nos controles do 2.5D e da arena. Estado: **corrigido** (L1a, `8ef5fa4`).
- **Teste que impede a volta:** `test/plataforma.test.ts` e `test/e2e/interface.mjs` (iPhone: aparece uma vez;
  standalone e Android: nunca; joystick e ⬆ acima dos 21 px da barra).
- Fonte: PLAYTEST §3.4.

### R32 · Joystick fixo
- **Sintoma:** pousar o polegar 12 px fora ou 20 px acima não faz nada; pousar fora do centro já anda a 2,4 m/s.
- **Causa (confirmada):** joystick de base fixa no 2.5D; a arena já usa o flutuante (`controlesArena.ts`).
- **Correção:** o joystick flutuante da arena, com a mesma curva. Estado: **planejado** (L5).
- **Teste que impede a volta:** `jogo.mjs`: pouso fora anda; pouso fora do centro ⇒ `vx = 0` até arrastar.
- Fonte: PLAYTEST §2.4.

### R33 · A tela congela ao tocar em Jogar
- **Sintoma:** de 3,7 a 6,6 s do toque ao primeiro quadro, sem tela de carregamento; tarefas únicas de até 1,6 s
  (6,8 s na alta do cap. 2 na máquina sem GPU).
- **Causa (confirmada pelo perfil):** a fase é montada de forma síncrona dentro do toque; 70–80 % do tempo é geometria
  procedural (`mergeVertices`, ruído por vértice em `util.ts`), mais a compilação síncrona dos shaders.
- **Correção:** tela de carregamento pintada antes de montar (`mostrarCarregando` + `quadroPintado`), montagem em
  5 etapas com `await` e barra de progresso (`Cena.montar`), `compileAsync` e um quadro de aquecimento atrás dela.
  Estado: **corrigido** no L1 (`ebad74f`, `337cd60`); a etapa "cenário" ainda é uma tarefa única de 1–3 s na máquina
  sem GPU (geometria procedural em `cenario.ts`): assar no build ou Worker continua **planejado** (L13).
- **Teste que impede a volta:** `test/e2e/interface.mjs`: nenhuma tarefa > 200 ms entre o toque em Jogar e a tela
  pintada (medido: 0 ms; pintada em 28–37 ms); ≤ 3 s no Redmi pelo `?diag` (falta o relatório do aparelho).
- Fonte: PLAYTEST §5.1; TECNICO_DESEMPENHO A5.

### R34 · Informação de depuração na tela do jogador
- **Sintoma:** "N fps" sempre visível (o jogador vê "24 fps" e acha que quebrou); o nome do capítulo fica fixo em cima
  das estrelinhas altas.
- **Causa (confirmada):** `partida.ts:183` escreve o fps sempre.
- **Correção:** fps só com `?debug` (também escondido na arena, por CSS); o nome some depois de 3 s. Estado:
  **corrigido** (L1a, `c05ddd5`).
- **Teste que impede a volta:** `test/e2e/interface.mjs`: sem `?debug`, `#hud-info` vazio e escondido; o nome com
  opacidade 0 depois de 3 s.
- Fonte: PLAYTEST §3.2.

## Desempenho e plataforma

### R35 · A qualidade alta perde o antialias
- **Sintoma:** serrilhado na grama e no cabelo justamente na alta.
- **Causa (confirmada no código e em captura):** a cena é desenhada no alvo do `EffectComposer` (HalfFloat, 0
  samples); o MSAA do canvas só vale para o retângulo final.
- **Correção:** alvo da cena com `samples: 4` e canvas sem antialias na alta (`pos.ts`, `cena.ts`); a saída não
  troca os alvos, para a cena cair sempre no alvo com MSAA (R76). Estado: **corrigido** (L1b, `905172d`,
  `a031822`).
- **Teste que impede a volta:** `serrilhado.mjs` sem degraus na alta.
- Fonte: TECNICO_DESEMPENHO A1.

### R36 · `bloom.resolution` sem efeito (bloom em resolução cheia)
- **Sintoma:** 11 passes de tela e 2 alvos HalfFloat em tela cheia.
- **Causa (confirmada no código):** o `UnrealBloomPass` só lê `resolution` no construtor; o `composer.setSize` já
  tinha chamado `bloom.setSize` com o tamanho cheio.
- **Correção:** `bloom.setSize` a ¼ depois do `composer.setSize`. Estado: **em andamento** (L0, `pos.ts`).
- **Teste que impede a volta:** sonda (`medir.mjs cenas`): VRAM da alta ≤ 90 MB e tamanho dos alvos do bloom = ¼.
- Fonte: TECNICO_DESEMPENHO A2.

### R37 · Alta com 3× a memória de vídeo; a sombra redesenha a cena inteira
- **Sintoma:** ≈ 135–155 MB de VRAM estimada contra 48–59 MB no Normal; cap. 2 alta com 488 mil triângulos e 62
  chamadas.
- **Causa (confirmada por medida):** sombra 2048² com toda a cena projetando sombra (`cena.ts:108`), alvos HalfFloat
  de tela cheia, cadeia do bloom e MSAA do canvas que não é usado.
- **Correção:** sombra só dos dinâmicos (personagens e porteiras; o cenário fixo só recebe), 1024², câmera de sombra
  justa ao quadro visível (calculada a cada quadro no espaço da luz); alta com no máximo 0,8 Mpx internos; writeBuffer
  do compositor 1×1. Estado: **corrigido** (L1b, `84c336c`, `3d23276`, `a031822`). Efeito na imagem: R78.
- **Teste que impede a volta:** `medir.mjs cenas`: cap. 2 alta ≤ 80 chamadas e ≤ 300 mil triângulos; VRAM ≤ 90 MB.
- Fonte: TECNICO_DESEMPENHO A3/A4.

### R38 · Shaders compilados no meio do jogo
- **Sintoma:** engasgo quando aparece um efeito ou bichinho novo; de 8 a 10 programas compilados depois do 1º quadro
  por capítulo.
- **Causa (confirmada por medida):** compilação síncrona, `checkShaderErrors` ligado e sem `compileAsync`.
- **Correção:** `compileAsync` atrás da tela de carregamento (na alta, com o alvo do compositor ligado), Lança-Estrelas
  já presa na mão, quadro de aquecimento com a sombra cobrindo a fase, `checkShaderErrors` só no desenvolvimento.
  Estado: **corrigido** (L1b, `ebad74f`, `337cd60`; ver R75).
- **Teste que impede a volta:** `tools/revisao/l1/compilacoes.mjs` (sonda + a fase inteira dos bots): 0 compilações
  depois do 1º quadro nos 7 capítulos × 3 qualidades (medido).
- Fonte: TECNICO_DESEMPENHO A6.

### R39 · Sem limite de fps e sem pausa em segundo plano
- **Sintoma:** a tela de 90 Hz do Redmi desenha até 90 quadros para uma simulação de 60 Hz (1 em cada 3 quadros
  repete o estado); a música continua com o app escondido (no Android isso é **hipótese**).
- **Causa (confirmada no código):** `requestAnimationFrame` direto, sem `visibilitychange`.
- **Correção:** limitador por relógio-alvo (60 e 30 no modo economia), suspender música e `AudioContext`. Estado:
  **corrigido** (L1a, `86b3c66`: `src/ui/ritmo.ts`, economia com `?fps=30`; `58ccd30`: música e `AudioContext`
  suspensos em segundo plano; a pausa não redesenha a cena, `ab17eda`).
- **Teste que impede a volta:** `test/ritmo.test.ts`: rAF a 90, 120 e 144 Hz ⇒ 58–60 quadros/s; a 60 Hz nenhum
  pulado; economia 30. A sonda no navegador não serve (sem GPU a página roda a 3–4 fps).
- Fonte: TECNICO_DESEMPENHO A7.

### R40 · A resolução dinâmica cai à metade no Modo de Pouca Energia do iPhone
- **Sintoma:** imagem borrada sem ganho nenhum.
- **Causa (confirmada na lógica):** `cena.ts:238–240` lê < 40 fps como aparelho fraco, mas o iOS limita a 30 fps no
  modo de pouca energia (comportamento documentado da plataforma).
- **Correção:** governo de qualidade por tempo de quadro, com detecção do teto de 30 fps do sistema. Estado:
  **planejado** (L13).
- **Teste que impede a volta:** `teste_governo.mts` no `npm test` (intervalos presos em 33,3 ms com CPU folgada ⇒
  não rebaixa).
- Fonte: TECNICO_DESEMPENHO A8 e §12.

### R41 · Service worker: música fora do cache e arquivos que nunca se atualizam
- **Sintoma:** 1 MB de música baixado de novo a cada sessão; arte velha depois de uma atualização; o cache cresce a
  cada versão.
- **Causa (confirmada no código):** `sw.js:12` ignora pedidos com `Range` (o `<audio>` sempre pede assim); cache de
  nome fixo `edm-v2`; `activate` não apaga os `index-*.js` velhos.
- **Correção:** SW gerado no build com precache por hash, `Range` a partir do cache e navegação com prazo de 3 s.
  Estado: **planejado** (L13).
- **Teste que impede a volta:** CDP: 0 bytes de música da rede na 2ª sessão; um WebP trocado chega na próxima
  abertura.
- Fonte: TECNICO_DESEMPENHO A10.

### R42 · Arena: 4,3 MB de GLB baixados na hora mais emocionante
- **Sintoma:** espera longa no 4G ao entrar na arena.
- **Causa (confirmada por medida):** GLB sem compressão e sem pré-carga.
- **Correção:** meshopt (1,6 MB, −62 %, medido) e pré-carga durante o cap. 7. Estado: **planejado** (L14, equipe da
  arena).
- **Teste que impede a volta:** GLB da arena ≤ 1,7 MB; arena pronta ≤ 1 s depois da fuga em 4G simulado.
- Fonte: TECNICO_DESEMPENHO A11.

### R43 · Perda de pacote congela o convidado (canal confiável e ordenado)
- **Sintoma:** com 150 ms e 3 % de perda, o desvio p95 da posição mostrada vai a 0,9 m e a reação ao pulo a 707 ms.
- **Causa:** **confirmada no código** (`reliable: true`, `rede.ts:172`); o efeito real do SCTP é **hipótese**, porque
  foi medido com um modelo.
- **Correção:** instantâneos e entradas num canal não confiável, eventos com confirmação, buffer adaptativo. Estado:
  **planejado** (L13).
- **Teste que impede a volta:** `medir.mjs rede` com 3 % de perda: nenhum congelamento > 150 ms.
- Fonte: TECNICO_DESEMPENHO A12 e §10.

### R44 · Eventos sem som e o primeiro som atrasado
- **Sintoma:** 20 tipos de evento mudos (o pisão inclusive); sem tremida de câmera; o primeiro pulo e o primeiro tiro
  de cada sessão saem sem som.
- **Causa (confirmada no código):** não há efeito ligado a esses eventos em `som.ts`; cada efeito é baixado na
  primeira vez (`som.ts:50/68`).
- **Correção:** sons sintetizados em WebAudio, pré-carga ao entrar na fase, volume separado de música e efeitos.
  Estado: **planejado** (L8b).
- **Teste que impede a volta:** teste de dados: todo evento da lista da PLAYTEST §4.2 tem som; e2e: o primeiro pulo tem
  som.
- Fonte: PLAYTEST §4.2; TECNICO_DESEMPENHO §7.

### R45 · O mapa baixa 2,8 MB para miniaturas de 70 px
- **Sintoma:** peso alto numa tela de menu.
- **Causa (confirmada):** `telas.ts:91` usa as pinturas inteiras (229–310 KB cada).
- **Correção:** miniaturas WebP de ≈ 10 KB. Estado: **planejado** (L13).
- **Teste que impede a volta:** o mapa baixa ≤ 400 KB além da música (`telas.mjs`).
- Fonte: PLAYTEST §5.2.

### R46 · Três estrelas grandes com 36 de 38
- **Sintoma:** quem quer completar não sabe que faltou algo, nem onde.
- **Causa (confirmada):** `telas.ts:152` arredonda.
- **Correção:** a 3ª estrela só com 100 % (união das passadas), e a tela de concluído diz o que falta. Estado:
  **planejado** (L11).
- **Teste que impede a volta:** vitest da progressão (36/38 ⇒ 2 estrelas).
- Fonte: PLAYTEST §4.3; PLANO C15.

### R47 · Rótulos "Natan"/"Bruna" sobrepostos
- **Sintoma:** lado a lado, viram "BrunaNatan".
- **Causa (confirmada nas capturas):** sprites sem desvio vertical nem teste de proximidade.
- **Correção:** afastar na vertical ou esconder a menos de 1 m. Estado: **planejado** (L5).
- **Teste que impede a volta:** captura antes/depois (figura 04 do playtest) e teste de retângulos sem interseção.
- Fonte: PLAYTEST §3.3.

## História, casal e privacidade

### R48 · O casal não fala nem tem gestos durante as fases
- **Sintoma:** a história só aparece nos quadrinhos; dois a quatro minutos de fase sem uma palavra; a Dona Lume só no
  prólogo; nenhum abraço, beijo ou dança.
- **Causa (confirmada no código):** todo o texto está em `historia.ts`; as mãos dadas são só mecânica.
- **Correção:** balões, roteiro, emotes, convites e momentos por capítulo. Estado: **corrigido em parte** (L8a,
  `c983e2b`, `e7d4a75`, `3f36747`): balões de fala em DOM no cap. 1 (o casal e a Dona Lume falam; 22–23 balões e
  ≈ 70 s de balão numa passada dos bots), murmúrio sintetizado, opção na pausa. Faltam emotes, convites, poses,
  expressões e os momentos do cap. 1 (Seu Algodão, caixinha de música, vislumbre: L8b) e os roteiros dos caps. 2–7
  (L10).
- **Teste que impede a volta:** T-R2 (≥ 1 momento emocionante, 1 engraçado e 1 segredo por capítulo; quando o L8b
  puser os momentos), T-R3 (equilíbrio de voz: Natan 8 × Bruna 10 no cap. 1, 44 %), T-R1, T-R4 e o e2e
  `test/e2e/baloes.mjs`.
- Fonte: NARRATIVA_CASAL §0–1.

### R49 · Detalhes íntimos ficariam legíveis no site público
- **Sintoma:** qualquer texto do repositório vai legível no pacote JS publicado em `github.io`.
- **Causa (confirmada):** o site e o repositório são públicos.
- **Correção:** `[REAL]` cifrados em `public/cartas.bin` (AES-GCM/PBKDF2), com o texto original fora do git; guia de
  segredos em `.segredos/` (no `.gitignore`). Estado: **planejado** (L11 e L12).
- **Teste que impede a volta:** T-C1 (`grep` no `dist/` não acha o texto original) e T-R4 (0 "te amo" em texto
  claro).
- Fonte: NARRATIVA_CASAL §10.3; PEDIDOS_JOGADOR_2.

### R50 · O som do pulo durava 1 s
- **Sintoma:** pulo com som "estranho" (queixa do jogador).
- **Causa (confirmada):** `sfx_pulo.mp3` genérico de 1 s.
- **Correção:** "puín" sintetizado de 0,16 s (0,26 s no superpulo), Natan mais grave e Bruna mais aguda. Estado:
  **corrigido** (`28b64c5`). Os outros efeitos de 1 s entram no R44.
- **Teste que impede a volta:** proposta: teste de dados com a duração dos efeitos de ação ≤ 0,4 s.
- Fonte: PEDIDOS_JOGADOR_2.

## Processo, ferramentas e lições

### R51 · Créditos gastos sem confirmação direta do responsável
- **Sintoma:** 14 créditos Higgsfield (7 alvos visuais; saldo de 249,63 para 235,63) gastos com base no teto da tarefa
  do workflow e numa autorização anterior, sem confirmação nesta sessão.
- **Causa (confirmada):** o teto veio do texto da tarefa, não do responsável.
- **Correção:** a autorização é pedida **por lote**, com teto (PLANO §8), e registrada em `docs/arte/RECURSOS.md`
  antes de gerar. Estado: **lição**.
- **Teste que impede a volta:** revisão do diretor; nenhum job sem linha correspondente em RECURSOS.md com a
  autorização citada.
- Fonte: ARTE_DIAGNOSTICO §5.

### R52 · Capturas não reprodutíveis
- **Sintoma:** o tick da foto variava 856/1023/1298 entre execuções; o personagem sumia em fotos de 20 m.
- **Causa (confirmada):** o relógio corria no tempo real sem `pauseAt`; o personagem pisca quando está invencível
  (`personagem.ts:596`).
- **Correção:** relógio falso parado (`capturas.mjs`); a ferramenta de câmera zera a invencibilidade antes da foto.
  Estado: **corrigido nas ferramentas**.
- **Teste que impede a volta:** duas execuções dão imagens idênticas ou com PSNR ≥ 48 dB (as partículas usam
  `Math.random` no render).
- Fonte: ARTE_DIAGNOSTICO §1; PESQUISA_ARTE_CAMERA §5.

### R53 · Foto preta no SwiftShader
- **Sintoma:** ≈ 7 % das fotos saíam pretas depois da troca de tamanho.
- **Causa (hipótese):** falha do SwiftShader ao redimensionar o contexto.
- **Correção:** a ferramenta detecta e redesenha até 5 vezes (fica em `capturas.json › erros`). Estado: **contornado**.
- **Teste que impede a volta:** a própria ferramenta registra.
- Fonte: ARTE_DIAGNOSTICO §1.

### R54 · O gancho de teste `__edm` prende a última partida na memória
- **Sintoma:** ≈ 4,5 MB de heap sobram depois de sair da fase (não acumula).
- **Causa (confirmada):** `window.__edm` fecha sobre `this` (`partida.ts:77`).
- **Correção:** o gancho só existe com `?teste`/`?debug` em produção. Os e2e passam o parâmetro. Estado:
  **planejado** (L13).
- **Teste que impede a volta:** e2e sem o parâmetro: `window.__edm === undefined`; heap de volta ao mapa ≤ heap
  inicial + 1 MB.
- Fonte: TECNICO_DESEMPENHO §4.

### R55 · Modelo exato do "Redmi Note 11" é incerto
- **Sintoma:** os documentos citavam a GPU Mali-G57; o Note 11 global usa Snapdragon 680 / Adreno 610.
- **Causa:** **hipótese** sobre o aparelho do jogador.
- **Correção:** o painel `?diag=1` (`src/ui/diag.ts`) lê a GPU real (`WEBGL_debug_renderer_info`). Estado: **em
  andamento** (painel pronto, `bf0d8c5`; falta o relatório dos dois aparelhos, mandado pelo Natan).
- **Teste que impede a volta:** relatório do aparelho anexado ao L1.
- Fonte: PESQUISA_ARTE_CAMERA §4; TECNICO_DESEMPENHO §1.

### R56 · Lição: os poderes da Arena não podem simplesmente sumir
- **Sintoma (risco):** trocar os poderes por armas desbalancearia a luta.
- **Causa (confirmada por medida):** os poderes fazem 41–45 % do dano no Rei e são o único jeito de quebrar o escudo
  da fase 2 (15–17 vezes por luta).
- **Correção:** troca de pele com os mesmos números e eventos. Estado: **lição** (L14).
- **Teste que impede a volta:** A7 (`test/arena*.test.ts` sem alteração; `medir_armas.ts` com as mesmas porcentagens).
- Fonte: DESIGN_ARMAS §1.2 e §9.

### R57 · Arquivos de outra equipe na pasta de imagens
- **Sintoma:** três imagens que não eram da narrativa (atual, fundo, proposto) foram copiadas para
  `img/narrativa-casal/` a partir da pasta compartilhada do scratchpad.
- **Causa (confirmada):** pasta temporária compartilhada entre agentes.
- **Correção:** removidas. **Regra:** cada agente usa uma subpasta própria no scratchpad e na worktree. Estado:
  **lição**.
- **Teste que impede a volta:** revisão do diretor no fechamento de cada lote (`git status` só com os arquivos do
  lote).
- Fonte: NARRATIVA_CASAL (resumo da entrega).

### R58 · Constantes do material do mundo viram programas de shader extras
- **Sintoma:** de 2 a 4 programas a mais por capítulo.
- **Causa (confirmada no código):** `escalaRuido` e `forcaRuido` são escritas no código do shader e entram na
  `customProgramCacheKey` (`materiais.ts:57,67`).
- **Correção:** `uEscRuido`/`uForcaRuido` por material, fora da chave do programa. Estado: **corrigido** (L1b,
  `5e078d5`).
- **Teste que impede a volta:** sonda: programas ≤ orçamento (Leve ≤ 26, Normal ≤ 32, Bonito ≤ 38).
- Fonte: TECNICO_DESEMPENHO §4.

### R59 · Montar o grafo de alcance no celular seria lento demais
- **Sintoma (risco):** o companheiro precisa do grafo para navegar.
- **Causa:** **confirmada no PC** (até 3,0 s no cap. 3: 303 nós e 155 mil saltos simulados); no celular é **hipótese**
  (3–10×).
- **Correção:** mapa de apoio gerado no build (`tools/gerar_apoio.ts` → `apoio/capN.json` com `hashFase`). Estado:
  **corrigido** (L2a, `7703f7c`): `npm run apoio` grava os 7 mapas (4,3–60 KB em listas curtas; o cap. 3 tem 303 nós
  e 5 027 ligações) e o companheiro carrega com `carregarApoio(n)` (import dinâmico, um pedaço por capítulo).
- **Teste que impede a volta:** T14 (`test/apoio.test.ts`): o hash confere, o json gravado é idêntico ao que o
  gerador monta hoje (pega mudança de física e de colisão, não só de fase), todo PontoCoop cobre uma ligação de ajuda
  e toda ajuda do caminho mínimo tem PontoCoop; um controle prova que fase mudada, papel fora do lugar e ponto apagado
  reprovam. **Regra:** mudou fase, física, colisão ou o campo `apoio`? `npm run apoio`.
- Fonte: ARQUITETURA_MODOS §2.3.

### R60 · Toques curtos podem se perder com quadros longos
- **Sintoma (risco):** um toque que começa e termina entre dois quadros não vira pulo.
- **Causa (hipótese):** `controles.ts` só guarda "está apertado agora"; a arena guarda o toque (`pego`). No Chromium,
  12 de 12 toques funcionaram.
- **Correção:** guardar o toque como na arena. Estado: **planejado** (L5).
- **Teste que impede a volta:** com quadros de 100 ms, 12/12 toques curtos viram pulo.
- Fonte: PLAYTEST §2.5.

### R61 · Lição: no Meshy, texto→3D sai bem pior que imagem→3D
- **Sintoma:** cogumelo gigante, castelo de doces, cristais e ilha flutuante saíram "fracos" (sem cor, facetados,
  escuros).
- **Causa (confirmada na avaliação de `RECURSOS.md`):** geração por texto.
- **Correção:** sempre gerar antes a imagem no estilo de `conceito.png` e depois imagem→3D. Estado: **lição** (regra
  do PLANO §8).
- **Teste que impede a volta:** revisão de arte antes de integrar (retrato lado a lado com a imagem de referência).
- Fonte: docs/arte/RECURSOS.md.

### R62 · Lição: "o bot não terminou" não prova que uma pessoa não termine
- **Sintoma (risco de leitura errada):** os bots sem tiro não fecham os caps. 3, 5 e 7.
- **Causa (confirmada):** os bots são roteirizados e não desviam.
- **Correção:** usar o bot como **detector de parede** (onde a munição finita vira bloqueio) e confirmar a causa pela
  geometria ou pelo código antes de mudar a fase. Estado: **lição**.
- **Teste que impede a volta:** A3 lê os dados (combate forçado) além do resultado dos bots.
- Fonte: DESIGN_ARMAS §1.2 e §14.

### R63 · Lição: ACES e AgX pioram este estilo; baixar a luz só escurece
- **Sintoma (tentação):** trocar a curva de tons ou baixar a exposição para "tirar o branco".
- **Causa (confirmada por experimento):** com ACES, L\* 55,1 e saturação −0,13; com AgX, saturação 0,349. Com
  exposição 0,85 ou hemisférica × 0,6, a imagem só escurece (−3 L\*) sem devolver a cor.
- **Correção:** manter a curva Neutral; o conserto de cor é bloom, paleta e rampa de toon. Estado: **lição**.
- **Teste que impede a volta:** faixas de saturação da §5.3 do PLANO no `comparar.mjs`.
- Fonte: ARTE_DIAGNOSTICO §3 (e06–e09).

### R64 · Lição: mudar o núcleo muda os pontos das capturas
- **Sintoma (risco):** comparar "p012" antes e depois de mudar a física ou as fases compara lugares diferentes.
- **Causa (confirmada):** as capturas reproduzem as entradas dos bots gravadas com o núcleo da própria cópia.
- **Correção:** com mudança no núcleo, comparar por tick absoluto e posição, ou gravar as entradas com o núcleo do
  "antes" e reproduzir nos dois (PLANO §5.1). A linha de base B0 é refeita depois do Lote 0 de física. Estado:
  **lição**.
- **Teste que impede a volta:** o relatório de cada lote cita o commit do núcleo usado para gravar as entradas.
- Fonte: ARTE_DIAGNOSTICO §1 (limites).

## QA do Lote 0 (integração, 2026-11-24)

Entradas do QA e integrador do Lote 0 (base `e9cd8ae`, os 4 agentes já commitados). Relatório: `docs/revisao/lote0/RELATORIO.md`.

### R65 · Quadrado claro em volta das estrelinhas na alta
- **Sintoma:** na qualidade alta, um quadrado mais claro e borrado aparece em volta de faíscas e vaga-lumes quando eles
  passam na frente de um fundo claro. Na captura do cap. 3 (p012, estrelinha sobre o mostrador grande), o quadrado
  aparece bem nítido. Não acontece na média nem na baixa, que não têm brilho.
- **Causa (confirmada no código e por captura):** o brilho seletivo (`pos.ts`, commit `56027a0`) só deixa florescer
  pixels com alfa > 1,5 no alvo HalfFloat. Em `particulas.ts` (lote aditivo) e `efeitos.ts` (vaga-lumes) a cor já
  vinha multiplicada pela forma, mas o alfa era a constante **1,0** no quadrado inteiro, com `AdditiveBlending`
  (alfa: src·src + dst). Sobre o fundo opaco (alfa 1), o quadrado todo ia para 2 e ficava marcado.
- **Correção:** `CustomBlending` com cor 1·src + 1·dst (a cor não muda) e alfa 1·src + 1·dst, com alfa = 1,5 ×
  a forma da textura. Assim só a forma da partícula marca o brilho. Estado: **corrigido** (`4cab0bf`).
- **Teste que impede a volta:** `test/render_brilho.test.ts`, que falha com o código antigo (2/2) e confere o modo de
  mistura e que o alfa depende da textura. Comparação: `docs/revisao/lote0/qa/r65_quadrado_antes_depois.webp`.
- Fonte: QA do Lote 0, a partir das capturas `capturas.mjs`.

### R66 · Câmera nova deixa o parceiro fora do quadro com 4–5 m de desnível
- **Sintoma:** no cap. 6 (dois corredores, y 0 e y 5), com o Natan em cima e a Bruna 4,6 m abaixo e 3,9 m ao lado,
  a câmera do Natan mostra só o nome da Bruna na borda de baixo. Na câmera antiga ela aparecia inteira.
- **Causa (confirmada no código e por teste):** em `camera.ts` (`47d08a3`) o centro vertical ao enquadrar os dois era
  `aE + limitar(dy/2, ±1,5)`. Com os pés a 30 % da tela e o afastamento no teto (personagem a 15 %), sobram só
  0,3 × 7,3 m = 2,2 m abaixo do centro, e o parceiro 4,6 m abaixo não cabia. Os dois **cabiam** se o centro descesse.
- **Correção:** com o afastamento já calculado, o y desliza até a faixa em que os dois cabem, se ela existir
  (`fyMin ≤ fyMax`). O resto da câmera não muda: os 12 testes de `camera.test.ts` passam, incluindo a faixa de
  21–25 % nos quadros normais. O desnível em que a câmera ainda enquadra os dois subiu de 4,5 para 5,2 m (`pertoY`;
  `longeY` de 6 para 6,5), porque os corredores do cap. 6 ficam a 5 m: no p05, com a Bruna 5 m acima, ela também
  ficava fora do quadro. Estado: **corrigido** (`2bd4b8b`, `5a923d4`). Imagens:
  `docs/revisao/lote0/qa/r66_cap6_antes_depois_corrigido.webp` (antes, depois do lote e depois da correção do
  desnível 4,6 m) e as folhas `qa/*_p05.webp` (cap. 6, com o desnível de 5 m).
- **Teste que impede a volta:** `camera.test.ts` › "R66 · parceiro 4–5 m abaixo ou acima…", com 6 casos × 2 telas.
  Ele falha com o código antigo (dx 4, dy −4,6).
- Fonte: QA do Lote 0 (captura do cap. 6, p012).

### R67 · e2e "P2 andou no anfitrião" reprovava sem GPU com a máquina carregada
- **Sintoma:** `dupla.mjs` reprovava com `3,00 → 5,60` (pedia > 3 m) em 2 de 3 rodadas. O `f362fe6` passava na
  mesma carga, com o anfitrião a 6 fps contra 3 fps.
- **Causa (confirmada pela conta):** cada quadro do laço anda no máximo 0,1 s de jogo (`partida.ts`). A 3 fps, 1,6 s
  reais viram cerca de 0,5 s de jogo, e 5,2 m/s × 0,5 s = 2,6 m. O teste media a distância em tempo real. Não é
  defeito do jogo.
- **Correção:** a distância esperada agora é medida em ticks de jogo (≥ 60 % de 5,2 m/s × ticks com a tecla, no
  máximo 3 m). Estado: **corrigido** (`1ad5dfc`).
- **Teste que impede a volta:** o próprio `dupla.mjs`. Na tela de partida, o fps do anfitrião sai em `HUD A`.
- Fonte: QA do Lote 0.

### R68 · e2e "convidado em sincronia" pega 1,30 m de vez em quando (antes do Lote 0 também)
- **Sintoma:** `capitulos.mjs dupla` reprova às vezes em um capítulo com "maior desvio 1,30 m" (cap. 5 numa rodada,
  cap. 6 noutra). Nas outras rodadas o mesmo capítulo fica em 0,07–0,09 m.
- **Causa (hipótese, não confirmada):** a medida compara o que o convidado mostra com a história do anfitrião nos
  ticks [t−24, t+3]. Com quadros longos (sem GPU e com a máquina carregada) e ACEL 6, os instantâneos chegam em rajadas
  e o convidado interpola entre dois que estão a mais de 24 ticks um do outro. O valor 1,30 m também apareceu no
  `f362fe6`, rodado limpo e na mesma carga (cap. 6), então o problema já existia antes do Lote 0. Não é o teleporte
  R20: a busca de saltos de 0,4–3 m em 1 tick nos 7 planos não acha nada no cap. 6. Uma rodada instrumentada dos
  caps. 1–6 não reproduziu.
- **Correção:** nenhuma ainda. A proposta é o convidado expor o intervalo de ticks que está interpolando
  (`a.tick`–`b.tick`) e a medida usar esse intervalo. Estado: **planejado**: precisa de um gancho em `partida.ts`
  (L1a/L3b).
- **Teste que impede a volta:** quando o gancho existir, o próprio `capitulos.mjs dupla` com o intervalo real.
- Fonte: QA do Lote 0. Rodadas: HEAD 1/3 reprovada com 1,30 m (cap. 5), 1/3 com 1,30 m (cap. 6) e 1/3 em que caiu
  a conexão; caps. 1–6 instrumentados 0,02–0,09 m; `f362fe6`, cap. 6 com 1,30 m.

### R69 · Conexão perdida no meio do cap. 2 do e2e com a máquina sobrecarregada
- **Sintoma:** uma rodada de `capitulos.mjs dupla` mostrou "Conexão perdida" no cap. 2, ao mesmo tempo em que
  rodavam o vitest e as capturas (carga > 8 em 4 núcleos).
- **Causa (hipótese):** `PRAZO_SILENCIO` = 7 s em `rede.ts`. Uma aba que fica parada mais de 7 s (SwiftShader
  sobrecarregado) é tratada como queda. Não se repetiu com a máquina só para o e2e.
- **Correção:** nenhuma. É limite do ambiente de teste. Estado: **lição**: os e2e de dupla rodam sozinhos na
  máquina, sem capturas nem vitest em paralelo.
- **Teste que impede a volta:** —
- Fonte: QA do Lote 0.

### R70 · Lição: o "antes" do QA usa o núcleo do "depois"
- **Sintoma (risco):** comparar a arte e a câmera do `f362fe6` com o HEAD pelos pontos dos bots compara lugares
  diferentes, porque o Lote 0 mudou a física e as fases (R64).
- **Correção:** o worktree "antes" é o `f362fe6` com `src/core` e `test/fases` do HEAD (`git checkout e9cd8ae --
  src/core test/fases`). As posições dos dois jogadores ficaram iguais em 83 das 84 capturas (uma difere 0,02 m). O
  tick da foto varia em até 29, mas só com os jogadores parados no fim do roteiro. Estado: **lição**.
- **Teste que impede a volta:** `RELATORIO.md` cita o commit do núcleo usado e a lista de posições
  (`capturas.json`).
- Fonte: QA do Lote 0.

## Núcleo, Lote L2a (2026-11-24)

### R71 · Estrelinha do relógio de dois ponteiros (cap. 3 #24) com janela de 0,1 m a partir do chão fixo
- **Sintoma:** a janela de decolagem (`test/fases/janela.ts`, no `npm run test:lento`) mede 0,1 m (0,62 m com o pulo
  tardio do coyote) para a estrelinha #24 (114; 4), abaixo do mínimo de 0,4 m (0,9 m com o coyote).
- **Causa (confirmada pela geometria; hipótese quanto ao jogador):** ela fica no alto do relógio de dois ponteiros
  (centro 114; 1,6, raio 2,2) e o caminho pensado é subir no ponteiro. A ferramenta só conta pulos de chão fixo, e o
  pulo do chão que também a pega é um acaso de 0,1 m. Se a busca completa (que usa os ponteiros) a pega com folga
  alta, não há defeito. Não há relato do jogador sobre esta estrelinha.
- **Correção:** nenhuma na fase. Fica como exceção nomeada (`JANELA_EXCECOES` em `test/lento/comum.ts`); a folga ≥ 100
  da busca completa continua exigida nela. Estado: **lição** (a janela de chão fixo não vale para estrelinha de
  plataforma especial). Revisitar no R3 (L10), com o trecho do cap. 3.
- **Teste que impede a volta:** `npm run test:lento` (folga e janela por capítulo).
- Fonte: L2a, medida de `tools/revisao/l2a/rodar.sh janela 3`.

### R72 · Os abismos do Fio Vermelho também se atravessam de mãos dadas
- **Sintoma:** no mapa de apoio, o caminho mínimo dos caps. 2 e 4 não usa o fio: os pontos de cooperação dos dois
  abismos do cap. 2 e da jangada do cap. 4 são impulso + puxar (superpulo de mãos dadas por cima do vão); só o cap. 7
  tem um ponto de fio (a ilha alta).
- **Causa (confirmada no grafo, que voa com a física real):** o superpulo vence 5,6 m correndo no mesmo nível e mais
  descendo; os abismos de 6,2 m (R14) têm o outro lado 3 m mais baixo. Com o parceiro do outro lado puxando, ou dando
  impulso antes, a ligação `super` existe. O ARQUITETURA_MODOS §2.1 já notava que "o grafo prefere mãos dadas ao fio".
- **Correção:** nenhuma no núcleo. É decisão de design (o fio é a novidade do cap. 2): ou se aceita o atalho de mãos
  dadas, ou o abismo cresce até o superpulo não passar (rodar a busca de novo, R14). Para o companheiro (L6), o mapa
  traz as duas ligações e os pontos `cap2:abismo*` são de mãos dadas. Estado: **planejado** (decisão no R2/L10).
- **Teste que impede a volta:** T14 mostra os pontos gerados; se o abismo mudar, `npm run apoio` e o T14 acusam.
- Fonte: L2a, `npm run apoio`.


## Lote L1 (interface, rede e render técnico, 2026-11-24)

### R73 · Lição: no CDP, o `touchEnd` leva só o dedo que sai
- **Sintoma:** no playtest de toque, "Continuar com o dedo no joystick" falhava e o joystick "soltava" sozinho.
- **Causa (confirmada no Chromium):** `Input.dispatchTouchEvent` com `touchEnd` solta os pontos LISTADOS. A classe
  `Toque` do playtester mandava a lista dos dedos que ficavam: soltava o polegar do joystick e o dedo do botão nunca
  recebia `pointerup`. As medidas antigas de `continuarComDedoNoJoystick` (PLAYTEST §2.2) mediam isso, não o jogo.
- **Correção:** `soltar(id)` manda só o dedo que sai (`tools/revisao/playtester/comum.mjs`, `test/e2e/interface.mjs`).
  Estado: **corrigido** (`0bc19fe`).
- **Teste que impede a volta:** `test/e2e/interface.mjs` (joystick segurado do começo ao fim do teste de pausa).
- Fonte: L1.

### R74 · Lição: `Page.setWebLifecycleState: frozen` não congela uma página visível
- **Sintoma:** com o convidado "congelado", o anfitrião continuava recebendo ~6 mensagens/s.
- **Causa (confirmada por medida):** o CDP não congela a página que está visível; o convidado seguia mandando as
  entradas (o joystick segurado). A medida do PLAYTEST §2.1 (`vxBruna = −5,2` "congelado") não distinguia isso; a
  causa do R26 continua confirmada pelo código.
- **Correção:** o e2e simula a página congelada cortando o que o convidado manda (`RTCDataChannel.send` vazio), que é
  o que o anfitrião vê. Estado: **corrigido** (`c80ff3f`).
- **Teste que impede a volta:** `test/e2e/interface.mjs` (dupla).
- Fonte: L1.

### R75 · `compileAsync` da alta compilava programas que o jogo não usava
- **Sintoma:** depois do `compileAsync`, a alta ainda compilava 13 programas no meio da fase; a média, 2.
- **Causa (confirmada pelas chaves dos programas):** (1) compilado sem o alvo do compositor, o programa saía em sRGB
  com curva de tons; no jogo a cena vai para o alvo em espaço linear sem curva (outra chave); (2) a Lança-Estrelas só
  entrava na cena no 1º tiro; (3) com a sombra justa, o programa de profundidade da porteira só compilava quando ela
  entrava no quadro.
- **Correção:** compilar com `setRenderTarget(alvo da cena)`, Lança-Estrelas presa (invisível) na mão desde a criação,
  quadro de aquecimento com a câmera de sombra cobrindo a fase. Estado: **corrigido** (`ebad74f`, `337cd60`).
- **Teste que impede a volta:** `tools/revisao/l1/compilacoes.mjs`: 0 compilações depois do 1º quadro.
- Fonte: L1.

### R76 · Na alta, um quadro sim e outro não ia para o alvo sem MSAA
- **Sintoma (risco medido nas chamadas):** ao deixar só um alvo do compositor com MSAA, a cena aparecia em branco a
  cada quadro trocado.
- **Causa (confirmada no código do three r187):** o `OutputPass` tem `needsSwap = true`; o `EffectComposer` troca
  `readBuffer`/`writeBuffer` depois dele a cada quadro, e o `RenderPass` desenha no `readBuffer`. Com os dois alvos
  iguais isso só gastava memória (dois alvos de tela cheia com MSAA).
- **Correção:** `needsSwap = false` na saída; a cena cai sempre no `readBuffer` (MSAA 4×); o `writeBuffer` fica 1×1
  sem amostras. Estado: **corrigido** (`a031822`).
- **Teste que impede a volta:** `serrilhado.mjs` (alta sem degraus), capturas da alta e a VRAM medida pela sonda
  (`compilacoes.mjs`: renderbuffers de um alvo só).
- Fonte: L1.

### R77 · Confirmação por timer falhava com quadros longos; clique fantasma na tela nova
- **Sintoma:** com a máquina carregada, o 2º toque em "Mapa da jornada" só pedia a confirmação de novo; depois de
  "Mapa da jornada", o clique de compatibilidade caía numa ilha do mapa.
- **Causa (confirmada no navegador):** (1) o estado "pedindo confirmação" dependia de um `setTimeout` de 3 s, e a pausa
  continuava redesenhando a cena (quadros de 1–3 s sem GPU), atrasando os eventos; (2) o navegador gera o `click` de
  compatibilidade depois do `pointerup` no que estiver embaixo do dedo na tela nova.
- **Correção:** confirmação pela hora do 1º toque; `preventDefault` no `touchend` do botão que já agiu; a pausa
  desenha a cena uma vez e para. Estado: **corrigido** (`ab17eda`).
- **Teste que impede a volta:** `test/e2e/interface.mjs` (o 2º toque sai; o 1º nunca).
- Fonte: L1.

### R78 · Sem a sombra do cenário fixo, a alta fica até 2,3 pontos de L\* mais clara
- **Sintoma:** nas capturas antes × depois (p012 e p05, 844×390@2), a alta sobe L\* de +0,4 a +2,3 (cap. 2 p012 e
  cap. 6) e a % de sombra cai 0,3–6,5 pontos; a média não muda (|ΔL\*| ≤ 0,1).
- **Causa (confirmada):** R37 tirou a sombra que o cenário fixo projetava nele mesmo (a correção pedida pelo plano). O
  aceite do L1b pede |ΔL\*| ≤ 1: os dois pedidos se chocam. Com a sombra só dos dinâmicos o cap. 2 alta fica em 297
  mil triângulos (teto 300 mil); devolver a sombra do cenário, mesmo com a câmera justa, redesenharia 2–3 pedaços de
  16 m do cenário no mapa de sombra (hipótese: passaria do teto; não medido).
- **Correção:** nenhuma no L1. Alta − média (§5.3: \|ΔL\*\| ≤ 3, Δsat ≥ −0,03) chega mais perto de 0 nos caps. 1,
  2 (p012: −2,2 → +0,1), 3 e 5, e se afasta nos caps. 4 (+2,0 → +2,9; Δsat −0,029 → −0,036), 6 (−0,8 → +1,1) e 7
  (p05 +4,4 → +5,1, que já passava do teto; Δsat −0,086 → −0,107). Escurecer o pé das paredes e o chão sob as copas na
  oclusão assada (`cenario.ts`) é do L7. Estado: **planejado** (L7).
- **Teste que impede a volta:** `comparar.mjs` alta × média e alta antes × depois no L7.
- Fonte: L1.

## Lote L8a (balões e roteiro, 2026-11-24)

### R79 · Lição: outro lote commitou um trecho meu ainda sem os arquivos dele
- **Sintoma:** o commit `6f17bbd` (L1a, `src/ui/partida.ts`) levou junto as linhas do L8a que importam
  `./baloes`, arquivo que ainda não estava no git. Entre `6f17bbd` e `e7d4a75` o HEAD não compilava (`tsc`: módulo
  `./baloes` não encontrado).
- **Causa (confirmada no `git show 6f17bbd`):** dois lotes mexiam ao mesmo tempo em `partida.ts` no mesmo diretório; o
  `git add src/ui/partida.ts` pega o arquivo inteiro, com o trecho do outro.
- **Correção:** o L8a commitou os arquivos novos logo em seguida (`c983e2b`, `e7d4a75`). Estado: **lição**: antes de
  `git add` num arquivo que outro lote também edita, conferir `git diff <arquivo>` e, se houver trecho alheio, pôr no
  índice só o seu (`git diff <arquivo> > p; editar p; git apply --cached p`). Quem cria arquivo novo e mexe num arquivo
  compartilhado commita os dois juntos, o quanto antes.
- **Teste que impede a volta:** `npx tsc -p .` antes de cada commit (o hook de pré-commit pode rodar).
- Fonte: L8a.

### R80 · No convidado, o tick mostrado volta uns ticks e recomeçaria o roteiro
- **Sintoma (risco, achado lendo o código antes de ir ao ar):** o diretor de balões tratava "tick menor que o
  anterior" como recomeço da fase (o gancho `roteiro` dos testes volta o tick a 0) e zerava tudo: a abertura sairia de
  novo no meio do capítulo no celular da Bruna.
- **Causa (confirmada no código):** no convidado, `interpolar` devolve o tick do instantâneo `b`; quando o par de
  instantâneos troca (sem par que cerque o alvo, o laço usa o primeiro e o último do buffer), o tick mostrado pode
  voltar alguns ticks.
- **Correção:** só um recuo de mais de 2 s (120 ticks) recomeça; um recuo menor segura o relógio do diretor no maior
  tick visto e ainda usa os eventos do quadro. Estado: **corrigido** (`c983e2b`).
- **Teste que impede a volta:** `test/roteiro.test.ts` › "convidado: o tick mostrado pode voltar uns ticks" e o e2e
  em dupla (`test/e2e/baloes.mjs`: 22 falas iguais no anfitrião e no convidado, com o mesmo id, quem e texto).
- Fonte: L8a.

### R81 · Balão descia para baixo da cabeça e tapava a plaquinha do nome
- **Sintoma:** na captura do e2e (844×390, tick 803), com o balão da Dona Lume logo acima do Natan, o "Obrigado por
  voltar." do Natan ficou em cima do nome dele, com a ponta virada para cima.
- **Causa (confirmada pela conta):** `posicionarBalao` escolhia o lugar livre mais perto (|dx| + 1,5·|dy|); descer
  20 px custava menos que andar 116 px para o lado.
- **Correção:** descer abaixo da ponta custa 8× por px. Estado: **corrigido** (`3f36747`).
- **Teste que impede a volta:** `test/baloes.test.ts` › "R81: com outro balão logo acima, desvia para o lado" (falha
  com o custo antigo).
- Fonte: L8a, capturas de `test/e2e/baloes.mjs`.

### R82 · Um balão cruzou o ❚❚ numa amostra do e2e (2 de 4 tamanhos, numa rodada)
- **Sintoma:** numa rodada de `test/e2e/baloes.mjs`, "Juntos, no três?" (fim do cap. 1) cruzou o `#bt-pausa` em uma
  amostra no 844×390 e outra no 873×393. Nas outras três rodadas completas (4 tamanhos cada, 140–170 amostras por
  tamanho) nada cruzou.
- **Causa (hipótese, não confirmada):** os retângulos dos controles e do HUD ficavam guardados e só eram remedidos a
  cada 30 quadros **com balão** (a 3–8 fps sem GPU, vários segundos). Medido: o ❚❚ anda 6 px quando o placar passa de
  "★ 9" para "★ 30". Só isso não explica o cruzamento (a folga é 6 px e o ❚❚ fica dentro da `.hud-linha`
  medida); a captura da amostra não foi guardada. O e2e agora grava os dois retângulos e o que o jogo calculou quando
  reprova.
- **Correção:** remedir os obstáculos a cada balão novo e a cada 0,5 s de relógio. Estado: **em observação** (a
  rodada seguinte passou nos 4 tamanhos; `48d10e6`).
- **Causa confirmada (QA da fatia 1):** o QA reproduziu em 3 de 4 tamanhos, sempre "Juntos, no três?", e o
  diagnóstico do e2e mostrou que **o DOM não estava onde o jogo calculou** (ex.: jogo l = 511, tela l = 445). A
  animação de entrada (`baloes.css`, `scale: .85 → 1`) usa a propriedade `scale`, que o navegador aplica **antes** do
  `transform`; com o lugar em `transform: translate(...)`, o deslocamento também encolhe a 85 %, e por 0,18 s o
  balão aparece mais perto do canto de cima à esquerda, por cima do ❚❚. Conta: 70,5 + 0,85 × (511 − 70,5) = 445 (w =
  141); no 915×412, 547 → 476; idem medido numa página isolada no Chromium ([445, 25, 565, 52] com `transform`;
  [522, 29, 641, 56] com `translate`, dentro do retângulo calculado).
- **Correção nova:** o lugar vai na propriedade `translate` (`baloes.ts`), que vem antes do `scale`; o balão cresce
  no próprio lugar. Estado: **corrigido** (QA da fatia 1).
- **Teste que impede a volta:** `test/e2e/baloes.mjs` (T-U1 jogando, com o diagnóstico na mensagem) e
  `test/baloes.test.ts` "R82" (estático: lugar em `translate`, a entrada não anima `translate`).
- Fonte: L8a; causa e correção, QA da fatia 1.

### R83 · O treino mudava o progresso da campanha na memória
- **Sintoma (risco, achado lendo o código antes do salvo v2):** concluir um capítulo no "Treinar sozinho" registrava o
  resultado no progresso em memória e o mapa passava a mostrá-lo; só não ia ao `localStorage` porque `guardar()` era
  do anfitrião. Com a gravação em `pagehide` do L2b, isso iria parar no salvo.
- **Causa (confirmada no código, `cc913e0`):** `concluirCapitulo`, `fimDaCena` e `vencerArena` (`main.ts`) mudavam
  `progresso` em qualquer modo.
- **Correção:** só o solo e o anfitrião mudam a campanha (`gravaCampanha()`); o convidado grava o que chega; o treino
  nada. Estado: **corrigido** (`d7c86a3`).
- **Teste que impede a volta:** `test/e2e/solo.mjs` parte 3 (T12: `edm-salvo-v2` idêntico byte a byte depois de 2 min
  no Quintal, de `pagehide` de mentira e de um capítulo no treino).
- Fonte: L2b.

### R84 · O convidado não falava nada ao entrar: o primeiro "conectado" dele dispara antes de o fluxo ouvir
- **Sintoma:** no e2e do L2b, com a Bruna criando a sala num aparelho novo e o Natan entrando com a jornada dele, os
  dois ficavam com a jornada vazia da Bruna: a oferta da campanha do convidado (mandada no `conectado`) nunca saía.
- **Causa (confirmada no código):** em `entrarSala` (`src/net/rede.ts:179–183`), `canal.ligar(dc)` chama
  `aoMudarEstado('conectado')` **antes** do `resolve(con)`; o `main.ts` só liga o seu `aoMudarEstado` depois do
  `await entrarSala(...)`. Então, no convidado, o ramo de `conectado` só roda nas reconexões. Nada dependia disso antes
  do L2b.
- **Correção:** o convidado manda a oferta (`'salvo'` com a campanha dele de antes de entrar) logo depois de
  `ligarConexao`, e de novo a cada reconexão. Estado: **corrigido** (`cf75eab`).
- **Teste que impede a volta:** `test/e2e/solo.mjs` parte 4 (os dois aparelhos gravam a jornada do Natan com o mesmo
  id e o mapa da anfitriã oferece "Continuar · lanterna").
- Fonte: L2b.

### R86 · `dupla.mjs` reprova às vezes na 1ª amostra de sincronia depois do `roteiro()`
- **Sintoma:** "posições em sincronia durante o capítulo" reprovou em 2 de 4 rodadas com o build do L4 (maior desvio
  0,87–0,93 m, sempre na 1ª amostra, tick 21 do convidado, logo depois de o anfitrião recomeçar a fase pelo gancho
  `roteiro`); nas outras 2 rodadas passou com 0,10–0,11 m. O build de antes do L4 passou nas 2 rodadas feitas na mesma
  carga (0,11–0,13 m; 1ª amostra 0,02 m). A máquina estava com carga 8–10 (outros lotes rodando).
- **Causa (hipótese, não confirmada):** a amostra pega o convidado ainda na transição do recomeço (o Natan aparece em
  x 3,00, a posição inicial da Bruna); a predição/suavização do convidado (L3b) atravessa o salto do recomeço. Não
  achei relação com o arsenal: o arsenal, os elementos e a mochila batem nos dois no fim (verificação nova do A8).
- **Causa provável (lida no código pelo QA da fatia 1):** o `roteiro()` recomeça a fase no anfitrião sem remontar a
  partida, então o tick volta a 0. No convidado, (a) o `buffer` de instantâneos ainda tinha os da fase velha e
  `interpolar(a, b, k)` misturava a posição velha com a nova (só não mistura acima de 3 m), com o tick da nova; e
  (b) o `Preditor` ignorava todo instantâneo com tick ≤ o último visto, ou seja, a fase nova inteira até passar o tick
  antigo. A mistura de (a) dá até metade da diferença (≤ 1,5 m), compatível com 0,85–0,93 m. Não reproduzi de novo:
  numa máquina sem carga (carga ≈ 1) o build de antes reprovou 1 de 3 rodadas (0,85 m) e passou 2 (0,07 m).
- **Correção:** o convidado esvazia o `buffer` quando o tick de um instantâneo é menor que o do último
  (`partida.ts`), e o `Preditor` esquece o último tick quando o novo é mais de 60 ticks mais velho, ou quando chega
  instantâneo sem `sq` (`predicao.ts`). Estado: **corrigido** (QA da fatia 1); o recomeço só acontece no gancho de
  teste hoje, mas o mesmo valeria para qualquer recomeço futuro sem remontar.
- **Teste que impede a volta:** `test/predicao.test.ts` "R86: o anfitrião recomeça a fase" (reprova no código antigo);
  o `dupla.mjs` agora diz em que amostra foi o maior desvio. Depois da correção: 2 de 2 rodadas aprovadas (0,07 e 0,09 m).
- Fonte: L4 (`tools/revisao/l4`, rodadas em cópia isolada do repositório).

### R87 · Lição: teste de rede que olhava um campo que a mudança tornou inútil
- **Sintoma:** "tiro do convidado (J) aparece no anfitrião" (`dupla.mjs`) reprovou com o arsenal.
- **Causa (confirmada):** o teste aceitava `jogadores[1].recarga > 0` (o relógio do Lança-Estrelas, 0,33 s); com o
  arsenal esse campo fica 0, e a pedrinha da Bruna bate no cubo de x 8 em ~2 ticks e some antes da amostra de 80 ms.
- **Correção:** o teste olha a contagem de tiros do anfitrião e a cadência do arsenal (`arsenal.espera`). Estado:
  **corrigido** (L4). Regra: quem troca um campo do estado procura os testes e2e que leem esse campo (`grep` em
  `test/e2e`), não só os vitest.
- **Teste que impede a volta:** `test/e2e/dupla.mjs` (passou nas 4 rodadas depois da correção).
- Fonte: L4.

### R88 · Lição: o L4 apagou o rascunho não commitado do REGISTRO do L2b
- **Sintoma:** depois do commit `3e271a7`, `docs/revisao/REGISTRO.md` na árvore de trabalho ficou vazio. O
  rascunho do L2b (status do R22, R83 "O treino mudava o progresso da campanha na memória" e o R84 dele, "O convidado
  não falava nada ao entrar…") ainda não estava commitado e se perdeu. Voltei o arquivo ao HEAD.
- **Causa (confirmada):** um script Python do L4 fez `open(p, 'w').write(fix(open(p).read()))`. O `open(p, 'w')` é
  avaliado antes e trunca o arquivo, então a leitura volta vazia.
- **Correção:** ler numa variável antes de abrir para escrita. Para arquivo que outro lote está editando sem commit,
  mexer só no índice (`git hash-object -w` + `git update-index --cacheinfo`, a partir do HEAD), como o L4 já fazia
  para `index.html`, `telas.ts` e o próprio REGISTRO, e não reescrever a árvore de trabalho. Estado: **o L2b precisa
  reescrever o R83, o R84 e a atualização do R22** (os títulos estão acima; o texto não foi recuperado).
- **Teste que impede a volta:** nenhum automático (é processo). Fica a regra.
- Fonte: L4.

## QA da fatia 1 (L1, L2a, L2b, L4, L8a; integração, 2026-11-24)

### R89 · `arena.mjs treino` reprovava: esperava que a vitória no treino contasse na jornada
- **Sintoma:** `node test/e2e/arena.mjs treino` reprovou em "capítulo 7 conta como concluído (★ undefined/undefined)"
  e "final marcado como visto". A luta, a lembrança, o final e os créditos estavam certos.
- **Causa (confirmada no código):** o L2b separou o treino da jornada (R83, T12: o treino só grava `edm-treino-v1`),
  mas o e2e da arena, escrito antes, conferia a jornada também na parte do treino. O jogo está certo; o teste ficou
  velho. Nenhum lote rodou `arena.mjs` depois do L2b.
- **Correção:** na parte do treino, o `arena.mjs` agora confere o contrário (o capítulo 7 e o final **não** entram na
  jornada); na dupla continua conferindo que contam. Estado: **corrigido** (QA da fatia 1). Mudança mínima num
  arquivo da equipe da Arena.
- **Teste que impede a volta:** o próprio `arena.mjs` (treino APROVADO, dupla APROVADO no HEAD do QA).
- Fonte: QA da fatia 1.

### R90 · No Quintal de Treino, o chão da frente cobre os dois personagens (só as plaquinhas aparecem)
- **Sintoma:** nas capturas do toque (`tools/revisao/qa/fatia1_toque.mjs`, 844×390 e 915×412, x ≈ 11 do Quintal),
  o degrau vermelho da frente tapa o Natan e a Bruna; só os nomes e o efeito do golpe aparecem.
- **Causa (hipótese):** o Quintal (`EXEMPLO_MECANICAS` + bonecos) tem um piso mais alto perto da câmera e a câmera
  baixa do 2.5D passa por ele (é o caso C9 de oclusão do L3a). Não medido com o raio câmera → cabeça.
- **Correção:** nenhuma ainda. Estado: **planejado** (L3a, critério 6 de oclusão, incluir o Quintal nas 100
  posições; ou o L2b/L7 baixar a borda da frente do Quintal).
- **Teste que impede a volta:** o critério 6 do L3a, com o Quintal na lista.
- Fonte: QA da fatia 1 (`test-out/qa-fatia1/*_9_quintal.png`).

## Rede entre casas diferentes (engenheiro de rede, 2026-11-24)
Pedido do jogador: "Tentei conectar com a minha namorada e não deu. Eu tenho que estar na mesma internet que ela?"
Não deveria precisar. Achei duas causas confirmadas e duas menores.

### R91 · Não existe TURN: o padrão do PeerJS aponta para nomes que não existem mais
- **Sintoma:** com um celular no 4G e o outro num Wi-Fi, a sala não conecta. No mesmo Wi-Fi conecta.
- **Causa (confirmada):** o PeerJS 1.5.5 usa por padrão `turn:eu-0.turn.peerjs.com` e `turn:us-0.turn.peerjs.com`
  (`node_modules/peerjs/dist/bundler.mjs`, `DEFAULT_CONFIG`). Em 2026-11-24 esses nomes **não têm registro A, AAAA
  nem CNAME** (consulta DoH em `dns.google` e `cloudflare-dns.com`; `0.peerjs.com`, a sinalização, resolve e responde).
  Sem TURN, só há o caminho direto e o STUN. O 4G costuma usar NAT de operadora, e aí o caminho direto entre redes
  diferentes muitas vezes não passa. Isso **não dá para medir daqui**: o contêiner não tem DNS nem UDP para fora. O
  efeito no 4G real é **hipótese** forte, a falta do TURN é fato. O Open Relay "estático" da Metered
  (`openrelay.metered.ca`) também acabou: resolve para `192.0.2.1` (endereço de documentação) e hoje exige conta.
- **Correção:** `src/net/ice.ts`. A lista de servidores vem de `public/rede.json` (`iceServers` e/ou `turnApi`, o
  endereço de credenciais da Metered) ou das variáveis `VITE_TURN_*`, mais o STUN do Google e da Cloudflare. O TURN do
  PeerJS continua na lista, caso volte. O convidado alterna a política por tentativa: a 1ª é `all`, e a 2ª (8 s depois)
  é `relay`, desde que haja TURN que funcione. Sem TURN, todas são `all`. O `?ice=relay` força a retransmissão. O
  service worker não guarda o `rede.json`. Estado: **corrigido no código; falta o jogador criar a conta gratuita de TURN**
  (Metered/Open Relay, 20 GB/mês) e me passar o endereço de credenciais para o `rede.json`. Sem isso, entre 4G e Wi-Fi
  continua dependendo da sorte do NAT.
- **Teste que impede a volta:** `test/rede_ice.test.ts` (o TURN do PeerJS não conta como "vivo"; política
  all/relay; validação da lista da API; `turnApi` por http de fora é ignorada). `test/e2e/rede.mjs relay` sobe um TURN
  local (node-turn) servido pelo `rede.json → turnApi`. A tela de teste mostra `relay 1` e "funciona (93–140 ms)", e com
  `?ice=relay` a sala conecta com o caminho `relay/udp`.

### R92 · Quem cria a sala sai do jogo para mandar o código, e a sala some
- **Sintoma:** o convidado vê "Sala não encontrada. Confira o código." ou "Sala não encontrada ou sem resposta.", com o
  código certo.
- **Causa (confirmada, reproduzida):**
  - Quem cria a sala toca em Compartilhar ou abre o WhatsApp, e o jogo vai para segundo plano. Aí acontece uma de duas
    coisas:
    - O celular derruba o socket da sinalização. O servidor PeerJS remove o id na hora (`_configureWS`, `close`), e o
      pedido do convidado expira em 5 s com `peer-unavailable`. O `entrarSala` desistia no 1º `peer-unavailable`.
    - O JS congela com o socket vivo. A oferta fica parada, e o convidado desistia aos 15 s.
  - A volta também falhava: o anfitrião só religava no evento `disconnected`, que um socket morto em silêncio não dispara.
  - `test/e2e/rede.mjs socket congelado` com o build de antes (`d8d0440`): A fica 25 s fora (`Debugger.pause`; o
    `Page.setWebLifecycleState frozen` não congela página visível no Chromium sem tela, medido). **Os 2 cenários
    reprovaram:** B parou em "Sala não encontrada. Confira o código." e em "Sala não encontrada ou sem resposta.".
- **Correção:** `src/net/rede.ts` e `src/main.ts`.
  - **Anfitrião:** ao voltar ao app (≥ 2 s fora), desliga e religa a sinalização com o MESMO id e o mesmo token. Se o Peer
    morrer, um novo pede o mesmo id a cada 3 s.
  - **Convidado:** insiste por 60 s. Faz uma oferta nova a cada 8 s, ou a cada 2,5 s enquanto a sala está sumida. As
    ofertas velhas continuam valendo até uma abrir. O anfitrião fica com o canal em que o convidado fala primeiro.
  - **Mensagens claras:** "Esperando quem criou a sala voltar para o jogo… (42 s)". Erros por tipo em
    `src/net/falhas.ts`: sinalização, sala, ausente, NAT, versão, WebRTC e cheia.
  - **Link de convite** `?sala=CÓDIGO`: entra direto, sem digitar nem tocar. O Compartilhar usa `navigator.share` com o
    link.
  - **Tela "Testar conexão"** no menu e na sala: mostra a sinalização, os tipos de candidato e o relay de ponta a ponta,
    com o texto para copiar.
  - Estado: **corrigido**.
- **Teste que impede a volta:** `test/e2e/rede.mjs` (socket e congelado com A fora por 30 s: os dois chegam ao prólogo
  1,7–3,9 s depois da volta em 3 rodadas, sem ninguém tocar; link, 0,5–0,7 s; teste). `dupla.mjs` e `solo.mjs` continuam passando.

### R93 · Versões diferentes nos dois celulares só davam um aviso no console
- **Sintoma (risco):** um celular com o jogo velho na memória (app da Tela de Início suspenso há dias) e o outro com o
  novo simulam diferente, e ninguém fica sabendo.
- **Causa (confirmada no código):** `'oi'` comparava só `VERSAO` ('0.4.0', escrita à mão) e fazia `console.warn`. O
  service worker já busca a página na rede primeiro, então o cache não é a causa principal.
- **Correção:** o `'oi'` leva também o `build`, o hash do `index-*.js`. Se for diferente, aparece uma faixa vermelha
  nos dois celulares: "Fechem o jogo nos dois e abram de novo pelo link". O aviso não bloqueia. Estado: **corrigido**.
- **Teste que impede a volta:** nenhum automático (os e2e usam o mesmo build nos dois). Fica a mensagem em
  `rede_ice.test.ts`.

### R94 · Navegador embutido de app e código com letras confusas
- **Causa (verificada no código):**
  - O alfabeto do código já evita I, L, O, 0 e 1, mas digitar O ou 0 procurava a sala inexistente.
  - O link aberto dentro do Instagram ou do Facebook usa o navegador do app. No iOS, o WKWebView tem WebRTC desde o
    14.3, e o WebView do Android também tem. Ele pode ser derrubado em segundo plano, mas não é bloqueio certo. O
    Safari funciona com o PeerJS 1.5.5 (serialização binária).
- **Correção:** o código com I, L, O, 0 ou 1 avisa na hora. A falha ao entrar diz "abra no Chrome ou no Safari"
  quando o UA é de app (`navegadorDeApp`). Sem `RTCPeerConnection`, aparece a mensagem `webrtc`. Estado:
  **corrigido**.
- **Teste que impede a volta:** `rede_ice.test.ts` (`navegadorDeApp`, mensagens).

## Companheiro do jogo, Lote L6 (2026-11-24)

### R95 · No solo, a Bruna do jogo não pula na caixa alta (o jogador não consegue subir)
- **Sintoma (relato do jogador, celular, 2026-11-24):** jogando de Natan no solo, na caixa alta do cap. 1 (x 52–58,
  2,8 m) ele aperta ✋ do lado da Bruna, mas ela não pula; depois ele não tem como subir com a mão dela.
- **Causa (confirmada no código):** o assento do outro personagem no solo era o `Seguidor` provisório do L2b
  (`src/core/assento.ts`), que só anda atrás e pula degrau e vão; ele ignorava o impulso recebido (o `maos:` do
  jogador dá `impulso` 0,6 s ao parceiro, e só um pulo dentro desse tempo vira superpulo) e nunca apertava ✋.
- **Correção:** `Companheiro` (L6). Ao receber a mão do jogador, ele escolhe pelo mapa de apoio o lugar alto mais perto
  (de preferência o do caminho do jogador), prevê o superpulo com a física do núcleo
  (`src/core/companheiro/navegacao.ts`, `preverCorpo`) e pula no tick seguinte. Lá de cima, vai até a beira e aperta
  ✋ quando o jogador está embaixo, ao alcance (puxar). O inverso também vale: ele dá o impulso e depois pede para ser
  puxado. Sem resposta, vira bolha e vem (reagrupar). Estado: **corrigido**.
- **Teste que impede a volta:** `test/companheiro.test.ts` › "subir com a mão contando com o pulo da Bruna" (Natan e
  Bruna: mão da pessoa → superpulo do companheiro em 1 tick → puxão → a pessoa sobe), os 7 capítulos nos dois
  sentidos e com a pessoa que pede a mão, e `test/e2e/companheiro.mjs` (no navegador, pelo teclado).
- **Limites (não esconder):** o "jogador humano" dos testes é um script (`test/fases/humano.ts`) que pula os
  obstáculos com o mesmo piloto genérico do companheiro e atende os pedidos dele (✋, segurar ✋, ir até a seta);
  uma pessoa de verdade pode errar o ponteiro ou a argola: aí entram a dica (20 s), "vou primeiro" (45 s) e o atalho
  (60 s, só depois de 3 tentativas). Nos trechos em que o companheiro não sabe passar sozinho (ponteiros, alguns
  vãos), ele vira bolha e vem (1 a 5 vezes por capítulo). A seta no chão do pedido ainda não é desenhada (só o
  balão e o botão piscando). O custo medido no PC é 9–110 µs por tick (média por capítulo); no Redmi não foi medido.


## QA do L6 e da rede (integração, 2026-11-24)

### R96 · Cair num vão segurando o joystick para a frente vira um laço de quedas sem fim
- **Sintoma (QA jogando pelo toque, cap. 1 no solo):** no vão de x 26–28 a pessoa cai, volta na beira e cai de novo,
  sem nunca pisar; 286 quedas num cap. 1 e 60 s presos até o Atalho da Dona Lume. Vale para o solo e para a dupla.
- **Causa (confirmada no código, `src/core/sim.ts`):** o ponto seguro é o último tick no chão, quase sempre a beira
  de onde a pessoa saiu; a volta põe o corpo 0,5 m acima dele com velocidade zero. Com o joystick ainda para a frente,
  o corpo passa da beira (0,09 m) antes de cair os 0,5 m: não pisa, e sem pisar o pulo não sai. Quem segura para a
  frente (o normal no celular) fica no laço até soltar o polegar.
- **Correção:** `recuarDaBeira`: a volta é até 0,8 m para dentro da plataforma em que a pessoa estava, se o corpo cabe
  ali (sem parede no caminho). Estado: **corrigido**.
- **Teste que impede a volta:** `test/queda.test.ts` (cai segurando para a frente → pisa antes da beira → pula o vão,
  no máximo 2 quedas; e a volta nunca põe o corpo dentro de parede nem anda mais de 0,8 m, em todas as pontas de
  plataforma dos 7 capítulos). Antes da correção o 1º teste reprovava ("pisa no chão antes da beira": false).
