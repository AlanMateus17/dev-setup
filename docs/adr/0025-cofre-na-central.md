# 0025 · Cofre na Central: ver e copiar do KeePassXC, sem guardar nada

- **Status:** aceita (28/11/2026, versão 2.62.0)
- **Data:** 2026-11-28
- **Rever em:** 2027-01-20, junto com as ADRs 0022 e 0023

## Contexto

O Alan quer usar todos os segredos (senhas, tokens, códigos 2FA, chaves) pela Central, no notebook e no celular, sem abrir o
KeePassXC à mão. As senhas devem continuar no cofre `.kdbx` que ele já tem. A regra do setup era "segredos só no KeePassXC" e a
Central "não lê nem mostra senhas". Um servidor de senhas novo (Vaultwarden) foi considerado e descartado por ele: seria um segundo
cofre.

## Decisões

1. **O cofre continua sendo o arquivo do KeePassXC.** A Central não grava segredo em banco, arquivo, log ou HTML. Ela chama o
   `keepassxc-cli` com a senha mestra pela entrada padrão, como o `tools/senhas/senhas.py` já fazia.
2. **Desbloqueio por sessão de login e com prazo** (5, 15, 30 ou 60 min). A senha mestra fica só na memória do processo e some ao
   trancar, ao sair, ao vencer o prazo ou ao reiniciar a Central. Outra sessão (outro aparelho) não herda o desbloqueio.
3. **A senha só sai do servidor quando você clica** em Copiar ou Mostrar (`POST /cofre/revelar`, com CSRF e `no-store`). A página da
   entrada traz usuário e site; a senha e as notas (onde ficam os códigos de recuperação) só vêm no clique. Mostrar dura 20 s; a área de transferência é limpa em 30 s quando a aba está
   em foco.
4. **Pelo celular (Tailscale), cada senha pede a senha mestra de novo.** Quem pegar o celular com a Central logada não leva nada.
5. **Só o papel `dono`.** Cinco senhas mestras erradas trancam o cofre por 15 min e fecham todas as sessões abertas.
6. **Só entradas que existem no cofre** podem ser lidas; o nome vindo do formulário nunca vira argumento livre do `keepassxc-cli`.
7. **Toda abertura e toda leitura vão para a auditoria** (qual entrada, qual campo, notebook ou celular), sem o valor.

## Consequências

- A frase "a Central não lê nem mostra senhas" sai da Ajuda; entra "não guarda senhas".
- No navegador, quem preenche login continua sendo a extensão KeePassXC-Browser; no celular, o KeePassDX/KeePassium. A tela Cofre é
  para o resto: tokens, códigos de recuperação, PIN, senha de app sem preenchimento.
- Criar e editar entradas pela Central fica para depois (hoje: só ler). Rever quando houver uso real.

## Alternativas descartadas

- **Vaultwarden (servidor compatível com Bitwarden):** segundo cofre para manter e migrar; o Alan preferiu o `.kdbx` que já tem.
- **Guardar a senha mestra no chaveiro do kernel (keyctl)** como o `just cofre-abrir`: abriria o cofre para qualquer processo do
  usuário; na Central o desbloqueio fica preso à sessão de login.
- **Mostrar a senha direto na página:** ficaria no histórico, no cache e na tela; por isso ela só vem no clique.
