<!-- Escrito à mão. Lista única do que falta resolver, por papel, no dev-setup v2.87.0 (04/12/2026). Substitui as listas soltas das avaliações de 25/11 e 30/11 como "o que fazer agora"; aquelas ficam como histórico. -->

# O que falta resolver, por papel (v2.87.0, 04/12/2026)

[← Índice da documentação](../README.md) · Avaliações anteriores: [25/11 completa](2026-11-25-avaliacao-completa.md) · [25/11 lacunas](2026-11-25-lacunas.md) · [30/11 Central × mercado](2026-11-30-central-mercado.md)

**Pedido do Alan (25/11):** ler as outras 3 conversas, organizar tudo, avaliar 100% do computador (lixo e arquivos repetidos) e o repositório, e listar o que precisa ser resolvido em cada papel.

**Como foi feito:** releitura do repositório na `main` de 04/12 (v2.87.0, 674 arquivos), `just check` completo (32 de 32 verdes e 26 testes do NestJS; os 49 que precisam do Postgres rodam no CI), contagens tiradas de `data/*.json` e as 3 conversas de 25/11 (abaixo). **O computador não foi varrido:** nenhuma pasta do notebook está ligada às sessões na nuvem. Para isso entrou o `just faxina` (seção 2).

Legenda: **P0** risco de perder dado ou vazar segredo · **P1** trava o uso da Central · **P2** melhora, sem urgência · **Alan** só você pode fazer · **Claude** dá para fazer por PR.

---

## 1. As 3 conversas de 25/11, organizadas

| Conversa | O que pediu | O que saiu | Situação hoje |
|---|---|---|---|
| Profissionais necessários para projetos | Que profissional ser para ter 100% do dev-setup rodando | "100% = trilha rápida 50/50 + `just verificar` verde"; papel de Analista de Infraestrutura/DevOps | Virou os **15 papéis do `CLAUDE.md`**. A definição de "100%" **não** foi adotada: o plano em vigor é instalar as 194 ferramentas |
| Validação dev-setup ponta a ponta | Testar tudo de ponta a ponta | Primeiro backup restic real (snapshot `563a4f5b`), `just validar` com 47 OK e 0 FALHA, senha do restic no caderno (etapa 7, página 17) | Feito. Depois vieram o backup externo (v2.58) e o cofre no snapshot (v2.59). **O HD externo ainda não foi conectado** |
| Planejamento de hardware / análise de duplicação | O que mudar para não haver duplicação | 6 itens: CI × `just check`, 4 grupos de arquivos idênticos, código repetido em `tools/`, fatos do plano repetidos, 5 resumos do plano, menores | Parte 1 feita (v2.62.3: o CI roda `just check`; os modelos da fábrica ficam só no `repo-aulas`; `pre-push` deixou de ser cópia). **O resto continua aberto** (seção 3, Back-end e Redator) |

---

## 2. O computador: o que dá para saber daqui e o que falta

**O que eu não consigo ver daqui:** os seus arquivos. Esta sessão roda num container na nuvem, e a lista de pastas do Remote Control está vazia.

**O que entrou para resolver isso:** `just faxina` (`tools/faxina/faxina.py`), **só leitura**. Ele varre a sua pasta de usuário do Windows (`/mnt/c/Users/...`) e a home do Ubuntu e grava `~/dev/FAXINA.md` com:

1. **Repositórios clonados mais de uma vez.** É o caso mais provável hoje: o `CLAUDE.md` cita `C:\Users\alanmateus\dev-setup`, `~/dev/dev-setup` e o vault em dois caminhos. Duas cópias divergem sem aviso.
2. **Arquivos duplicados por conteúdo** (tamanho → início → hash inteiro), com o espaço que cada grupo ocupa.
3. **Lixo regenerável:** `node_modules`, `.venv`, `__pycache__`, `.next`, caches, Temp e lixeira.
4. **Instaladores e imagens de disco** (`.exe`, `.msi`, `.iso`, `.zip`...) em Downloads e na Área de trabalho, com a idade.
5. **Os 20 maiores arquivos** e os **discos virtuais do WSL e do Docker** (`.vhdx`), que só crescem.

Nada é apagado, nada vai para a internet e nada vai para IA. No Ubuntu:

```bash
cd ~/dev/dev-setup && git pull && just faxina
```

Depois me mande o `~/dev/FAXINA.md` (ou só o resumo do topo) e eu monto o plano de limpeza, item por item, com `--simular` antes de qualquer remoção.

**Alternativa sem copiar arquivo:** no app do Claude no Windows, em Configurações › Claude Code › Remote Control, adicione a pasta `C:\Users\alanmateus\dev-setup`. Aí eu rodo a faxina daqui e leio o resultado direto.

---

## 3. O repositório, papel por papel

### 1 · Product Owner / Analista de Requisitos

| # | Problema | Evidência | Proposta | Quem | Prioridade |
|---|---|---|---|---|---|
| PO1 | **A Central está sendo escrita duas vezes.** A v1 em Python funciona (login, Hoje, Comandos, Aprovar, cofre, celular, paridade 0 com o protótipo) e agora está sendo reescrita em Next.js + NestJS + Prisma (N0 a N9) | `tools/central`: 6.751 linhas de Python; `apps/central-api`: 3.312 linhas de TypeScript repetindo login, CSRF, auditoria, allowlist e executor; ADRs 0023 → 0030 → 0031 em 4 dias | Decidir **um** destes: (a) parar a migração e usar a v1 por 2 semanas, como dizia a v2.73 ("A1 completa; próximo: 2 semanas de uso"); ou (b) seguir a migração e **apagar a v1 ao fim de cada fase N**, para nunca manter duas | Alan decide | **P1** |
| PO2 | **O critério de "pronto" da Central virou "paridade com o protótipo"**, e o protótipo não para de crescer | 1.263 elementos de paridade; 56 telas e abas; 41 RF e 12 RNF; 25 ideias novas na v2.68 | Critério de aceite de uso real: *abrir no celular, ver o que espera você, aprovar um item e rodar um comando, em menos de 1 minuto*. A paridade passa a ser só referência | Alan aprova | P1 |
| PO3 | **Nenhuma renda ainda** | `data/portfolio.json`: 98 ofertas, 86 ideias, 1 lançada (o catálogo, grátis) — igual a 25/11 | Uma oferta da onda 0 com data de lançamento na agenda da semana, ao lado da Central | Alan | P1 |
| PO4 | **O roteiro continua crescendo** | 611 passos e 1.489 horas (eram 595 e 1.471 em 25/11) | Passo novo só entra junto com um passo feito ou retirado; o `just check` pode contar e avisar | Claude (aviso) + Alan (regra) | P2 |

### 2 · Arquiteto de Software

| # | Problema | Evidência | Proposta | Quem | Prioridade |
|---|---|---|---|---|---|
| AR1 | **Dois motores e dois bancos da Central ao mesmo tempo** | FastAPI em `:8700` lendo as tabelas `central_*` no `nucleo.db` (SQLite) e NestJS em `:8701` no Postgres `:5434`; um teste cruzado garante que os dois calculam a mesma assinatura e senha | Uma ADR curta com a data em que a v1 sai, e uma tabela "fase N → o que da v1 é apagado". Sem isso, toda correção de segurança precisa ser feita duas vezes | Claude (ADR) + Alan (decisão PO1) | **P1** |
| AR2 | **Quatro ADRs da Central em 5 dias** (0023, 0030, 0031 e a 0028 de marca) | Trocar de stack depois de pronto é o "custa caro desfazer" que a ADR existe para evitar | Regra: ADR que troca stack de algo já em uso precisa de um motivo medido (bug, limite, custo), não só de alinhamento | Alan aprova | P2 |
| AR3 | **Ponto único de falha: o notebook** | A Central, o Núcleo, o backup e o bot dependem do notebook ligado e do WSL aberto | Continua decidido (VM depois da primeira renda). Só deixar visível na Central: "notebook desligado = Central fora do ar" | Claude | P2 |

### 3 · UX/UI Designer

| # | Problema | Evidência | Proposta | Quem | Prioridade |
|---|---|---|---|---|---|
| UX1 | **56 telas e abas para um usuário** | Paridade = 0 em 56 telas e abas; a ADR 0031 acrescenta perfis e Modo simples | Para a v1 de uso: Início (com "Para você decidir"), Comandos e Ajustes. O resto fica atrás de "Mais" até ser usado | Alan aprova | P1 |
| UX2 | **O Telegram saiu (número banido) e os avisos vão para o ntfy**, mas o resto do plano ainda fala em Telegram | v2.61.1 | Trocar "Telegram" por "ntfy" nos textos (`data/coerencia.json` já tem a lista de termos velhos) | Claude | P2 |

### 4 · Desenvolvedor Back-end

| # | Problema | Evidência | Proposta | Quem | Prioridade |
|---|---|---|---|---|---|
| BE1 | **Código repetido em `tools/`** (aberto desde 25/11) | `def vault()` em 6 arquivos, 4 versões de `slug()`, `RAIZ = ...` em 54 arquivos, a lógica de `--check` em 18 geradores | `tools/comum.py` com `RAIZ`, `vault()`, `slug()` e `gravar_ou_conferir()`; trocar arquivo por arquivo, com os testes atuais como rede | Claude | P2 |
| BE2 | **`|| true` sem comentário** | 15 no `justfile`, em `scripts/` e em `os/` (eram 14). O `CLAUDE.md` proíbe | Comentar o motivo em cada um ou tirar; teste no `just check` que barra `|| true` sem comentário na mesma linha | Claude | P2 |
| BE3 | **Segurança implementada duas vezes** (login, CSRF, auditoria HMAC, allowlist, executor, cofre) | v2.86 e v2.87 portaram tudo para o NestJS; o Python continua ativo | Depende de PO1/AR1. Enquanto as duas existirem, todo achado de segurança vira dois PRs | Alan decide | P1 |

### 5 · Desenvolvedor Front-end

| # | Problema | Evidência | Proposta | Quem | Prioridade |
|---|---|---|---|---|---|
| FE1 | **Três versões da mesma tela**: protótipo (`docs/central/prototipo`, 282 KB de dados), Central v1 em Jinja2 (com o protótipo inteiro dentro, em `/prototipo/`) e a N5 em Next.js que vem aí | v2.75, v2.81, ADR 0030 | Se a migração seguir: a N5 nasce das telas da v1, e o protótipo vira só imagem de referência (sem `dados.js` gerado) | Alan decide | P2 |
| FE2 | **Playwright e2e no Chrome** existe para o protótipo, mas não está no CI | ADR 0028; `tools/central/e2e_prototipo.py` | Rodar no CI com o Chromium do runner, só nas telas da v1 de uso (UX1) | Claude | P2 |

### 6 · Administrador de Banco de Dados (DBA)

| # | Problema | Evidência | Proposta | Quem | Prioridade |
|---|---|---|---|---|---|
| DB1 | **Três lugares de dado da Central**: `nucleo.db` (Núcleo + `central_*`), Postgres `:5434` (Prisma) e os JSON de `data/` | ADR 0031, N9 = "nenhum `.db` em uso pela Central" | Enquanto houver dois bancos, o `just validar` precisa conferir que o backup de cada um restaura (o Postgres já tem `pg_dump`; falta o teste de restauração registrado) | Claude | P1 |
| DB2 | **Esquema do Núcleo em dois arquivos** (`esquema.sql` e `esquema-postgres.sql`) | Aberto desde 25/11 | Some com a N9; até lá, teste que compara as tabelas e colunas dos dois | Claude | P2 |

### 7 · QA / Testador

| # | Problema | Evidência | Proposta | Quem | Prioridade |
|---|---|---|---|---|---|
| QA1 | **Fora do CI, os testes do NestJS que precisam do banco são pulados com só um aviso** | Aqui: 26 passaram e 49 foram pulados | No PC, `just central-api testar` sem o Postgres deveria **falhar** quando a mudança mexe em `apps/central-api` (o CI já roda com o banco) | Claude | P2 |
| QA2 | **Scripts shell sem teste de comportamento** | Os bugs reais de 25/11 estavam em `backup.sh` e no `just` 1.21 | `bats` com `--simular` para `backup.sh`, `ligar-tudo.sh` e `resumo-manha.sh` | Claude | P2 |
| QA3 | **O `httpx` dos testes da Central fica fora do `requirements.txt`** | O CI instala o `httpx` à parte; sem ele, `test_web` e `test_cofre` nem carregam e o `just check` quebra numa máquina nova | Um `tools/central/requirements-dev.txt` com o `httpx`, usado pelo CI, pelo bootstrap e pelo `just check` | Claude | P2 |

### 8 · DevOps / SRE

| # | Problema | Evidência | Proposta | Quem | Prioridade |
|---|---|---|---|---|---|
| OPS1 | **Backup só no SSD do notebook** | `RESTIC_REPOSITORY` em `C:\Users\alanmateus\backup-restic`; `just backup-externo` existe (v2.58), **o HD não foi conectado** | Conectar o HD, pôr `RESTIC_REPOSITORY_EXTERNO` no `backup.env` e rodar `just backup-externo` + `--restaurar` | **Alan** | **P0** |
| OPS2 | **Serviços configurados mas não usados** | 22 serviços no perfil trabalho (v2.56.1), 39 imagens nos compose; o primeiro acesso de n8n, Grafana, Uptime Kuma, Akaunting, BookStack, Firefly, Actual, Forgejo e GlitchTip ainda está pendente | Ligar só o que você usou na última semana; o resto fica parado por padrão (o `data/ferramentas.json` já tem `decisao` e `rever_em`) | Alan decide, Claude ajusta | P2 |
| OPS3 | **Imagens Docker sem versão fixa** | Resolvido: 0 imagens em `:latest` (eram 12 em 25/11) | — | — | Feito |

### 9 · Especialista em Segurança (inclui LGPD)

| # | Problema | Evidência | Proposta | Quem | Prioridade |
|---|---|---|---|---|---|
| SEG1 | **Chave privada do age sem cópia de recuperação** | A chave já existe e está no snapshot do restic (v2.60), mas o passo `age-recuperacao` (papel ou 2º YubiKey) segue pendente. Se o SSD morrer junto com o backup, que também está nele (OPS1), a chave se perde | Imprimir a chave e guardar no papel (ou num 2º YubiKey) | **Alan** | **P0** |
| SEG2 | **Dois cofres `.kdbx` e nenhum escolhido** | v2.60 e v2.62: "escolher o cofre .kdbx (há 2)" | Escolher um, abrir os dois, copiar o que falta no escolhido e mover o outro para `~/arquivo` (sem apagar) | **Alan** | **P0** |
| SEG3 | **Login só com senha numa tela que aprova merge e lê o cofre**, acessível pelo celular (Tailscale) | P0-4 da avaliação de 30/11, esperando decisão | TOTP (código de 6 dígitos) na Central antes de qualquer acesso fora de casa | Alan decide, Claude faz | P1 |
| SEG4 | Vault privado | Resolvido: o GitHub mostrava o `Portfolio-AMS-Obsidian-Vault` como privado em 25/11, como manda o `repos.json` | Conferir de vez em quando com `just repos-visibilidade` | — | Feito |

### 10 · Redator Técnico

| # | Problema | Evidência | Proposta | Quem | Prioridade |
|---|---|---|---|---|---|
| RT1 | **Cinco resumos do mesmo plano** (aberto desde 25/11) | `CONTINUAR.md`, `docs/akita/contexto-setup.md`, `docs/implantacao/CONTEXTO-OUTRA-CONTA.md`, `docs/central/README.md`, `docs/empresa-solo.md`, além do `CLAUDE.md` com o plano em vigor | O `CLAUDE.md` já é carregado sozinho em toda conversa: ele vira a fonte do plano em vigor. `CONTINUAR.md` passa a ser gerado pelo `contexto.py`; `CONTEXTO-OUTRA-CONTA` e `empresa-solo` ganham o selo "histórico" | Claude | P2 |
| RT2 | **ESTADO.md repete o CHANGELOG** | 139 linhas (eram 83 em 25/11), quase todas "v2.xx: ..." | ESTADO guarda só decisão e pendência dos últimos 14 dias; o resto já está no CHANGELOG | Claude | P2 |
| RT3 | **Quatro avaliações em `docs/avaliacao/`** com listas que se sobrepõem | 25/11 (completa, lacunas, retroativa) e 30/11 | Esta página passa a ser a lista única do que fazer; as outras ficam como histórico (selo no topo de cada uma) | Claude | P2 |

---

## 4. Ordem sugerida

1. **Hoje, só você (P0, cerca de 1 hora):** OPS1 (HD externo), SEG1 (chave do age no papel), SEG2 (escolher o cofre). Depois rode `just validar`.
2. **`just faxina`** e me mande o resumo. É a parte do pedido que só fecha com o seu computador.
3. **Decisão PO1 / AR1:** parar a migração e usar a v1, ou seguir a migração apagando a v1 por fase. Todas as outras linhas P1 dependem dela.
4. **PRs pequenos do Claude, um por vez:** BE1 (`tools/comum.py`), RT1 + RT3 (selos de histórico), BE2 (`|| true`), QA3 (`httpx` dos testes), UX2 (Telegram → ntfy).

## 5. O que estava faltando (sugestões, com o motivo)

| Sugestão | Por quê |
|---|---|
| **Uma regra para trocar de stack** (AR2) | Em 5 dias a Central passou por 4 ADRs. Sem um motivo medido, cada troca refaz o que já funcionava e adia o uso |
| **Critério de aceite por uso, não por paridade** (PO2) | O protótipo cresce mais rápido do que a Central consegue acompanhar; a paridade nunca termina |
| **`just faxina` toda vez que algo for clonado ou baixado em massa** | Duplicação de repositório já causou arquivos soltos e confusão de "qual cópia é a certa" |
| **Teste de restauração dos dois bancos no `just validar`** (DB1) | Backup que não foi restaurado não conta, e agora são dois bancos |
| **Os 5 papéis extras do `CLAUDE.md`** (Plataforma, Release, LLMOps, FinOps, Growth) continuam valendo | Eles cobrem o que os 10 não cobrem: refazer a máquina do zero, versão e tag, custo de IA, custo real e a ligação de cada tarefa com renda. O de Growth é o único que pergunta "isto gera renda?", e é por ele que o PO3 aparece |
