// Central AMtech: saída ao vivo das execuções, confirmação antes de ações e aviso de "pensando". Sem dependências.
document.addEventListener("DOMContentLoaded", () => {
  document.querySelectorAll("form[data-confirmar]").forEach((f) => {
    f.addEventListener("submit", (ev) => {
      const botao = ev.submitter;
      if (botao && botao.value === "recusar") return;
      if (!window.confirm(f.dataset.confirmar)) ev.preventDefault();
    });
  });
  document.querySelectorAll("form[data-pensando]").forEach((f) => {
    f.addEventListener("submit", () => {
      const b = f.querySelector("button");
      if (b) { b.disabled = true; b.textContent = f.dataset.pensando; }
    });
  });
  document.querySelectorAll("pre.saida[data-vivo='1']").forEach((saida) => {
    const id = saida.dataset.id;
    const estado = document.querySelector(`[data-estado-de="${CSS.escape(id)}"]`);
    const fonte = new EventSource(`/execucao/${encodeURIComponent(id)}/eventos`);
    fonte.onmessage = (ev) => {
      saida.append(JSON.parse(ev.data) + "\n");
      saida.scrollTop = saida.scrollHeight;
    };
    fonte.addEventListener("fim", (ev) => {
      if (estado) {
        estado.textContent = ev.data === "0" ? "terminou: ok" : `terminou com código ${ev.data}`;
        estado.className = ev.data === "0" ? "ok" : "erro";
      }
      fonte.close();
    });
    fonte.onerror = () => { if (estado) estado.textContent = "conexão perdida; recarregue a página"; fonte.close(); };
  });
  // Cofre (ADR 0025): a senha só vem do servidor quando você clica, nunca fica na página.
  document.querySelectorAll("[data-copiar-texto]").forEach((b) => {
    b.addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(b.dataset.copiarTexto); b.textContent = "copiado"; } catch { b.textContent = "não deu"; }
    });
  });
  document.querySelectorAll("[data-cofre-entrada]").forEach((caixa) => {
    const valor = caixa.querySelector("[data-cofre-valor]");
    const estado = caixa.querySelector("[data-cofre-estado]");
    const mestre = caixa.querySelector("[data-cofre-mestre]");
    const MASCARA = "••••••••••••";
    let timer = null;
    caixa.querySelectorAll("[data-cofre]").forEach((botao) => {
      botao.addEventListener("click", async () => {
        if (mestre && !mestre.value) { estado.textContent = "Digite a senha mestra primeiro."; mestre.focus(); return; }
        const dados = new FormData();
        dados.append("csrf", caixa.dataset.csrf);
        dados.append("e", caixa.dataset.cofreEntrada);
        dados.append("campo", botao.dataset.campo);
        if (mestre) dados.append("mestre", mestre.value);
        botao.disabled = true;
        estado.textContent = "Abrindo...";
        try {
          const r = await fetch("/cofre/revelar", { method: "POST", body: dados, cache: "no-store", credentials: "same-origin" });
          const j = await r.json();
          if (!r.ok) { estado.textContent = j.erro || "Não deu certo."; return; }
          clearTimeout(timer);
          if (botao.dataset.cofre === "copiar") {
            await navigator.clipboard.writeText(j.valor);
            estado.textContent = "Copiado. Cole onde precisa; a área de transferência é limpa em 30 s.";
            timer = setTimeout(async () => {
              try { await navigator.clipboard.writeText(""); } catch { /* aba fora de foco: o navegador não deixa limpar */ }
              estado.textContent = "Área de transferência limpa.";
            }, 30000);
          } else if (botao.dataset.campo === "notas") {
            const alvo = caixa.querySelector('[data-cofre-alvo="notas"]');
            alvo.textContent = j.valor;
            alvo.hidden = false;
            estado.textContent = "As notas somem em 60 s.";
            timer = setTimeout(() => { alvo.textContent = ""; alvo.hidden = true; estado.textContent = ""; }, 60000);
          } else {
            valor.textContent = j.valor;
            estado.textContent = "Some em 20 s.";
            timer = setTimeout(() => { valor.textContent = MASCARA; estado.textContent = ""; }, 20000);
          }
        } catch { estado.textContent = "Não consegui falar com a Central."; }
        finally { botao.disabled = false; if (mestre) mestre.value = ""; }
      });
    });
  });
});

// ---------------------------------------------------------------------------------------------------------------
// Minha AMtech (fase P1): o que o protótipo fazia no navegador, agora com dado real. Sem script inline (CSP).
document.addEventListener("DOMContentLoaded", () => {
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const veu = $("#veu");

  // Aviso curto (o protótipo chamava de toast)
  let tempoToast;
  const toast = (texto) => {
    const t = $("#toast"); if (!t) return;
    t.textContent = texto; t.classList.add("ver");
    clearTimeout(tempoToast); tempoToast = setTimeout(() => t.classList.remove("ver"), 6000);
  };
  document.addEventListener("click", (e) => { const el = e.target.closest("[data-aviso]"); if (el) toast(el.dataset.aviso); });

  // Gaveta "Para você decidir": as decisões vêm de /gaveta, com os formulários de sempre (CSRF, allowlist, auditoria)
  const gaveta = $("#gaveta");
  const abrirGaveta = async (abrir) => {
    if (!gaveta) return false;
    gaveta.classList.toggle("aberta", abrir); veu.classList.toggle("aberto", abrir); gaveta.setAttribute("aria-hidden", String(!abrir));
    if (abrir) {
      const corpo = $("#decisoes"); corpo.textContent = "Carregando…";
      try { const r = await fetch("/gaveta", { credentials: "same-origin", cache: "no-store" }); corpo.innerHTML = r.ok ? await r.text() : "Entre de novo para ver as decisões."; }
      catch { corpo.textContent = "Não consegui falar com a Central."; }
      corpo.querySelectorAll("form[data-confirmar]").forEach((f) => f.addEventListener("submit", (ev) => {
        if (ev.submitter && ev.submitter.value === "recusar") return;
        if (!window.confirm(f.dataset.confirmar)) ev.preventDefault();
      }));
      setTimeout(() => $("#fechar-gaveta").focus(), 50);
    }
    return true;
  };
  document.addEventListener("click", (e) => {
    const el = e.target.closest("[data-decidir]");
    if (el && gaveta) { e.preventDefault(); abrirGaveta(true); }
  });
  if ($("#fechar-gaveta")) $("#fechar-gaveta").addEventListener("click", () => abrirGaveta(false));

  // Paleta Ctrl+K: telas, páginas, assuntos do mapa e blocos das camadas (de /paleta.json)
  const paleta = $("#paleta"); let itens = null; let resultados = []; let sel = 0;
  const norm = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const pintarPaleta = () => {
    $("#paleta-lista").innerHTML = resultados.map((r, i) => `<li><a class="${i === sel ? "sel" : ""}" href="${esc(r.ir)}">${esc(r.rot)}<small>${esc(r.dica)}</small></a></li>`).join("")
      || '<li class="vazio">Nada encontrado.</li>';
  };
  const filtrar = (q) => {
    const b = norm(q.trim());
    resultados = (itens || []).filter((r) => (!r.bloco || b.length >= 2) && (!b || norm(r.rot + " " + r.dica).includes(b))).slice(0, 12);
    sel = 0; pintarPaleta();
  };
  const abrirPaleta = async (abrir) => {
    if (!paleta) return;
    paleta.classList.toggle("aberta", abrir); veu.classList.toggle("aberto", abrir);
    if (!abrir) return;
    if (!itens) { try { const r = await fetch("/paleta.json", { credentials: "same-origin" }); itens = r.ok ? await r.json() : []; } catch { itens = []; } }
    const campo = $("#paleta-busca"); campo.value = ""; filtrar(""); campo.focus();
  };
  if (paleta) {
    $("#paleta-busca").addEventListener("input", (e) => filtrar(e.target.value));
    $("#paleta-busca").addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown") { sel = Math.min(sel + 1, resultados.length - 1); pintarPaleta(); e.preventDefault(); }
      else if (e.key === "ArrowUp") { sel = Math.max(sel - 1, 0); pintarPaleta(); e.preventDefault(); }
      else if (e.key === "Enter" && resultados[sel]) { location.href = resultados[sel].ir; }
    });
    document.querySelectorAll("form[data-paleta] input").forEach((c) => c.addEventListener("focus", () => { c.blur(); abrirPaleta(true); }));
  }
  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); abrirPaleta(true); }
    if (e.key === "Escape") { abrirPaleta(false); abrirGaveta(false); fecharFoco(); }
  });
  if (veu) veu.addEventListener("click", () => { abrirPaleta(false); abrirGaveta(false); });

  // Modo foco: 25 min e o protocolo de fim de bloco; fechar roda "just professor fechar" de verdade (roda e avisa)
  const foco = $("#foco"); let relogio = null; let resta = 25 * 60;
  function fecharFoco() { clearInterval(relogio); relogio = null; if (foco) { foco.classList.remove("aberto"); foco.innerHTML = ""; } }
  const protocolo = (d) => {
    clearInterval(relogio); relogio = null; const usados = Math.max(1, Math.round((25 * 60 - resta) / 60));
    const itensP = ["Fechei o material", "Reconstruí de cabeça o que o bloco resolveu e por quê", "Ensinei em 3 a 5 frases sem jargão", "Fiz de 1 a 3 cartões de conceito", "Anotei o tempo real"];
    const fechar = d.modulo
      ? `<input type="hidden" name="csrf" value="${esc(foco.dataset.csrf)}"><input type="hidden" name="receita" value="professor"><input type="hidden" name="subcomando" value="fechar"><input type="hidden" name="sub_1" value="${esc(d.modulo)}"><input type="hidden" name="sub_2" value="${usados}">`
      : "";
    foco.innerHTML = `<form class="protocolo" method="post" action="/rodar">${fechar}<h2>Fim do bloco · ${usados} min</h2><p class="vazio">Protocolo do Professor: só avance depois dos cinco.</p>
      ${itensP.map((t, i) => `<label><input type="checkbox" required id="p${i}">${t}</label>`).join("")}
      <div class="linha mt16"><button class="btn p">Fechar o bloco</button><button class="btn f" type="button" id="voltar-foco">Voltar</button></div>
      ${d.modulo ? "" : '<p class="vazio pequeno">Este assunto ainda não tem módulo no Professor: o bloco não será registrado.</p>'}</form>`;
    if (!d.modulo) foco.querySelector("form").addEventListener("submit", (e) => { e.preventDefault(); fecharFoco(); toast("Bloco fechado. Sem módulo no Professor, nada foi registrado."); });
    $("#voltar-foco").addEventListener("click", fecharFoco); $("#p0").focus();
  };
  document.addEventListener("click", (e) => {
    const el = e.target.closest("[data-foco]"); if (!el || !foco) return;
    const d = { id: el.dataset.foco, titulo: el.dataset.titulo || "", modulo: el.dataset.modulo || "" };
    resta = 25 * 60; clearInterval(relogio); relogio = null; foco.classList.add("aberto");
    const pintar = () => { const r = $("#relogio"); if (r) r.textContent = `${String(Math.floor(resta / 60)).padStart(2, "0")}:${String(resta % 60).padStart(2, "0")}`; };
    foco.innerHTML = `<span class="rotulo">Modo foco · ${esc(d.id)}</span><h1>${esc(d.titulo)}</h1>
      <div class="relogio num" id="relogio" aria-live="off">25:00</div><p class="objetivo">Um objetivo só neste bloco. Menu, avisos e Telegram ficam em silêncio até você sair.</p>
      <div class="linha centro"><button class="btn a" type="button" id="iniciar">Começar</button><button class="btn" type="button" id="terminar">Terminar o bloco</button><button class="btn f branco" type="button" id="sair-foco">Sair</button></div>`;
    $("#iniciar").addEventListener("click", (ev) => {
      if (relogio) { clearInterval(relogio); relogio = null; ev.currentTarget.textContent = "Continuar"; return; }
      ev.currentTarget.textContent = "Pausar";
      relogio = setInterval(() => { resta = Math.max(0, resta - 1); pintar(); if (!resta) protocolo(d); }, 1000);
    });
    $("#terminar").addEventListener("click", () => protocolo(d));
    $("#sair-foco").addEventListener("click", fecharFoco);
    $("#iniciar").focus();
  });

  // Notas do assunto: ficam neste navegador, por assunto
  document.querySelectorAll("textarea[data-nota]").forEach((n) => {
    const chave = "amtech-nota-" + n.dataset.nota;
    try { n.value = localStorage.getItem(chave) || ""; } catch { /* armazenamento indisponível: segue em memória */ }
    n.addEventListener("input", () => { try { localStorage.setItem(chave, n.value); } catch { /* idem */ } });
  });

  // Laboratório de JS: o código roda no Web Worker de /static/lab-worker.js (sem rede), com limite de 2 s
  document.addEventListener("click", (e) => {
    if (!e.target.closest("[data-rodar]")) return;
    const saida = $("#saida"); const codigo = $("[data-lab-codigo]"); if (!saida || !codigo) return;
    saida.textContent = "Rodando…";
    let w;
    try { w = new Worker("/static/lab-worker.js"); } catch { saida.textContent = "Este navegador não deixou criar o Worker."; return; }
    const limite = setTimeout(() => { w.terminate(); saida.textContent = "Parei depois de 2 s: o código entrou em laço infinito?"; }, 2000);
    w.onmessage = (ev) => { clearTimeout(limite); w.terminate(); saida.textContent = ev.data || "(sem saída)"; };
    w.postMessage(codigo.value);
  });

  // Guardar material: sugere o destino pelo nome (os "sinais" de data/materiais.json) e envia para ~/AMtech/entrada-central
  const caixa = $("[data-guardar]");
  if (caixa) {
    const sinais = JSON.parse(caixa.dataset.sinais); const ids = JSON.parse(caixa.dataset.destinos); const nomes = JSON.parse(caixa.dataset.nomes);
    let arquivos = [];
    const sugerir = (nome) => { const n = norm(nome); let melhor = "", pontos = 0;
      ids.forEach((id) => { const p = (sinais[id] || []).filter((s) => n.includes(s)).length; if (p > pontos) { pontos = p; melhor = id; } }); return melhor; };
    const pintar = () => {
      const el = $("#lista-arquivos");
      el.innerHTML = arquivos.length ? arquivos.map((f, i) => `<div class="arquivo"><div><div class="nome">${esc(f.arq.name)}</div><small class="cinza">${f.destino ? "sugestão pelo nome" : "não reconheci: escolha o destino"}</small></div>
        <select class="campo" data-destino="${i}" aria-label="Destino de ${esc(f.arq.name)}"><option value="">Escolha…</option>${ids.map((id, j) => `<option value="${id}" ${id === f.destino ? "selected" : ""}>${esc(nomes[j])}</option>`).join("")}</select></div>`).join("")
        + `<button class="btn p largo mt12" type="button" data-enviar ${arquivos.every((f) => f.destino) ? "" : "disabled"}>Guardar ${arquivos.length} arquivo(s)</button>` : "";
    };
    const receber = (lista) => { arquivos = arquivos.concat(Array.from(lista).map((arq) => ({ arq, destino: sugerir(arq.name) }))); pintar(); };
    $("[data-arquivos]").addEventListener("change", (e) => receber(e.target.files));
    const soltar = $("#soltar");
    ["dragover", "dragenter"].forEach((ev) => soltar.addEventListener(ev, (e) => { e.preventDefault(); soltar.classList.add("sobre"); }));
    ["dragleave", "drop"].forEach((ev) => soltar.addEventListener(ev, () => soltar.classList.remove("sobre")));
    soltar.addEventListener("drop", (e) => { e.preventDefault(); receber(e.dataTransfer.files); });
    caixa.addEventListener("change", (e) => { if (e.target.dataset.destino !== undefined) { arquivos[+e.target.dataset.destino].destino = e.target.value; pintar(); } });
    caixa.addEventListener("click", async (e) => {
      if (!e.target.closest("[data-enviar]")) return;
      const dados = new FormData(); dados.append("csrf", caixa.dataset.csrf);
      arquivos.forEach((f) => { dados.append("arquivo", f.arq); dados.append("destino", f.destino); });
      try {
        const r = await fetch("/guardar/enviar", { method: "POST", body: dados, credentials: "same-origin" }); const j = await r.json();
        if (!r.ok) { toast(j.erro || "Não deu certo."); return; }
        toast(`${j.salvos.length} arquivo(s) em ~/AMtech/entrada-central. O just guardar move para o destino depois do seu ok.`);
        arquivos = []; pintar(); setTimeout(() => location.reload(), 1500);
      } catch { toast("Não consegui falar com a Central."); }
    });
  }
});
