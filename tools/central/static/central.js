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
