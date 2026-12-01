// Laboratório de JS da Central: roda o código do aluno isolado, sem rede (CSP própria: connect-src 'none'), e devolve a saída.
// O exercício de exemplo testa implica(p, q); os exercícios reais vêm do AM Mentor.
self.onmessage = (e) => {
  const log = [];
  const console = { log: (...x) => log.push(x.map(String).join(" ")) };
  const casos = [[true, true, true], [true, false, false], [false, true, true], [false, false, true]];
  try {
    const implica = new Function("console", e.data + "\n;return typeof implica === 'function' ? implica : null;")(console);
    if (!implica) log.push("✗ Não achei a função implica.");
    else {
      let ok = 0;
      for (const [p, q, esperado] of casos) {
        const r = implica(p, q);
        if (r === esperado) ok++; else log.push(`✗ implica(${p}, ${q}) deu ${r}, esperado ${esperado}`);
      }
      log.push(`${ok} de 4 testes passaram${ok === 4 ? " ✓" : ""}`);
    }
  } catch (err) { log.push("Erro: " + err.message); }
  postMessage(log.join("\n"));
};
