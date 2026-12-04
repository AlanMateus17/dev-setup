# 0031 · A Central para qualquer pessoa: perfis, modo simples e o técnico só em Avançado

- **Status:** aceita ao juntar o PR (visual aprovado pelo Alan em 01/12/2026)
- **Data:** 2026-12-01
- **Atualiza:** [0030 (Central na stack Next.js + FastAPI + PostgreSQL)](0030-central-na-stack-next-fastapi-postgres.md): motor passa a NestJS e as fases N2–N8 são substituídas pelas desta ADR; [0028 (marca AMTECH)](0028-marca-amtech-e-mapa-de-requisitos-da-central.md) continua valendo.
- **Referência visual:** canvas "Minha AMtech — novo visual para todos" (https://claude.ai/artifact/5WUbhoKw3Kj7YWUsrk5EEf): Início no computador, Boas-vindas e Início no celular.
- **Desenho em vigor (desde 04/12/2026):** o canvas de 01/12 não abre mais. Vale o canvas "Minha AMtech — tela Ajustes (N5)" (https://claude.ai/artifact/VDaymN9S2RNAGHMUgq5vrq), aprovado pelo Alan em 04/12: Ajustes no computador e no celular, Boas-vindas no celular e Início no computador e no celular. É a base da paridade da N5.

## Contexto

A Central chegou a `just paridade` = 0 com 56 telas, mas foi desenhada para uma pessoa só (o Alan) e mostra a máquina por dentro:
comandos `just`, caminhos como `data/central.json`, termos como "gatilhos", "tokens" e `nucleo.db`. O Alan avaliou que ela "parece um terminal"
e decidiu que o sistema deve servir **a qualquer pessoa**, e não só a ele. O `organizacao_id` e os papéis (dono, leitor, bot) já existem
desde a N1, então a base de dados já comporta várias pessoas.

## Decisão

1. **Perfis escolhidos nas boas-vindas:** Estudar, Ensinar, Cuidar de um negócio e Organizar a vida (um ou mais). A tela inicial mostra só as áreas
   dos perfis escolhidos; dá para mudar em Ajustes.
2. **Conforto por usuário:** Modo simples (ligado por padrão), Texto maior e Alto contraste, gravados por usuário, e não por aparelho.
   O Alto contraste usa tokens próprios em `data/tokens-marca.json`, conferidos pelo teste de contraste.
3. **Linguagem do dia a dia na tela:** nenhuma tela comum mostra comando, nome de arquivo, caminho, sigla técnica ou contagem de tokens.
   As áreas se chamam Início, Aprender, Meu negócio, Assistente, Meus arquivos e Ajustes. Uma ação principal por cartão; alvos de toque ≥ 44 px.
4. **O técnico vai para Ajustes › Avançado:** Comandos, Setup, Auditoria, allowlist, saída ao vivo e as sugestões de "virar regra" ficam lá,
   visíveis só para o papel **dono**. Nada é apagado; só sai da frente.
5. **Caixa de pedido no topo do Início:** "O que você quer fazer hoje?" em linguagem natural (e voz no celular), com sugestões prontas.
   O motor por trás é o mesmo (regra fixa → motor → IA local), e toda ação continua pedindo o ok da pessoa em "Precisa da sua resposta".

6. **100% da stack do mapa-de-estudo** (pedido do Alan em 01/12/2026). A 0030 deixou o motor em FastAPI, mas o mapa põe como núcleo
   (★) da etapa 3–4: React e Next.js + Tailwind (3.7, 3.8), APIs REST com Zod e OpenAPI (4.7), **NestJS** (4.8), Prisma e migrations (4.9),
   autenticação, RBAC e Row-Level Security (4.10), OWASP (4.11), Vitest e testes de integração (2.4, 4.12) e PostgreSQL (4.3).
   FastAPI é o assunto 7.9, fora do núcleo. Por isso:
   - **Tela:** Next.js (App Router) + TypeScript + Tailwind, como na 0030.
   - **Motor (API):** **NestJS + TypeScript**, no lugar do FastAPI. Contratos com Zod e OpenAPI gerado.
   - **Banco:** PostgreSQL 17 (já no ar desde a N1) com **Prisma como único acesso** (sem SQL solto no Python).
   - **Python fica onde o mapa põe Python:** scripts de `tools/` (dados, IA, finanças, Professor). O NestJS chama esses scripts só pela
     allowlist, como o executor faz hoje.
   - **Segurança sem regressão:** antes de apagar qualquer rota do FastAPI, os testes de login, CSRF, papéis, allowlist, cofre e auditoria HMAC
     são reescritos como testes de integração do NestJS (Vitest + Supertest) e precisam passar contra o mesmo Postgres. O FastAPI só sai
     quando todos estiverem verdes.

7. **De onde vem o desenho de cada tela, nesta ordem:**
   1. **Os desenhos do próprio Alan:** arquivos `*.canvas` do Obsidian no vault (`~/dev/notas`), `data/tokens-marca.json` e a logo (ADR 0028),
      o protótipo em `docs/central/prototipo/`, as funções listadas em `data/central-telas.json` e o canvas aprovado de 01/12.
      Onde dois divergirem, vale o mais recente aprovado pelo Alan.
   2. **Só onde não houver desenho dele:** referências atuais de mercado, escolhidas pelo que há de mais moderno e testado em produto para
      público geral (onboarding por perfil, caixa de pedido em linguagem natural e por voz, painel que mostra só o próximo passo, modo simples),
      registradas com fonte em `docs/central/referencias.md`. Copiar padrão de uso, nunca marca, logo ou tela de outra empresa.
   3. Toda tela nova é desenhada no canvas e aprovada pelo Alan **antes** do código da fase.
8. **Os 15 papéis do `CLAUDE.md` passam a valer para a stack nova**, à risca, em toda fase. O `CLAUDE.md` é atualizado no mesmo PR desta ADR, porque hoje
   ele descreve a stack antiga: Back-end (4) passa a "TypeScript/NestJS na API, Python só em `tools/`"; Front-end (5) passa a "Next.js + Tailwind,
   funciona em 390 px, WCAG 2.2 AA, Playwright", no lugar de "HTML, HTMX, sem build obrigatório"; DBA (6) passa a "PostgreSQL via Prisma";
   UX/UI (3) passa a "como **qualquer pessoa** usa", no lugar de "como o Alan usa". Todo PR traz o responsável e 2–3 revisores, como já manda o `CLAUDE.md`.

## Fases revistas (substituem N2–N8 da 0030; um PR e uma versão por fase; merge do Alan)

| Fase | O que entrega | Pronto quando |
|---|---|---|
| **N2** | `apps/central-api` em NestJS: módulo de saúde, Prisma ligado ao Postgres da N1, Zod e OpenAPI | `just check` roda Vitest; `/api/saude` responde |
| **N3** | Segurança em NestJS: login (hash igual ao atual), sessão em cookie HttpOnly + SameSite=Strict, CSRF, papéis (dono, leitor, bot) e auditoria HMAC | Testes portados do FastAPI verdes contra o Postgres |
| **N4** | Executor e allowlist (`data/central.json`) e cofre KeePassXC no NestJS | Mesmos testes de allowlist e cofre verdes |
| **N5** | `apps/central-web`: Boas-vindas, Início e Ajustes do canvas, com perfis e Modo simples, Texto maior, Alto contraste. Em 3 partes (04/12): 1) base, entrar, Boas-vindas, Início com "Precisa da sua resposta" e Ajustes com perfis e conforto; 2) Ajustes completo (aparência, silêncio, aparelhos, conta e pessoas); 3) cartões do Início com dado real | Paridade com o canvas; Playwright verde; CSP com nonce |
| **N6** | Aprender (desenho novo antes) | Paridade com o canvas |
| **N7** | Meu negócio, Assistente, Meus arquivos (desenho novo antes) | Paridade com o canvas |
| **N8** | Ajustes › Avançado (Comandos, Setup, Auditoria); Next.js + NestJS assumem a porta 8700; FastAPI e Jinja2 saem | Nada do Python servindo tela ou API; `just validar` verde |
| **N9** | Núcleo (`dominio`, `eventos`, lembretes) do SQLite para o Postgres, via Prisma | Nenhum `.db` em uso pela Central |

## Consequências

- **Critério de pronto da N4 à N7 muda:** em vez de "paridade 0 com o protótipo antigo", vale **paridade com o canvas aprovado**. O `just paridade`
  passa a comparar com a lista de elementos do canvas novo; o protótipo antigo fica como referência das funções, não do visual.
- **Telas novas a desenhar antes de cada fase:** Aprender (N5), Meu negócio e Assistente (N6), Meus arquivos, Ajustes e Avançado (N7).
- **Segurança não pode piorar:** sessão, CSRF, allowlist, cofre e auditoria HMAC mudam de linguagem, não de regra; o Avançado continua restrito ao papel dono.
- **Mais tempo de migração:** reescrever o motor custa mais que a 0030 previa. Em troca, cada fase estuda exatamente os assuntos ★ das etapas 3 e 4
  do mapa e já monta o esqueleto que o AM Gestão vai usar (o "ativo da etapa 4").
- **Produto:** abre caminho para o AM Gestão e o Instituto usarem a mesma casca, com perfis diferentes. Contas para outras pessoas (cadastro, convite,
  LGPD, termo de uso) são outra ADR, antes de qualquer pessoa de fora entrar.
