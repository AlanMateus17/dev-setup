-- Perfis e conforto de cada pessoa (ADR 0031, fase N5): Boas-vindas, Modo simples, Texto maior e Alto contraste.
-- CreateTable
CREATE TABLE "central_conforto" (
    "usuario_id" INTEGER NOT NULL,
    "perfis" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "modo_simples" BOOLEAN NOT NULL DEFAULT true,
    "texto_maior" BOOLEAN NOT NULL DEFAULT false,
    "alto_contraste" BOOLEAN NOT NULL DEFAULT false,
    "boas_vindas" TIMESTAMP(0),
    "atualizado" TIMESTAMP(0) NOT NULL,

    CONSTRAINT "central_conforto_pkey" PRIMARY KEY ("usuario_id")
);

-- AddForeignKey
ALTER TABLE "central_conforto" ADD CONSTRAINT "central_conforto_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "central_usuarios"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- Só os 4 perfis da ADR 0031 entram.
ALTER TABLE "central_conforto" ADD CONSTRAINT "central_conforto_perfis_check" CHECK ("perfis" <@ ARRAY['estudar','ensinar','negocio','vida']::TEXT[]);
