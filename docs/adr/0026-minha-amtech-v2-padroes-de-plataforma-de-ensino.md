# 0026 · Minha AMtech v2: uma casca profissional com os padrões das plataformas de ensino

- **Status:** aceita ao juntar o PR (decisão do Alan em 30/11/2026: "só eu, Minha AMtech; começar por ADR e protótipo")
- **Data:** 2026-11-30
- **Rever em:** depois da fase A2, junto com a [ADR 0024](0024-frontend-minha-amtech-e-instituto.md)

## Contexto

O Alan pediu "outro sistema central, muito mais profissional", seguindo todas as regras do repositório, com cinco referências:
Alura, Rocketseat, DIO, Udemy e Estácio. Duas perguntas definiram o escopo:

1. **Para quem?** Só para ele (Minha AMtech). O portal do aluno (Instituto AMS) continua separado e na fase I0. A Central executa comandos
   no notebook, então aluno nunca entra nela (ADR 0024, Segurança).
2. **Por onde começar?** Por esta ADR e um protótipo navegável, para ele aprovar antes de qualquer código no servidor.

As cinco referências são plataformas para **alunos**. O que serve aqui são os padrões de tela que elas acertaram, aplicados a quem
estuda, ensina, vende e constrói sozinho, com TDAH (uma porta só, uma ação por tela).

## Decisões

1. **A ADR 0024 vale para a Minha AMtech** (6 destinos, caixa "Para você decidir", Modo técnico, paleta Aura fixa, sem build).
   *Atualizado pela [ADR 0028](0028-marca-amtech-e-mapa-de-requisitos-da-central.md): marca AMTECH no lugar da paleta Aura e 7 destinos (Criar, Negócios e Setup).*
   A parte do Instituto AMS continua proposta até a fase I0.
2. **Padrões adotados, um por referência, sempre ligados a algo que o setup já tem:**

   | Referência | Padrão | Na Minha AMtech | Fonte no setup |
   |---|---|---|---|
   | Alura | Formações com progresso e "continue de onde parou" | Início abre no assunto atual; aba Trilhas com as 16 seções do mapa | `data/professor/mapa-assuntos.json` |
   | Rocketseat | Jornada e sequência de dias | Minha jornada com os 5 níveis do Professor; horas da semana contra a meta de 20 h | `curriculo.json` (`niveis`), `registro.py` |
   | DIO | Trilha que destrava por etapa; desafios | Assunto trancado até passar na prova do que ele depende, mostrando do que depende; exercícios N1–N4 | `depende` do mapa; método do Professor |
   | Udemy | Player com sumário ao lado e notas | Aula com os 7 passos (diagnóstico → blocos de 25 min → N1–N4 → ficha → prova → colher) e notas por assunto | `docs/professor/metodo.md` |
   | Estácio | Calendário acadêmico e avaliações | Aba Agenda (rotina de estudo; datas da Licenciatura pelo Google Agenda, se você decidir conectar); prova do assunto | rotina do PLANO-PASSO-A-PASSO |

3. **Padrões recusados, de propósito:**
   - **Ranking e pontos (XP):** são para comparar pessoas; aqui só existe você, e pontos puxam para a quantidade, não para "passou na prova".
   - **Catálogo e vitrine de cursos:** o mapa já decide a ordem; um catálogo é mais uma escolha para fazer (TDAH).
   - **Vídeo de curso pago dentro da tela:** curso pago e transcrição nunca entram no setup (regra "Nunca"); a tela diz qual curso assistir e cobra depois.
     Vídeo **seu** entra pela decisão 7.
   - **Fórum:** as dúvidas vão para o Delegar (IA local, R$ 0) ou para as notas.
4. **Três peças novas na casca** (o motor da v1 não muda):
   - **Modo foco:** tela cheia, 25 min, e o protocolo de fim de bloco com os 5 itens antes de fechar (vira `just professor fechar ID MIN`);
   - **Procurar (Ctrl K):** telas, ações e os 180 assuntos num lugar só;
   - **Silêncio** das 22h30 às 6h30 e no domingo, visível no topo.
5. **Os dados do protótipo vêm sempre de `data/*.json`.** `tools/central/prototipo.py` gera `docs/central/prototipo/dados.js`, e o
   `--check` está no `just check` e no CI. Progresso, horas e pedidos aparecem com a marca "exemplo", porque moram no `nucleo.db`, que não vai para o Git.
   O protótipo v1 (254 KB copiados à mão em 21/11, desatualizado segundo a avaliação de 25/11) sai do repositório; continua no histórico do Git (commit `b5fe68a`, versão 2.62.0).
6. **O protótipo já segue as regras da Central:** JavaScript só de arquivo (CSP sem script inline), nenhum `onclick` no HTML, só ícones
   Lucide, cores só dos tokens Aura, alvo de toque de 44 px, foco visível, 390 px sem rolagem lateral e sem dado de aluno.

7. **Videoaulas, laboratórios virtuais e artigos** (pedido do Alan em 30/11, no mesmo PR). A aula passa a ter 8 passos: diagnóstico →
   **videoaula** → **artigo** → **laboratório** → N1–N4 → ficha → prova → colher. A aba **Conteúdos** junta os três tipos, com filtro.
   - **Videoaula:** só vídeo **seu**, gravado por você, guardado no notebook e no backup, nunca no Git nem em IA, tocado pelo `<video>` da Central
     com velocidade, legenda `.vtt` e "marcar este momento" nas notas. Vídeo de outra pessoa (os episódios do Akitando indicados no currículo)
     **abre no site dela**: nada de iframe de terceiros. Curso pago continua fora (decisão 3).
   - **Artigo:** o **seu** texto de `mapa-de-estudo/assuntos/ID.md`, convertido de Markdown pela Central, nas seções da ficha dupla
     (ideia, código, por que importa, ligação com o próximo), com as fontes oficiais e as licenças de `data/fontes.json` e as leituras do
     Akita com tempo de leitura. O protótipo não traz texto gerado por IA: onde falta o seu texto, aparece "por escrever".
   - **Laboratório:** fonte única em **`data/laboratorios.json`** (formato novo, por isso esta ADR). Dois tipos:
     - `navegador`: o código roda num **Web Worker** com tempo limite de 2 s; não lê arquivo nem alcança o notebook (a CSP da Central precisa de `worker-src blob:`);
     - `notebook`: só os containers e scripts que **já existem** no repositório (`infra/lab-seguranca`, `infra/lab-alvo`, `scripts/wsl/lab-alvo.sh`),
       com portas em `127.0.0.1` ou rede interna, limite de memória e o nível da allowlist (`pede-ok` para subir containers). A Central nunca roda o que você digitou no terminal.

     O teste confere que todo arquivo citado existe e que todo assunto está no mapa.
   - Na Central de verdade, cada laboratório de notebook vira receita na allowlist (`data/central.json`) antes de ter botão: é a fase A3.

## Consequências

- Próximo PR, se você aprovar a direção: fase **A0** (`data/aura.json` + `aura.css` gerado + `--check`). A ordem seguinte está na [ADR 0027](0027-central-sem-notebook-casca-e-materiais.md): `just guardar` → **A1** (casca com menu opcional, em Jinja2) → caixa postal.
- A aba Estudar vira a fase A3 com os padrões acima; nenhuma tela nova executa nada fora da allowlist (`data/central.json`).
- O artefato antigo "Central AMtech" no claude.ai fica desatualizado; o novo é "Minha AMtech v2".

## Alternativas descartadas

- **Copiar o visual de uma das cinco plataformas:** contrariaria a RNFT-D01 e a RNFT-D06 (o Aura já existe) e seria trabalho derivado de marca alheia.
- **Next.js para a v2:** segunda base de código para um usuário só; a ADR 0023 mantém sem build.
- **Juntar painel e portal do aluno numa tela só:** abriria caminho de menores até um computador que executa comandos.
