(function () {
  const CRIME_COLOR = {
    "Ameaça": "var(--crime-ameaca)",
    "Estupro": "var(--crime-estupro)",
    "Feminicídio Consumado": "var(--crime-fem-consumado)",
    "Feminicídio Tentado": "var(--crime-fem-tentado)",
    "Lesão Corporal": "var(--crime-lesao)"
  };
  // Mesma ordem do resto do portal: por magnitude, do tipo mais frequente ao mais raro.
  const ORDEM = ["Ameaça", "Lesão Corporal", "Estupro", "Feminicídio Tentado", "Feminicídio Consumado"];
  const HEX = {
    "Ameaça": "#2a78d6", "Estupro": "#1baf7a", "Feminicídio Consumado": "#eda100",
    "Feminicídio Tentado": "#008300", "Lesão Corporal": "#4a3aa7"
  };
  // Piso e lista de municípios abaixo dele vêm de taxa_por_municipio.json
  // (pipeline), a mesma lista do mapa -- não de pop_media >= 5.000 aqui.
  let PISO = null, ABAIXO_PISO = new Set();
  const fmtInt = n => n.toLocaleString("pt-BR");
  const fmtTaxa = n => (n === null || n === undefined) ? "—" : n.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

  let SERIE = null, RESUMO = null, chart = null;
  // Nome oficial do IBGE, com acento (municipios_nomes.json, gerado pelo build);
  // município ausente do arquivo aparece como na fonte, só com a caixa ajustada.
  let NOMES = {};
  const nomeExib = mun => NOMES[mun] || titulo(mun);
  const $ = s => document.querySelector(s);

  function titulo(nome) {
    return nome.toLowerCase().replace(/(^|[\s'\-])([a-zà-ú])/g, (m, a, b) => a + b.toUpperCase())
      .replace(/\b(Da|De|Do|Das|Dos|E)\b/g, w => w.toLowerCase());
  }

  // medianas estaduais entre municípios elegíveis (>= piso), por tipo
  function medianas(tipos) {
    const eleg = RESUMO.filter(r => !ABAIXO_PISO.has(r.municipio));
    const out = {};
    tipos.forEach(t => {
      const v = eleg.map(r => r["t_" + t]).filter(x => x !== null).sort((a, b) => a - b);
      out[t] = v.length % 2 ? v[(v.length - 1) / 2] : (v[v.length / 2 - 1] + v[v.length / 2]) / 2;
    });
    out._n = eleg.length;
    return out;
  }

  function ranking(tipo, valor) {
    const eleg = RESUMO.filter(r => !ABAIXO_PISO.has(r.municipio) && r["t_" + tipo] !== null)
      .sort((a, b) => b["t_" + tipo] - a["t_" + tipo]);
    const pos = eleg.findIndex(r => r["t_" + tipo] <= valor) + 1;
    return { pos: pos || eleg.length, n: eleg.length };
  }

  function render(nome) {
    const reg = RESUMO.find(r => r.municipio === nome);
    const ser = SERIE.municipios[nome];
    if (!reg || !ser) return;

    // SERIE.tipos (ordem alfabética do build) indexa ser.c; a exibição segue ORDEM.
    const tipos = ORDEM.filter(t => SERIE.tipos.includes(t));
    const med = medianas(tipos);
    const abaixoPiso = ABAIXO_PISO.has(nome);

    $("#vazio").hidden = true;
    $("#perfil").hidden = false;

    $("#perfil-nome").textContent = nomeExib(nome);
    $("#perfil-meta").innerHTML =
      `População média 2018–2025: <strong>${fmtInt(reg.pop_media)}</strong> habitantes · ` +
      `<strong>${fmtInt(reg.c_geral)}</strong> registros no período`;

    $("#aviso-piso").hidden = !abaixoPiso;

    // cartões
    $("#cartoes").innerHTML = tipos.map(t => {
      const taxa = reg["t_" + t], casos = reg["c_" + t];
      const r = abaixoPiso ? null : ranking(t, taxa);
      // A comparação usa os valores exatos; só o texto considera o que aparece na tela:
      // se taxa e mediana arredondadas coincidem, "acima"/"abaixo" pareceria contradição.
      const acima = taxa > med[t];
      const naMediana = fmtTaxa(taxa) === fmtTaxa(med[t]);
      const cmpClasse = naMediana ? "" : (acima ? " up" : " down");
      const cmpTexto = naMediana ? "Na mediana" : (acima ? "Acima da mediana" : "Abaixo da mediana");
      return `<div class="mcard">
        <span class="mcard-tipo" style="color:${CRIME_COLOR[t]}">${t}</span>
        <span class="mcard-taxa">${fmtTaxa(taxa)}</span>
        <span class="mcard-un">por 100 mil hab. · ${fmtInt(casos)} casos</span>
        <span class="mcard-cmp">${abaixoPiso
          ? `<span class="cmp-na">Sem ranking: município abaixo de ${fmtInt(PISO)} hab.</span>`
          : `<span class="cmp-pos">${r.pos}º entre ${r.n} municípios comparáveis</span>
             <span class="cmp-med${cmpClasse}">${cmpTexto}, de ${fmtTaxa(med[t])}</span>`}</span>
      </div>`;
    }).join("");

    // gráfico: série anual de casos
    const ctx = $("#grafico").getContext("2d");
    if (chart) chart.destroy();
    chart = new Chart(ctx, {
      type: "line",
      data: {
        labels: SERIE.anos,
        datasets: tipos.map(t => ({
          label: t,
          data: ser.c[SERIE.tipos.indexOf(t)],
          borderColor: HEX[t],
          backgroundColor: HEX[t],
          borderWidth: 2,
          tension: 0.25,
          pointRadius: 2
        }))
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        interaction: { mode: "index", intersect: false },
        plugins: {
          legend: { position: "top", labels: { boxWidth: 12, font: { family: "Outfit", size: 12 } } },
          tooltip: { callbacks: { label: c => `${c.dataset.label}: ${c.parsed.y.toLocaleString("pt-BR")}` } }
        },
        scales: {
          y: { beginAtZero: true, title: { display: true, text: "Casos no ano" }, ticks: { callback: v => v.toLocaleString("pt-BR") } },
          x: { grid: { display: false } }
        }
      }
    });

    history.replaceState(null, "", "?municipio=" + encodeURIComponent(nome));
  }

  function montarLista() {
    $("#lista").innerHTML = RESUMO.map(r => `<option value="${nomeExib(r.municipio)}"></option>`).join("");
  }

  const chave = s => s.trim().toUpperCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

  function resolver() {
    const q = chave($("#busca").value);
    if (!q) return { erro: "Digite o nome de um município, ou clique no campo para ver a lista." };
    // Aceita tanto a chave da fonte (SANTANA DO LIVRAMENTO) quanto o nome
    // oficial (Sant'Ana do Livramento), que em alguns municípios difere além do acento.
    const formas = r => [chave(r.municipio), chave(nomeExib(r.municipio))];
    const exato = RESUMO.find(r => formas(r).includes(q));
    if (exato) return { nome: exato.municipio };
    const parcial = RESUMO.filter(r => formas(r).some(f => f.startsWith(q)));
    if (parcial.length === 1) return { nome: parcial[0].municipio };
    if (parcial.length > 1)
      return { erro: `${parcial.length} municípios começam com “${$("#busca").value.trim()}”. Escolha um na lista do campo.` };
    return { erro: "Nenhum município com esse nome. Clique no campo para ver a lista completa." };
  }

  function visualizar() {
    const r = resolver();
    const erro = $("#erro");
    if (r.erro) {
      erro.hidden = false;
      erro.textContent = r.erro;
      // Sem resultado: o perfil anterior sai da tela e da URL, para que a mensagem
      // não pareça se referir a ele.
      $("#perfil").hidden = true;
      $("#vazio").hidden = false;
      if (chart) { chart.destroy(); chart = null; }
      const params = new URLSearchParams(location.search);
      if (params.has("municipio")) {
        params.delete("municipio");
        const resto = params.toString();
        history.replaceState(null, "", location.pathname + (resto ? "?" + resto : "") + location.hash);
      }
      return;
    }
    erro.hidden = true;
    $("#busca").value = nomeExib(r.nome);
    render(r.nome);
    $("#perfil").scrollIntoView({ behavior: "smooth", block: "start" });
  }

  Promise.all([
    fetch("../assets/data/tables/municipios_serie_anual.json").then(r => r.json()),
    fetch("../assets/data/tables/municipios_resumo_periodo.json").then(r => r.json()),
    fetch("../assets/data/maps/taxa_por_municipio.json").then(r => r.json()),
    fetch("../assets/data/tables/municipios_nomes.json").then(r => r.json())
  ]).then(([s, r, m, n]) => {
    SERIE = s; RESUMO = r; NOMES = n;
    PISO = m.piso_populacional_instabilidade;
    ABAIXO_PISO = new Set(m.municipios_abaixo_piso);
    const preencher = (sel, n) => document.querySelectorAll(sel).forEach(e => { e.textContent = fmtInt(n); });
    preencher("[data-n-abaixo-piso]", ABAIXO_PISO.size);
    preencher("[data-n-acima-piso]", RESUMO.filter(x => !ABAIXO_PISO.has(x.municipio)).length);
    preencher("[data-n-municipios]", RESUMO.length);
    montarLista();
    $("#consulta").hidden = false;
    $("#carregando").hidden = true;

    $("#btn").addEventListener("click", visualizar);
    $("#busca").addEventListener("keydown", e => { if (e.key === "Enter") visualizar(); });
    $("#busca").addEventListener("input", () => { $("#erro").hidden = true; });
    document.querySelectorAll("[data-atalho]").forEach(b =>
      b.addEventListener("click", () => {
        $("#busca").value = nomeExib(b.dataset.atalho);
        visualizar();
      }));

    const q = new URLSearchParams(location.search).get("municipio");
    if (q && SERIE.municipios[q.toUpperCase()]) {
      $("#busca").value = nomeExib(q.toUpperCase());
      render(q.toUpperCase());
    }
  }).catch(() => {
    $("#carregando").textContent = "Não foi possível carregar os dados.";
  });
})();
