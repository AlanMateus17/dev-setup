#!/usr/bin/env python3
"""Faxina do computador: SOMENTE LEITURA. Acha lixo, duplicados e repetições e grava um relatório; não apaga nada.

Rode no Ubuntu do WSL (ele enxerga o Windows em /mnt/c):
    python3 tools/faxina/faxina.py                         # Windows (sua pasta de usuário) + Ubuntu (~), relatório em ~/dev/FAXINA.md
    python3 tools/faxina/faxina.py --pasta ~/dev --pasta /mnt/d   # só essas pastas
    python3 tools/faxina/faxina.py --minimo-mb 1           # duplicados a partir de 1 MB (padrão: 5 MB)

O que entra no relatório:
  1. arquivos duplicados (mesmo conteúdo, conferido por hash), com o espaço que a duplicação ocupa;
  2. o mesmo repositório Git clonado em mais de uma pasta (e quais têm mudança não salva);
  3. lixo regenerável: caches, node_modules, __pycache__, .venv, Temp, lixeira;
  4. instaladores e imagens de disco esquecidos (.exe, .msi, .iso, .zip) em Downloads e na Área de trabalho;
  5. os maiores arquivos e o disco virtual do WSL e do Docker.
Nada é lido por dentro além do necessário para o hash; nada vai para a internet nem para IA.
"""
from __future__ import annotations

import argparse
import configparser
import hashlib
import os
import subprocess
import sys
import time
from collections import defaultdict
from pathlib import Path

LIXO = {  # nome da pasta → o que é (tudo isso o próprio programa recria)
    "node_modules": "dependências do Node (npm install recria)",
    "__pycache__": "cache do Python",
    ".pytest_cache": "cache do pytest",
    ".mypy_cache": "cache do mypy",
    ".ruff_cache": "cache do ruff",
    ".venv": "ambiente virtual do Python (recria com uv/pip)",
    ".next": "build do Next.js",
    ".turbo": "cache do Turborepo",
    "dist": "build",
    ".cache": "cache de programas",
    "Temp": "arquivos temporários",
    "$Recycle.Bin": "lixeira",
}
SO_EM_PROJETO = {"dist"}  # "dist" só conta como lixo dentro de um projeto (ao lado de package.json ou pyproject.toml)
INSTALADORES = {".exe", ".msi", ".iso", ".img", ".zip", ".rar", ".7z", ".dmg", ".deb", ".appimage"}
PULAR = {  # nunca entra: sistema, programas instalados, pastas que o Windows protege e o interior dos repositórios
    "Windows", "Program Files", "Program Files (x86)", "ProgramData", "System Volume Information", "snap", ".git",
}


def pastas_padrao() -> list[Path]:
    """A pasta de usuário do Windows (via WSL) e a home do Ubuntu."""
    pastas = [Path.home()]
    try:
        u = subprocess.run(["cmd.exe", "/c", "echo %USERNAME%"], capture_output=True, text=True, timeout=10).stdout.strip()
    except (OSError, subprocess.SubprocessError):
        u = ""
    if u and Path(f"/mnt/c/Users/{u}").is_dir():
        pastas.insert(0, Path(f"/mnt/c/Users/{u}"))
    return pastas


def andar(raizes: list[Path]):
    """Percorre as pastas sem seguir links; devolve (pasta, subpastas, arquivos) e para em lixo e pastas do sistema."""
    vistas: set[tuple[int, int]] = set()
    for raiz in raizes:
        for atual, subs, arqs in os.walk(raiz, followlinks=False, onerror=lambda e: None):
            try:
                st = os.stat(atual)
            except OSError:
                subs[:] = []
                continue
            if (st.st_dev, st.st_ino) in vistas:  # a home do WSL pode aparecer duas vezes (symlink do vault etc.)
                subs[:] = []
                continue
            vistas.add((st.st_dev, st.st_ino))
            subs[:] = [s for s in subs if s not in PULAR and not s.startswith(".Trash")]
            yield Path(atual), subs, arqs


def tamanho_pasta(p: Path) -> int:
    total = 0
    for atual, _, arqs in os.walk(p, followlinks=False, onerror=lambda e: None):
        for a in arqs:
            try:
                total += os.lstat(os.path.join(atual, a)).st_size
            except OSError:
                pass
    return total


def _hash(p: Path, inteiro: bool) -> str | None:
    h = hashlib.blake2b(digest_size=20)
    try:
        with open(p, "rb") as f:
            if inteiro:
                for bloco in iter(lambda: f.read(1 << 20), b""):
                    h.update(bloco)
            else:
                h.update(f.read(64 * 1024))
    except OSError:
        return None
    return h.hexdigest()


def duplicados(arquivos: dict[int, list[Path]]) -> list[tuple[int, list[Path]]]:
    """Grupos de arquivos com o mesmo conteúdo: tamanho igual → início igual → hash inteiro igual."""
    grupos = []
    for tam, lista in arquivos.items():
        if len(lista) < 2:
            continue
        por_inicio: dict[str, list[Path]] = defaultdict(list)
        for p in lista:
            if (h := _hash(p, False)) is not None:
                por_inicio[h].append(p)
        for candidatos in por_inicio.values():
            if len(candidatos) < 2:
                continue
            por_hash: dict[str, list[Path]] = defaultdict(list)
            for p in candidatos:
                if (h := _hash(p, True)) is not None:
                    por_hash[h].append(p)
            grupos += [(tam, sorted(g)) for g in por_hash.values() if len(g) > 1]
    return sorted(grupos, key=lambda g: g[0] * (len(g[1]) - 1), reverse=True)


def remoto_git(repo: Path) -> str | None:
    """URL do 'origin' lida do .git/config (sem rodar git), normalizada para comparar clones."""
    cfg = configparser.ConfigParser(strict=False)
    try:
        cfg.read(repo / ".git" / "config", encoding="utf-8")
        url = cfg.get('remote "origin"', "url")
    except (configparser.Error, OSError):
        return None
    url = url.strip().removesuffix(".git").removesuffix("/")
    for prefixo in ("git@github.com:", "https://github.com/", "ssh://git@github.com/"):
        if url.startswith(prefixo):
            return "github.com/" + url[len(prefixo):].lower()
    return url.lower()


def mudancas(repo: Path) -> str:
    try:
        r = subprocess.run(["git", "-C", str(repo), "status", "--porcelain"], capture_output=True, text=True, timeout=60)
    except (OSError, subprocess.SubprocessError):
        return "?"
    if r.returncode != 0:
        return "?"
    n = len([l for l in r.stdout.splitlines() if l.strip()])
    return "limpo" if n == 0 else f"{n} mudança(s) não salva(s)"


def varrer(raizes: list[Path], minimo: int, agora: float | None = None) -> dict:
    agora = agora or time.time()
    por_tamanho: dict[int, list[Path]] = defaultdict(list)
    lixo: list[tuple[Path, str, int]] = []
    repos: dict[str, list[Path]] = defaultdict(list)
    instaladores: list[tuple[Path, int, int]] = []
    maiores: list[tuple[int, Path]] = []
    discos: list[tuple[Path, int]] = []
    total = 0
    for pasta, subs, arqs in andar(raizes):
        if (pasta / ".git").is_dir():
            if (url := remoto_git(pasta)):
                repos[url].append(pasta)
        projeto = any((pasta / m).exists() for m in ("package.json", "pyproject.toml"))
        for s in list(subs):
            if s in LIXO and (s not in SO_EM_PROJETO or projeto):
                lixo.append((pasta / s, LIXO[s], tamanho_pasta(pasta / s)))
                subs.remove(s)
        em_entrada = any(parte in ("Downloads", "Desktop", "Área de Trabalho") for parte in pasta.parts)
        for a in arqs:
            p = pasta / a
            try:
                st = os.lstat(p)
            except OSError:
                continue
            if not os.path.isfile(p) or os.path.islink(p):
                continue
            total += st.st_size
            if st.st_size >= minimo:
                por_tamanho[st.st_size].append(p)
            maiores.append((st.st_size, p))
            if len(maiores) > 400:
                maiores = sorted(maiores, reverse=True)[:40]
            if a.lower().endswith((".vhdx", ".vhd")):
                discos.append((p, st.st_size))
            if em_entrada and p.suffix.lower() in INSTALADORES:
                instaladores.append((p, st.st_size, int((agora - st.st_mtime) // 86400)))
    return {
        "total": total,
        "duplicados": duplicados(por_tamanho),
        "repos": {u: sorted(ps) for u, ps in repos.items() if len(ps) > 1},
        "lixo": sorted(lixo, key=lambda x: x[2], reverse=True),
        "instaladores": sorted(instaladores, key=lambda x: x[1], reverse=True),
        "maiores": sorted(maiores, reverse=True)[:20],
        "discos": sorted(discos, key=lambda x: x[1], reverse=True),
    }


def gb(n: int) -> str:
    return f"{n / 1024**3:.2f} GB" if n >= 1024**3 else f"{n / 1024**2:.0f} MB"


def relatorio(r: dict, raizes: list[Path], git_status=mudancas) -> str:
    dup_espaco = sum(t * (len(ps) - 1) for t, ps in r["duplicados"])
    lixo_espaco = sum(t for _, _, t in r["lixo"])
    inst_espaco = sum(t for _, t, d in r["instaladores"] if d >= 30)
    L = [
        "# Faxina do computador (só leitura)",
        "",
        f"Gerado por `tools/faxina/faxina.py` em {time.strftime('%d/%m/%Y %H:%M')}. Pastas: {', '.join(f'`{p}`' for p in raizes)}.",
        "**Nada foi apagado.** Decida item por item; o que for apagar, apague você (ou peça ao Claude um script com `--simular`).",
        "",
        "## Resumo",
        "",
        "| O quê | Quanto | Espaço que dá para liberar |",
        "|---|---|---|",
        f"| Arquivos varridos | {gb(r['total'])} | — |",
        f"| Duplicados (cópias além da primeira) | {len(r['duplicados'])} grupos | {gb(dup_espaco)} |",
        f"| Repositório clonado em mais de uma pasta | {len(r['repos'])} | (decida qual cópia fica) |",
        f"| Lixo regenerável (caches, node_modules, Temp…) | {len(r['lixo'])} pastas | {gb(lixo_espaco)} |",
        f"| Instaladores e imagens com mais de 30 dias | {sum(1 for *_, d in r['instaladores'] if d >= 30)} | {gb(inst_espaco)} |",
        "",
        "## 1. Repositórios clonados mais de uma vez",
        "",
        "Duas cópias do mesmo repositório divergem sem aviso (foi assim que surgiram arquivos soltos no `~/dev/dev-setup`). Fique com **uma** e apague a outra só depois de conferir que ela está limpa.",
        "",
    ]
    if not r["repos"]:
        L.append("Nenhum. 👍")
    for url, ps in sorted(r["repos"].items()):
        L.append(f"- **{url}**")
        L += [f"  - `{p}` · {git_status(p)}" for p in ps]
    L += ["", "## 2. Arquivos duplicados (maiores primeiro)", ""]
    if not r["duplicados"]:
        L.append("Nenhum acima do tamanho mínimo.")
    for t, ps in r["duplicados"][:60]:
        L.append(f"- {gb(t)} × {len(ps)} cópias")
        L += [f"  - `{p}`" for p in ps]
    if len(r["duplicados"]) > 60:
        L.append(f"- … e mais {len(r['duplicados']) - 60} grupos menores.")
    L += ["", "## 3. Lixo regenerável", "", "| Pasta | O que é | Tamanho |", "|---|---|---|"]
    L += [f"| `{p}` | {o} | {gb(t)} |" for p, o, t in r["lixo"][:80]]
    L += ["", "## 4. Instaladores e imagens de disco em Downloads e na Área de trabalho", "", "| Arquivo | Tamanho | Idade |", "|---|---|---|"]
    L += [f"| `{p}` | {gb(t)} | {d} dias |" for p, t, d in r["instaladores"][:60]]
    L += ["", "## 5. Os 20 maiores arquivos", "", "| Arquivo | Tamanho |", "|---|---|"]
    L += [f"| `{p}` | {gb(t)} |" for t, p in r["maiores"]]
    if r["discos"]:
        L += ["", "## 6. Discos virtuais (WSL e Docker)", "",
              "Esses arquivos só crescem: apagar arquivos dentro do Ubuntu não devolve espaço ao Windows. Para encolher, rode `wsl --shutdown` e o `Optimize-VHD` (ou `diskpart` › `compact vdisk`) no PowerShell como Administrador.", ""]
        L += [f"- `{p}`: {gb(t)}" for p, t in r["discos"]]
    return "\n".join(L) + "\n"


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--pasta", action="append", type=Path, help="pasta para varrer (repita para mais de uma); padrão: usuário do Windows + ~")
    ap.add_argument("--minimo-mb", type=float, default=5, help="tamanho mínimo para procurar duplicados (padrão 5 MB)")
    ap.add_argument("--saida", type=Path, default=Path.home() / "dev" / "FAXINA.md")
    a = ap.parse_args(argv)
    raizes = [p.expanduser() for p in (a.pasta or pastas_padrao()) if p.expanduser().is_dir()]
    if not raizes:
        print("Nenhuma pasta para varrer.", file=sys.stderr)
        return 2
    print(f"Varrendo {', '.join(map(str, raizes))} (só leitura; pode levar alguns minutos)…", file=sys.stderr)
    r = varrer(raizes, int(a.minimo_mb * 1024 * 1024))
    a.saida.parent.mkdir(parents=True, exist_ok=True)
    a.saida.write_text(relatorio(r, raizes), encoding="utf-8")
    print(f"Relatório em {a.saida}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
