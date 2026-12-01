# 0030 · A Central na stack definitiva: Next.js + TypeScript na tela, FastAPI no motor, PostgreSQL no Docker

- **Status:** aceita ao juntar o PR (pedido do Alan em 01/12/2026: "migração de 100% do sistema para 100% da minha stack"). **Atualizada pela [0031](0031-central-para-qualquer-pessoa.md):** o motor passa a NestJS e as fases N2–N8 desta ADR são substituídas pelas N2–N9 da 0031.
- **Data:** 2026-12-01
- **Atualiza:** [0023 (arquitetura da Central)](0023-arquitetura-da-central.md) e [0027 (casca em Jinja2)](0027-central-sem-notebook-casca-e-materiais.md), nas partes de tela e banco. A [0017](0017-nucleo-ts-python-dotnet-reserva.md) continua valendo e é o motivo desta.

## Contexto

A [ADR 0017](0017-nucleo-ts-python-dotnet-reserva.md) fixou a stack em **TypeScript + Python + SQL**. O plano do eixo (`docs/plano-eixo.md`, fase 1)
detalha o que se estuda primeiro: TypeScript, SQL e PostgreSQL, Next.js, Zod, Prisma e Vitest.

O que está no repositório, medido em 01/12/2026:

| Parte | Hoje | Na stack? |
|---|---|---|
| Ferramentas de `tools/` (professor, núcleo, fontes, radar...) | Python | Sim, Python é o motor de dados e IA da 0017 |
| Motor da Central (login, CSRF, allowlist, executor, cofre, auditoria assinada) | FastAPI (Python) | Sim |
| Telas da Central (56 telas e abas, `just paridade` = 0) | Jinja2 + `amtech.css` + JS puro | **Não** |
| Banco da Central e do Núcleo | SQLite (`nucleo.db`) | **Não** |

O `docs/central/README.md` justificava a Central fora do Next.js ("ferramenta interna, reaproveita os scripts Python"). O Alan decidiu o contrário:
a Central passa a ser escrita na stack que ele estuda e vende. Isso também a deixa pronta para virar produto, com o `organizacao_id` que já existe.

## Decisão

Decidido pelo Alan em 01/12/2026, com as duas opções recomendadas:

1. **Tela: Next.js (App Router) + TypeScript + Tailwind + Zod**, testada com **Vitest** e com Playwright de ponta a ponta. Fica em `apps/central-web/`.
   - **Visual:** o Tailwind lê as cores de `data/tokens-marca.json`. O tema é gerado, nunca escrito à mão, e continua sem cor fora dos tokens.
   - **Paridade:** o `just paridade` passa a comparar o protótipo com a Central nova. Uma tela só sai do Jinja2 quando a dela dá 0.
2. **Motor: o FastAPI continua**, agora como **API JSON** (`/api/...`).
   - **O que fica em Python:** login, sessão, CSRF, papéis, allowlist, executor, cofre KeePassXC e auditoria HMAC. É código já testado, e a parte de segurança não é reescrita.
   - **O que o Next.js faz:** fala com o FastAPI só pelo servidor (Server Components e Route Handlers). O navegador nunca recebe segredo.
3. **Banco: PostgreSQL 17 num container Docker**, só em `127.0.0.1`, com limite de memória, volume nomeado e `pg_dump` diário entrando no restic.
   - **Prisma** é o dono do esquema e das migrações numeradas. O FastAPI lê e grava pelo `psycopg`, com SQL, nas tabelas que o Prisma cria.
   - É Postgres puro e compatível com o Supabase. Mover para o Supabase depois (para o celular sem o notebook ligado) é outra ADR, com decisão de segurança escrita, porque os dados sairiam do notebook.
4. **Onde roda:** o Postgres no Docker. O FastAPI e o Next.js rodam no Ubuntu do notebook, como serviços do `just ligar`. O executor precisa rodar `just`, `keepassxc-cli` e `docker` da máquina, o que um container não faz sem abrir brechas. O acesso continua só por `127.0.0.1` e Tailscale.
5. **Segurança que não pode piorar:**
   - CSP sem script inline: o Next.js usa nonce por requisição, gerado no middleware.
   - Cookie de sessão HttpOnly e SameSite=Strict.
   - CSRF em toda ação.
   - Os mesmos testes de allowlist, cofre e auditoria.
   - O laboratório de JS continua num Web Worker com CSP própria.

## Fases (um PR e uma versão por fase; merge do Alan)

| Fase | O que entrega | Pronto quando |
|---|---|---|
| **N0** | Esta ADR e o plano | PR juntado |
| **N1** | Postgres no Docker (compose, `just ligar`, backup) e esquema Prisma das tabelas `central_*` | `just validar` mostra o Postgres; migração e restauração testadas |
| **N2** | FastAPI lendo e gravando no Postgres; `nucleo.db` só para o Núcleo | `test_web` e `test_allowlist` verdes contra o Postgres |
| **N3** | API JSON (`/api/sessao`, `/api/inicio`, `/api/decidir`, `/api/rodar`...) ao lado do HTML atual | Testes da API; o HTML atual continua funcionando |
| **N4** | `apps/central-web`: casca, login, Início, gaveta, paleta e foco em Next.js + Tailwind | Paridade 0 nessas telas no Next.js; Vitest e Playwright verdes; CSP com nonce |
| **N5** | Estudar (abas, trilha, assunto, laboratório) | Paridade 0 |
| **N6** | Delegar, Criar, Negócios e Sistemas | Paridade 0 |
| **N7** | Setup e páginas transversais; o Next.js assume a porta 8700, o Jinja2 sai | `just paridade` = 0 na Central inteira, servida pelo Next.js |
| **N8** | O Núcleo (`dominio`, `eventos`, lembretes) migra do SQLite para o Postgres, com as ferramentas de `tools/` que o usam | Testes do Núcleo verdes; nenhum arquivo `.db` em uso pela Central |

## Consequências

- **Tempo:** a migração vem antes da M1 na ordem do plano. A M1 e o garimpo esperam a N7.
- **Mais um runtime, mais um container:** Node no Ubuntu (via mise, já no setup) e o container do Postgres. O DevOps confere memória, porta e backup no `just validar`.
- **Estudo e produto andam juntos:** cada PR da migração vira material do eixo de estudo (Next.js, Prisma, Zod, Vitest) e base do AM Gestão.
- **Até a N7, duas telas convivem:** o Jinja2 continua sendo a Central de uso, e o Next.js cresce ao lado (porta 8710 durante a migração). Nada some antes de ter substituto com paridade 0.
