"""Cofre na Central (ADR 0025): ver e copiar segredos do cofre KeePassXC que já existe, sem guardar nada.

- As senhas continuam só no arquivo .kdbx; a Central fala com ele pelo keepassxc-cli, com a senha mestra pela entrada padrão.
- Desbloqueio por sessão de login e com prazo (5 a 60 min). A senha mestra fica só na memória do processo e some ao
  trancar, ao sair, ao vencer o prazo ou ao reiniciar a Central.
- Cinco senhas mestras erradas trancam o cofre por 15 minutos.
- Só entradas que existem no cofre podem ser lidas (nada vindo do formulário vira argumento livre).
"""
from __future__ import annotations

import hashlib
import hmac
import subprocess
import sys
import threading
import time
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(RAIZ / "tools" / "senhas"))
import senhas  # noqa: E402  (caminho_cofre, jeito seguro de chamar o keepassxc-cli)

kp = senhas.kp
MINUTOS_PERMITIDOS = (5, 15, 30, 60)
FALHAS_MAX = 5
BLOQUEIO_S = 15 * 60
LISTA_VALIDA_S = 120


def _chave(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


class Cofre:
    def __init__(self, caminho: str | None = None, cli: str | None = None, run=subprocess.run, relogio=time.monotonic):
        self._caminho = caminho
        self._cli = cli
        self._run = run
        self._agora = relogio
        self._trava = threading.Lock()
        self._abertos: dict[str, dict] = {}  # hash do cookie de sessão -> {mestre, expira, lista, lista_em}
        self._falhas = 0
        self._bloqueado_ate = 0.0

    # ---------------------------------------------------------------- onde está
    def caminho(self) -> str:
        return self._caminho or senhas.caminho_cofre()

    def cli(self) -> str | None:
        return self._cli or kp.achar_cli()

    def indisponivel(self) -> str | None:
        """Motivo para não usar o cofre, ou None se dá para usar."""
        if not self.cli():
            return "keepassxc-cli não encontrado. No Ubuntu: sudo apt install keepassxc"
        if not Path(self.caminho()).exists():
            return f"Cofre não encontrado em {self.caminho()}. Defina COFRE=caminho do .kdbx no serviço da Central."
        return None

    # ---------------------------------------------------------------- chamada ao keepassxc-cli
    def _cmd(self, args: list[str], mestre: str):
        return kp._cli(self.cli(), args, f"{mestre}\n", self._run, utf8=True)

    def _ls(self, mestre: str) -> list[str] | None:
        r = self._cmd(["ls", "-q", "-R", "-f", self.caminho()], mestre)
        if r.returncode != 0:
            return None
        return sorted(ln.strip() for ln in r.stdout.splitlines()
                      if ln.strip() and not ln.strip().endswith("/") and "[empty]" not in ln)

    # ---------------------------------------------------------------- bloqueio por erro
    def bloqueado_por(self) -> int:
        return max(0, int(self._bloqueado_ate - self._agora()))

    def _falhou(self) -> None:
        self._falhas += 1
        if self._falhas >= FALHAS_MAX:
            self._bloqueado_ate = self._agora() + BLOQUEIO_S
            self._falhas = 0

    def confirmar(self, token: str, mestre: str) -> bool:
        """Pelo celular, cada senha pede a senha mestra de novo: compara com a do desbloqueio, sem abrir o cofre."""
        x = self._sessao(token)
        if not x or self.bloqueado_por():
            return False
        ok = hmac.compare_digest(mestre.encode(), x["mestre"].encode())
        with self._trava:
            if ok:
                self._falhas = 0
            else:
                self._falhou()
                if self._bloqueado_ate > self._agora():  # 5 erros: tranca todas as sessões
                    self._abertos.clear()
        return ok

    # ---------------------------------------------------------------- abrir e trancar
    def abrir(self, token: str, mestre: str, minutos: int) -> None:
        if minutos not in MINUTOS_PERMITIDOS:
            raise ValueError("prazo inválido")
        if self.bloqueado_por():
            raise ValueError(f"muitas tentativas erradas; tente de novo em {self.bloqueado_por() // 60 + 1} min")
        lista = self._ls(mestre) if mestre else None
        with self._trava:
            if lista is None:
                self._falhou()
                raise ValueError("senha mestra errada (ou o cofre está aberto em outro programa)")
            self._falhas = 0
            self._abertos[_chave(token)] = {"mestre": mestre, "expira": self._agora() + minutos * 60,
                                            "lista": lista, "lista_em": self._agora()}

    def trancar(self, token: str) -> None:
        with self._trava:
            self._abertos.pop(_chave(token), None)

    def _sessao(self, token: str) -> dict | None:
        with self._trava:
            x = self._abertos.get(_chave(token or ""))
            if x and x["expira"] <= self._agora():
                self._abertos.pop(_chave(token), None)
                return None
            return x

    def aberto(self, token: str) -> bool:
        return self._sessao(token) is not None

    def minutos_restantes(self, token: str) -> int:
        x = self._sessao(token)
        return 0 if not x else max(1, int((x["expira"] - self._agora()) // 60) + 1)

    # ---------------------------------------------------------------- leitura
    def _exigir(self, token: str) -> dict:
        x = self._sessao(token)
        if not x:
            raise PermissionError("O cofre está trancado. Desbloqueie de novo.")
        return x

    def entradas(self, token: str, busca: str = "") -> list[str]:
        x = self._exigir(token)
        if self._agora() - x["lista_em"] > LISTA_VALIDA_S:
            nova = self._ls(x["mestre"])
            if nova is not None:
                x["lista"], x["lista_em"] = nova, self._agora()
        b = senhas.sem_acento(busca.strip())
        return [n for n in x["lista"] if not b or b in senhas.sem_acento(n)]

    def _validar(self, token: str, nome: str) -> dict:
        x = self._exigir(token)
        if nome not in x["lista"] or nome.startswith("-"):  # nome que começa com "-" viraria opção do keepassxc-cli
            raise KeyError("essa entrada não existe no cofre")
        return x

    def detalhe(self, token: str, nome: str) -> dict:
        x = self._validar(token, nome)
        uu = self._cmd(["show", "-q", "-a", "UserName", "-a", "URL", self.caminho(), nome], x["mestre"]).stdout.splitlines()
        notas = self._cmd(["show", "-q", "-a", "Notes", self.caminho(), nome], x["mestre"]).stdout.rstrip("\n")
        totp = self._cmd(["show", "-q", "--totp", self.caminho(), nome], x["mestre"])
        return {"nome": nome, "usuario": uu[0] if uu else "", "url": uu[1] if len(uu) > 1 else "",
                "tem_notas": bool(notas.strip()), "tem_totp": totp.returncode == 0 and totp.stdout.strip().isdigit()}

    def segredo(self, token: str, nome: str, campo: str) -> str:
        """campo: 'senha' (Password), 'totp' (código de 6 dígitos da hora) ou 'notas' (onde ficam códigos de recuperação)."""
        x = self._validar(token, nome)
        if campo == "senha":
            args = ["show", "-q", "-s", "-a", "Password", self.caminho(), nome]
        elif campo == "notas":
            args = ["show", "-q", "-a", "Notes", self.caminho(), nome]
        elif campo == "totp":
            args = ["show", "-q", "--totp", self.caminho(), nome]
        else:
            raise KeyError("campo inválido")
        r = self._cmd(args, x["mestre"])
        if r.returncode != 0:
            raise KeyError("não consegui ler essa entrada")
        return r.stdout.rstrip("\n")

    # ---------------------------------------------------------------- o que guardar (inventário do setup, sem senha)
    def o_que_guardar(self, token: str) -> list[dict]:
        """Os itens de docs/senhas.md (contas, segredos dos serviços, chaves, anotações), com onde estão no cofre.
        Com o cofre trancado, 'no_cofre' fica None (não dá para saber)."""
        itens = senhas.inventario()
        x = self._sessao(token)
        for i in itens:
            i["no_cofre"] = senhas.no_cofre(i, x["lista"]) if x else None
        return itens

