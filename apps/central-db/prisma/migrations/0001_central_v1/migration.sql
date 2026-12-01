-- Central v1 no PostgreSQL (ADR 0030, fase N1): as 5 migrações SQLite de tools/central/banco.py num esquema só.
-- Escrita no formato que o Prisma gera; o CI confere com `prisma migrate diff` que o schema.prisma e esta migração batem.
-- O que o Prisma não descreve fica no fim: as regras CHECK e os dados iniciais (papéis e a organização).

-- CreateTable
CREATE TABLE "central_organizacoes" (
    "id" SERIAL NOT NULL,
    "nome" TEXT NOT NULL,
    "criada" TIMESTAMP(0) NOT NULL,

    CONSTRAINT "central_organizacoes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "central_papeis" (
    "id" TEXT NOT NULL,
    "nivel_max" TEXT NOT NULL,
    "pode_aprovar" BOOLEAN NOT NULL DEFAULT false,
    "descricao" TEXT NOT NULL DEFAULT '',

    CONSTRAINT "central_papeis_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "central_usuarios" (
    "id" SERIAL NOT NULL,
    "organizacao_id" INTEGER NOT NULL,
    "nome" TEXT NOT NULL,
    "senha_hash" TEXT NOT NULL,
    "papel" TEXT NOT NULL,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "criado" TIMESTAMP(0) NOT NULL,
    "falhas" INTEGER NOT NULL DEFAULT 0,
    "bloqueado_ate" TIMESTAMP(0),

    CONSTRAINT "central_usuarios_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "central_sessoes" (
    "token_hash" TEXT NOT NULL,
    "usuario_id" INTEGER NOT NULL,
    "organizacao_id" INTEGER NOT NULL,
    "csrf" TEXT NOT NULL,
    "criada" TIMESTAMP(0) NOT NULL,
    "ultimo_uso" TIMESTAMP(0) NOT NULL,
    "ip" TEXT NOT NULL DEFAULT '',

    CONSTRAINT "central_sessoes_pkey" PRIMARY KEY ("token_hash")
);

-- CreateTable
CREATE TABLE "central_execucoes" (
    "id" TEXT NOT NULL,
    "organizacao_id" INTEGER NOT NULL,
    "usuario_id" INTEGER,
    "receita" TEXT NOT NULL,
    "args" JSONB NOT NULL,
    "nivel" TEXT NOT NULL,
    "origem" TEXT NOT NULL,
    "inicio" TIMESTAMP(0) NOT NULL,
    "fim" TIMESTAMP(0),
    "codigo" INTEGER,
    "saida" TEXT NOT NULL DEFAULT '',

    CONSTRAINT "central_execucoes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "central_aprovacoes" (
    "id" TEXT NOT NULL,
    "organizacao_id" INTEGER NOT NULL,
    "receita" TEXT NOT NULL,
    "args" JSONB NOT NULL,
    "pedido_por" INTEGER,
    "origem" TEXT NOT NULL,
    "criado" TIMESTAMP(0) NOT NULL,
    "expira" TIMESTAMP(0) NOT NULL,
    "estado" TEXT NOT NULL DEFAULT 'pendente',
    "decidido_por" INTEGER,
    "decidido_em" TIMESTAMP(0),
    "execucao_id" TEXT,
    "pedido" JSONB NOT NULL DEFAULT '{}',

    CONSTRAINT "central_aprovacoes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "central_auditoria" (
    "id" SERIAL NOT NULL,
    "quando" TEXT NOT NULL,
    "organizacao_id" INTEGER,
    "usuario_id" INTEGER,
    "origem" TEXT NOT NULL,
    "acao" TEXT NOT NULL,
    "alvo" TEXT NOT NULL DEFAULT '',
    "nivel" TEXT NOT NULL DEFAULT '',
    "resultado" TEXT NOT NULL DEFAULT '',
    "hash_anterior" TEXT NOT NULL,
    "hash" TEXT NOT NULL,
    "assinatura" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "central_auditoria_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "central_prompts" (
    "id" TEXT NOT NULL,
    "organizacao_id" INTEGER NOT NULL,
    "usuario_id" INTEGER,
    "texto" TEXT NOT NULL,
    "origem" TEXT NOT NULL,
    "plano" JSONB NOT NULL,
    "tokens" INTEGER NOT NULL DEFAULT 0,
    "criado" TIMESTAMP(0) NOT NULL,
    "executado" TIMESTAMP(0),
    "execucoes" JSONB NOT NULL DEFAULT '[]',

    CONSTRAINT "central_prompts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "central_config" (
    "chave" TEXT NOT NULL,
    "valor" TEXT NOT NULL,

    CONSTRAINT "central_config_pkey" PRIMARY KEY ("chave")
);

-- CreateTable
CREATE TABLE "central_preferencias" (
    "usuario_id" INTEGER NOT NULL,
    "aparelho" TEXT NOT NULL,
    "menu_fixo" BOOLEAN NOT NULL DEFAULT true,
    "atualizado" TIMESTAMP(0) NOT NULL,

    CONSTRAINT "central_preferencias_pkey" PRIMARY KEY ("usuario_id","aparelho")
);

-- CreateIndex
CREATE UNIQUE INDEX "central_organizacoes_nome_key" ON "central_organizacoes"("nome");

-- CreateIndex
CREATE UNIQUE INDEX "central_usuarios_organizacao_id_nome_key" ON "central_usuarios"("organizacao_id", "nome");

-- CreateIndex
CREATE INDEX "central_prompts_origem" ON "central_prompts"("organizacao_id", "origem", "criado");

-- AddForeignKey
ALTER TABLE "central_usuarios" ADD CONSTRAINT "central_usuarios_organizacao_id_fkey" FOREIGN KEY ("organizacao_id") REFERENCES "central_organizacoes"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "central_usuarios" ADD CONSTRAINT "central_usuarios_papel_fkey" FOREIGN KEY ("papel") REFERENCES "central_papeis"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "central_sessoes" ADD CONSTRAINT "central_sessoes_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "central_usuarios"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "central_preferencias" ADD CONSTRAINT "central_preferencias_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "central_usuarios"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- Regras CHECK (as mesmas do SQLite; o Prisma não as descreve, mas também não as apaga)
ALTER TABLE "central_papeis" ADD CONSTRAINT "central_papeis_nivel_max_check" CHECK ("nivel_max" IN ('automatico', 'avisa', 'pede-ok'));
ALTER TABLE "central_aprovacoes" ADD CONSTRAINT "central_aprovacoes_estado_check" CHECK ("estado" IN ('pendente', 'aprovada', 'recusada', 'expirada'));

-- Dados iniciais (os mesmos da migração 1 do SQLite)
INSERT INTO "central_papeis" ("id", "nivel_max", "pode_aprovar", "descricao") VALUES
    ('dono', 'pede-ok', true, 'Tudo o que a allowlist permite, e aprova'),
    ('leitor', 'automatico', false, 'Só o que roda direto; não aprova'),
    ('bot', 'pede-ok', false, 'O bot do Telegram: pede, nunca aprova sozinho');
INSERT INTO "central_organizacoes" ("nome", "criada") VALUES ('Grupo AMtech', LOCALTIMESTAMP(0));
