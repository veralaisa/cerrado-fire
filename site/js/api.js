/* Cliente da API pública da Plataforma MapBiomas.
   Mesmo fluxo de mapbiomas/brazil-fire (utils/fire_dashboard/app/app.js): temas -> legenda -> /statistics/area,
   com repetição em erros passageiros e espera das tarefas assíncronas (taskID). */
const API = {
  bases: ["https://plataforma.mapbiomas.org/api/v1", "https://prd.plataforma.mapbiomas.org/api/v1"],
  colecaoFogo: "5.1", // a página avisa se a Plataforma passar a servir outra
  cerrado: "1-4-3", // categoria 4 (biomas), território 3
  timeoutMs: 60000, pollMs: 4000, limiteMs: 600000,
};
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const semAcento = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

async function apiGet(base, path, params = {}, tentativa = 1) {
  const url = new URL(`${base}/brazil${path}`);
  for (const [k, v] of Object.entries({ ...params, tenantId: "mapbiomas" })) for (const x of [].concat(v)) url.searchParams.append(k, x);
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), API.timeoutMs);
  let erro;
  try {
    const r = await fetch(url, { signal: ctl.signal });
    const txt = await r.text();
    if (r.ok) { try { return JSON.parse(txt); } catch { erro = new Error(`resposta inválida em ${path}`); } }
    else { erro = new Error(`HTTP ${r.status} em ${path}`); if (r.status < 500 && r.status !== 429) erro.definitivo = true; }
  } catch (e) { erro = new Error(`falha de rede em ${path}: ${e.message}`); } finally { clearTimeout(timer); }
  if (erro.definitivo || tentativa >= 3) throw erro;
  await espera(1500 * tentativa);
  return apiGet(base, path, params, tentativa + 1);
}

async function estatistica(base, params, aviso) {
  const ini = Date.now();
  for (;;) {
    const r = await apiGet(base, "/statistics/area", { region: "brazil", spatialMethod: "union", ...params });
    if (Array.isArray(r.statistic)) return r;
    if (!r.taskID) throw new Error("estatística sem dados");
    for (;;) {
      if (Date.now() - ini > API.limiteMs) throw new Error("o servidor ainda está calculando; tente em alguns minutos");
      await espera(API.pollMs);
      aviso?.(`Calculando no servidor · ${Math.round((Date.now() - ini) / 1000)} s`);
      const { status } = await apiGet(base, `/statistics/task/${r.taskID}`);
      if (status === "success" || status === "exported") break;
      if (status === "failed" || status === "aborted") throw new Error(`cálculo interrompido (${status})`);
    }
  }
}

const folhas = (a) => (a || []).flatMap((s) => (s.children?.length ? folhas(s.children) : s.subthemes?.length ? folhas(s.subthemes) : [s]));

async function legendaDeCobertura(base, subthemeKey) {
  const { legends = [] } = await apiGet(base, "/legends", { page: 1, pageSize: 100, subthemeKey });
  const l = legends.find((x) => /coverage|cobertura/i.test(x.key) && !/natural|antrop/i.test(x.key));
  if (!l) throw new Error(`legenda de cobertura não encontrada em ${subthemeKey}`);
  return l.key;
}

/* Devolve { colecao, anos, fogo:{classe:[ha]}, cob:{classe:[ha]}, fogoTotal:[ha] }.
   `classes` são os pixelValue oficiais: os nomes da legenda de fogo não servem de chave, porque nela o
   grupo 1 (floresta + savana) também se chama "Formação Florestal". */
async function carregarDaApi(classes, aviso) {
  let ultimo;
  for (const base of API.bases) {
    try {
      const { themes = [] } = await apiGet(base, "/themes", { page: 1, pageSize: 100 });
      const nome = (t) => semAcento(t.name?.["pt-BR"]);
      const fogo = themes.find((t) => nome(t) === "fogo");
      const cob = themes.find((t) => t.key === "coverage" || nome(t) === "cobertura");
      const sFogo = folhas(fogo?.subthemes).find((s) => !s.analysis && nome(s) === "anual");
      const sCob = folhas(cob?.subthemes).find((s) => !s.analysis && /30m/.test(s.key + nome(s).replace(/\s/g, "")));
      if (!sFogo || !sCob) throw new Error("subtemas de fogo anual ou cobertura 30 m não encontrados");
      const nota = JSON.stringify([fogo.description, fogo.informativeNote]).replace(/<[^>]+>/g, " ");
      const colecao = nota.match(/Cole[cç][aã]o\s+(\d+(?:\.\d+)?)[^.]{0,20}(?:do|de)\s+MapBiomas\s+Fogo/i)?.[1] || null;
      const lim = nota.match(/entre\s+(\d{4})\s+e\s+(\d{4})/i) || nota.match(/((?:19|20)\d{2})\s*[–-]\s*((?:19|20)\d{2})/);
      const a0 = lim ? +lim[1] : 1985, a1 = lim ? +lim[2] : 2025;
      const anosPedidos = Array.from({ length: a1 - a0 + 1 }, (_, i) => a0 + i);
      const [lF, lC] = await Promise.all([legendaDeCobertura(base, sFogo.key), legendaDeCobertura(base, sCob.key)]);
      const pedir = (s, l) => estatistica(base, { subthemeKey: s.key, legendKey: l, pixelValue: classes, year: anosPedidos, territoryId: API.cerrado }, aviso);
      const [rF, rC, rT] = await Promise.all([pedir(sFogo, lF), pedir(sCob, lC),
        // total queimado: os grupos de nível 0 da legenda somam todas as classes
        estatistica(base, { subthemeKey: sFogo.key, legendKey: lF, pixelValue: [1, 10, 14, 22, 26], year: anosPedidos, territoryId: API.cerrado }, aviso)]);
      const porAno = (r) => new Map(r.statistic.map((s) => [[].concat(s.year).at(-1), new Map(s.items.map((i) => [i.pixelValue, i.value || 0]))]));
      const F = porAno(rF), C = porAno(rC), T = porAno(rT);
      const anos = anosPedidos.filter((a) => F.has(a) && C.has(a) && T.has(a));
      if (anos.length < 20) throw new Error("série incompleta");
      const col = (m, c) => anos.map((a) => m.get(a).get(c) || 0);
      const faltam = classes.filter((c) => !col(C, c).some((v) => v > 0));
      if (faltam.length) throw new Error(`classes sem área de cobertura: ${faltam.join(", ")}`);
      return { colecao, anos, fogo: Object.fromEntries(classes.map((c) => [c, col(F, c)])), cob: Object.fromEntries(classes.map((c) => [c, col(C, c)])),
        fogoTotal: anos.map((a) => [...T.get(a).values()].reduce((s, v) => s + v, 0)) };
    } catch (e) { ultimo = e; }
  }
  throw ultimo;
}
