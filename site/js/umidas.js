/* Página das áreas úmidas: lê data/umidas.json (gerado por analise/analisar.py) e confere o fogo com a API ao vivo.
   Nenhum número é digitado no texto. */
const $ = (id) => document.getElementById(id);
const nf = (v, d = 1) => v.toLocaleString("pt-BR", { minimumFractionDigits: d, maximumFractionDigits: d });
const sinal = (v, d = 1) => (v < 0 ? "−" : "+") + nf(Math.abs(v), d);
const p = (x) => (x < 0.001 ? "p < 0,001" : `p = ${nf(x, x < 0.01 ? 3 : 2)}`);
const FONTE = 'font-family="Montserrat, Segoe UI, sans-serif"', COR = { fogo: "#bb1420", fogo2: "#e88b86", calor: "#e8952e", agua: "#2a78b8", ext: "#3f8f5f" };
const passo = (d) => { const b = 10 ** Math.floor(Math.log10(d / 4)); return [1, 2, 2.5, 5, 10].map((m) => m * b).find((s) => d / s <= 5); };
const casas = (s) => (Number.isInteger(s) ? 0 : s < 0.1 ? 2 : 1);
const fig = (t, s, W, H, g, leg = "", c = "") => `<figure class="${c}"><figcaption>${t}<span>${s}</span>${leg}</figcaption><svg viewBox="0 0 ${W} ${H}" ${FONTE} role="img" aria-label="${t.replace(/<[^>]*>/g, "")}. ${s}">${g}</svg></figure>`;
const legenda = (ss) => (ss.length > 1 ? `<span class="leg">${ss.map((s) => `<i style="background:${s.cor}"></i>${s.nome}`).join(" &nbsp; ")}</span>` : "");

function linhas({ t, s, anos, series, un = "%", zero = true, medias = [], W = 340, H = 210 }) {
  const L = 44, R = 18, T = 10, B = 26, vs = series.flatMap((x) => x.y), max = Math.max(...vs) + (zero ? 0 : (Math.max(...vs) - Math.min(...vs)) * 0.06), min = zero ? 0 : Math.min(...vs), d = (max - min) * 1.05, st = passo(d);
  const X = (a) => L + ((W - L - R) * (a - anos[0])) / (anos.at(-1) - anos[0]), Y = (v) => H - B - ((H - T - B) * (v - min)) / d, lw = (W - L - R) / (anos.length - 1);
  let g = "";
  for (let v = Math.ceil(min / st) * st; v <= min + d; v += st) g += `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" stroke="#e3e7e4"/><text x="${L - 6}" y="${Y(v) + 4}" text-anchor="end" font-size="11" fill="#59645e">${nf(v, casas(st))}${un === "%" ? "%" : ""}</text>`;
  anos.forEach((a) => { if (a % 10 === 5) g += `<text x="${X(a)}" y="${H - 8}" text-anchor="middle" font-size="11" fill="#59645e">${a}</text>`; });
  for (const x of series) g += `<polyline fill="none" stroke="${x.cor}" stroke-width="2.2" stroke-linejoin="round" points="${x.y.map((v, i) => `${X(anos[i])},${Y(v)}`).join(" ")}"/>`;
  for (const m of medias) g += `<line x1="${X(m.de)}" x2="${X(m.ate)}" y1="${Y(m.v)}" y2="${Y(m.v)}" stroke="${m.cor}" stroke-width="5" stroke-opacity=".35"/>`;
  anos.forEach((a, i) => { g += `<rect class="alvo" x="${X(a) - lw / 2}" y="${T}" width="${lw}" height="${H - T - B}" fill="transparent" data-dica="${a}: ${series.map((x) => (series.length > 1 ? x.nome + " " : "") + nf(x.y[i], Math.abs(x.y[i]) > 99 ? 0 : 1) + (un === "%" ? "%" : " " + un)).join(" · ")}"/>`; });
  return fig(t, s, W, H, g, legenda(series), W > 400 ? "largo" : "");
}
const GOTA = `<svg class="gota" viewBox="0 0 12 16" role="img" aria-label="atenção à fonte da chuva"><title>Atenção à fonte da chuva: veja a nota</title><path fill="${COR.agua}" d="M6 0C7 3.5 12 7 12 10.5a6 5.5 0 0 1-12 0C0 7 5 3.5 6 0z"/></svg>`;
function quadro(modo, { cor, t, s, nota = "", extra, per, ano, f, un, p: pv, anos }, dec) { // um indicador, por período ou por ano; tom escuro: 2015–2025; asterisco e negrito: p < 0,05
  const an = modo === "ano", y = an ? ano : per, r = an ? anos : dec, n = y.length, L = an ? 36 : 0, W = 250, H = 150, T = an ? 10 : 18, B = 20, ok = y.filter((v) => v !== null), a = Math.min(0, ...ok), b = Math.max(0, ...ok);
  const Y = (v) => T + ((H - T - B - (a < 0 && !an ? 14 : 0)) * (b - v)) / (b - a), w = (W - L) / n, X = (k) => L + w * k, folga = an ? w * 0.12 : 6;
  let g = "";
  if (an && un) { const st = passo((b - a) * 1.6); for (let v = Math.ceil(a / st) * st; v <= b; v += st) if (Math.abs(v) > 1e-9) g += `<line x1="${L}" x2="${W}" y1="${Y(v)}" y2="${Y(v)}" stroke="#e3e7e4"/><text x="${L - 4}" y="${Y(v) + 4}" text-anchor="end" font-size="11" fill="#59645e">${a < 0 ? sinal(v, casas(st)) : nf(v, casas(st))}</text>`; }
  y.forEach((v, k) => { const rot = an ? r[k] : `${r[k][0]}–${String(r[k][1]).slice(2)}`, novo = an ? r[k] >= 2015 : k === n - 1, m = X(k) + w / 2;
    const caixa = `x="${X(k) + folga}" y="${Y(Math.max(v, 0))}" width="${w - 2 * folga}" height="${Math.abs(Y(v) - Y(0))}"`;
    if (v !== null) g += `<rect ${caixa} fill="${cor}" fill-opacity="${novo ? 1 : 0.5}"/>`;
    if (an) { g += `<rect class="alvo" x="${X(k)}" y="${T}" width="${w}" height="${H - T - B}" fill="transparent" data-dica="${rot}: ${v === null ? "sem dado" : f(v, k)}"/>`; if (rot % 10 === 5) g += `<text x="${m}" y="${H - 5}" text-anchor="${rot === 2025 ? "end" : rot === 1985 ? "start" : "middle"}" font-size="11.5" fill="#59645e">${rot}</text>`; }
    else g += `<text x="${m}" y="${v === null ? Y(0) - 5 : v < 0 ? Y(v) + 14 : Y(v) - 5}" text-anchor="middle" font-size="${v === null ? 11.5 : 13}" font-weight="${v === null ? 400 : 600}" fill="${v === null ? "#59645e" : "#26302b"}">${v === null ? "sem dado" : f(v, k)}</text><text x="${m}" y="${H - 5}" text-anchor="middle" font-size="11.5" fill="#59645e">${rot}</text>`; });
  g += `<line x1="${L}" x2="${W}" y1="${Y(0)}" y2="${Y(0)}" stroke="#87918b"/>`;
  if (an) { const x = X(anos.indexOf(2015)); g += `<rect x="${x - 1}" y="2" width="${W - x}" height="${H - B}" rx="5" fill="none" stroke="#26302b" stroke-width="1.2" pointer-events="none"/>`; }
  return fig(t + nota, s, W, H, g, `<span class="p">${pv < 0.05 ? `<b style="color:${cor === COR.calor ? "#9a5b00" : cor}">${p(pv)}*</b>` : p(pv)}${extra ? `<strong style="color:${cor}">${extra[modo]}</strong>` : ""}</span>`);
}
function floresta(itens, t = "Relação de cada indicador com o fogo nas áreas úmidas") { // correlação com o fogo: ponto e IC de 95%; o primeiro em destaque
  const W = estreito ? 360 : 760, M = estreito ? 128 : 190, D = estreito ? 14 : 90, h = 34, T = 4, H = T + h * itens.length + 24, X = (v) => M + ((W - M - D) * (v + 1)) / 2;
  let g = [-1, -0.5, 0, 0.5, 1].map((v) => `<line x1="${X(v)}" x2="${X(v)}" y1="${T}" y2="${H - 22}" stroke="${v ? "#e3e7e4" : "#87918b"}"/><text x="${X(v)}" y="${H - 6}" text-anchor="middle" font-size="11.5" fill="#59645e">${v ? sinal(v) : "0"}</text>`).join("");
  itens.forEach((i, k) => { const y = T + h * k + h / 2, f = k ? 400 : 700;
    g += `<text x="${M - 12}" y="${y + 4}" text-anchor="end" font-size="${estreito ? 11 : 13}" font-weight="${f}" fill="#26302b">${i.nome}</text><line x1="${X(i.ic[0])}" x2="${X(i.ic[1])}" y1="${y}" y2="${y}" stroke="${i.cor}" stroke-width="${k ? 3 : 5}" stroke-opacity=".5"/><circle cx="${X(i.v)}" cy="${y}" r="${k ? 5.5 : 8}" fill="${i.cor}"/>${estreito ? "" : `<text x="${W - D + 14}" y="${y + 4}" font-size="13" font-weight="${f}" fill="#26302b">${sinal(i.v, 2)}</text>`}<rect class="alvo" x="0" y="${y - h / 2}" width="${W}" height="${h}" fill="transparent" data-dica="${i.nome}: ρ = ${sinal(i.v, 2)} (IC de 95%: ${sinal(i.ic[0], 2)} a ${sinal(i.ic[1], 2)}), ${p(i.p)}"/>`; });
  return fig(t, "correlação (ρ), de −1 a +1; linha: IC de 95%", W, H, g, "", "floresta");
}
function classes({ t, s, itens, cores }) { // barra: mediana da classe; ponto: cada ano; anos listados abaixo
  const W = estreito ? 360 : 900, H = estreito ? 230 : 280, L = 44, R = 10, T = 12, B = 30, w = (W - L - R) / itens.length, y1 = Math.max(...itens.flatMap((i) => i.v)) * 1.06, Y = (v) => H - B - ((H - T - B) * v) / y1, st = passo(y1);
  let g = "";
  for (let v = 0; v <= y1; v += st) g += `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" stroke="#e3e7e4"/><text x="${L - 6}" y="${Y(v) + 4}" text-anchor="end" font-size="11" fill="#59645e">${nf(v, 0)}%</text>`;
  itens.forEach((c, i) => { const x = L + w * i, n = c.v.length;
    g += `<rect x="${x + w * 0.12}" y="${Y(c.med)}" width="${w * 0.76}" height="${H - B - Y(c.med)}" fill="${cores[i]}"/><text x="${x + w / 2}" y="${H - 10}" text-anchor="middle" font-size="${estreito ? 10.5 : 13}" font-weight="600" fill="#26302b">${c.nome}</text>`;
    c.v.forEach((v, k) => { g += `<circle class="ponto" cx="${x + w * (0.2 + (0.6 * k) / Math.max(1, n - 1))}" cy="${Y(v)}" r="${estreito ? 3 : 4.5}" fill="#26302b" fill-opacity=".7" stroke="#fff" data-dica="${c.anos[k]}: ${nf(v)}%"/>`; }); });
  return fig(t, s, W, H, g, "", "largo") + `<dl class="anos">${itens.map((c) => `<div><dt>${c.nome}: mediana ${nf(c.med, 0)}%, ${c.v.length} anos</dt><dd>${c.anos.join(", ")}</dd></div>`).join("")}</dl>`;
}
const contorno = (M) => `<path d="${M.cerrado}" fill="none" stroke="#87918b" pointer-events="none"/><path d="${M.ti}" fill="none" stroke="#fff" stroke-width="5" stroke-opacity=".85" pointer-events="none"/><path d="${M.ti}" fill="none" stroke="#26302b" stroke-width="2" pointer-events="none"/>`;
function mapa(M, k, t, s) { // bacias coloridas pela mediana anual da parte queimada; k: 0 = 1985–1994, 1 = 2015–2025
  const cor = (v) => TONS[LIM.filter((l) => v >= l).length];
  return fig(t, s, M.W, M.H, M.bacias.map((b) => `<path class="ponto" d="${b.d}" fill="${b.v ? cor(b.v[k]) : "#eef0ee"}" stroke="#fff" stroke-width=".8" data-dica="${b.nome}: ${b.v ? `${nf(b.v[0], 0)}% ao ano em 1985–1994, ${nf(b.v[1], 0)}% em 2015–2025; ${nf(b.ha, 0)} mil ha de áreas úmidas` : `só ${nf(b.ha, 0)} mil ha de áreas úmidas`}"/>`).join("") + contorno(M));
}
const LIM = [5, 10, 20, 30], TONS = ["#fbe3df", "#f3b0a8", "#e37a73", "#cb3a3a", "#8f0d17"];
const secaoMapa = (M) => { const V = M.bacias.filter((b) => b.v), n = V.filter((b) => b.v[1] > b.v[0]).length, [x, y] = [...V].sort((p, q) => q.f[1] - p.f[1]), tot = M.bacias.reduce((s, b) => s + b.m, 0), ha = M.bacias.reduce((s, b) => s + b.ha, 0);
  return `<section id="mapa"><h2>O fogo nas áreas úmidas se concentra no Araguaia</h2><p class="sub">Duas bacias, ${x.nome} e Rio das ${y.nome}, têm ${nf((100 * (x.ha + y.ha)) / ha, 0)}% das áreas úmidas do Cerrado e ${nf((100 * (x.m + y.m)) / tot, 0)}% da área úmida queimada em 2015–2025. Na primeira, a parte que queima por ano passou de ${nf(x.v[0], 0)}% para ${nf(x.v[1], 0)}%; na segunda, de ${nf(y.v[0], 0)}% para ${nf(y.v[1], 0)}%. O aumento não é geral: ocorreu em ${n} das ${V.length} bacias coloridas.</p>
    <p class="leg faixa"><span><i style="background:${COR.ext}"></i>Áreas úmidas</span><span><i class="ti"></i>TI Parque do Araguaia</span><span>Queima por ano:</span>${TONS.map((c, i) => `<span><i style="background:${c}"></i>${i === 0 ? `até ${LIM[0]}%` : i === LIM.length ? `${LIM[i - 1]}% ou mais` : `${LIM[i - 1]}–${LIM[i]}%`}</span>`).join("")}<span><i style="background:#eef0ee"></i>menos de ${nf(M.corte, 0)} mil ha de áreas úmidas</span></p>
    <div class="mapas">${fig("Onde estão as áreas úmidas", "2025", M.W, M.H, `<path d="${M.cerrado}" fill="#f6f7f5"/><image href="umidas-local.png" width="${M.W}" height="${M.H}" preserveAspectRatio="none"/>` + contorno(M))}${mapa(M, 0, "Quanto delas queima por ano", "1985–1994, por bacia")}${mapa(M, 1, "Quanto delas queima por ano", "2015–2025, por bacia")}</div>
    <p class="nota">A cor vale para as áreas úmidas da bacia, não para a bacia inteira (mediana anual). Bacias de nível 3 da Divisão Hidrográfica Nacional (ANA), só a parte dentro do Cerrado; as coloridas reúnem ${nf(100 * M.cobre, 0)}% das áreas úmidas. Comparação descritiva, sem teste por bacia.</p></section>`; };
const bloco = (h, estado, sub, corpo, cls = "tres") => `<section><h2>${h}</h2>${estado}<p class="sub">${sub}</p><div class="${cls}">${corpo}</div></section>`;
const lista = (h, itens) => `<section class="metodo"><h2>${h}</h2><ul>${itens.map((i) => `<li>${i}</li>`).join("")}</ul></section>`;
const selo = (tipo, txt) => `<p class="selo ${tipo}">${txt}</p>`;
const estreito = innerWidth < 700;

function montar(D, M, E) { // ordem: painel por período ou ano, mapa, indicador do clima, dias sem chuva e anos secos, manejo
  const a = D.anos, F = D.chuva, Q = D.anom, S = D.secos, A = D.unidades.ara, TA = A.mha, TV = A.viz, G = D.tri, H = D.periodos;
  const per = (m) => [{ de: 2004, ate: 2013, v: m.antes, cor: "#26302b" }, { de: 2015, ate: 2025, v: m.depois, cor: "#26302b" }];
  const nm = { chuva: "Chuva", dias: "Dias sem chuva", temp: "Temperatura média", tmax: "Temperatura máxima", calor: "Dias de onda de calor" };
  $("mensagem").textContent = "As áreas úmidas queimam mais nos anos com mais dias sem chuva";
  const R = [
    `As áreas úmidas ocupam ${nf(H.terr, 0)}% do Cerrado, mas concentraram <b>${nf(H.part[3], 0)}% da área queimada</b> em 2015–2025. Eram ${nf(H.part[0], 0)}% em 1985–1994.`,
    `O número de <b>dias sem chuva</b> é o indicador do clima que melhor acompanha o fogo nas áreas úmidas (ρ = ${nf(G.ind.dias.rho, 2)}).`,
    `Nos <b>anos secos</b>, os de mais dias sem chuva, queimaram <b>${nf(S.fogo[1], 0)}%</b> das áreas úmidas, contra ${nf(S.fogo[0], 0)}% nos demais.`];
  if (M) { const [x, y] = [...M.bacias].filter((b) => b.v).sort((p, q) => q.f[1] - p.f[1]); R.splice(1, 0, `<b>${nf((100 * (x.m + y.m)) / M.bacias.reduce((s, b) => s + b.m, 0), 0)}%</b> da área úmida queimada em 2015–2025 está em duas bacias, Médio Araguaia e Rio das Mortes.`); }
  const C = [
    `<b>${S.periodos[3][0]} dos ${S.anos.length} anos secos</b> desde 1998 ocorreram de 2015 em diante, mas os satélites da chuva mudaram em 2014.`,
    `Com manejo do fogo na TI Parque do Araguaia, o fogo de maio a julho subiu de ${nf(TA.cedo[0], 0)} para ${nf(TA.cedo[1], 0)} mil ha por ano.`];
  $("lide").innerHTML = `<ul>${R.map((x) => `<li>${x}</li>`).join("")}</ul><p>Com ressalva:</p><ul>${C.map((x) => `<li>${x}</li>`).join("")}</ul>`;
  $("conteudo").innerHTML =
      `<section id="painel"><h2>O que mudou nas áreas úmidas desde 1985</h2><div class="barra"><div class="modos" role="group" aria-label="Ver os gráficos"><button type="button" data-modo="per" aria-pressed="true">Por período</button><button type="button" data-modo="ano" aria-pressed="false">Por ano</button></div>
      <p class="leg">${[["Extensão", COR.ext], ["Fogo", COR.fogo], ["Água", COR.agua], ["Calor", COR.calor]].map(([n, c]) => `<span><i style="background:${c}"></i>${n}</span>`).join("")}<span>Tom escuro: 2015–2025</span><span><b>*</b> tendência significativa (p &lt; 0,05)</span></p></div>
      <div class="mini" id="quadros"></div>
      <p class="nota">Por período: medianas anuais; em anos secos, contagem. O teste (p) usa sempre a série ano a ano. Dias sem chuva só existem desde 1998, então 1995–04 cobre 1998–2004. Ano seco: um dos ${S.anos.length} anos com mais dias sem chuva (${nf(S.limite, 0)} ou mais). Média de referência: 1991–2020 (${nf(Q.temp.ref)} °C e ${nf(Q.chuva.ref, 0)} mm).</p>
      <p class="nota">A parte do fogo que ocorre em áreas úmidas subiu em toda a série, mas não de forma conclusiva só de 1998 em diante (${p(H.part98)}).<br>${GOTA} Atenção à fonte da chuva. Ela muda em 1998 e, só de 1998 em diante, a queda da chuva não é conclusiva (${p(F.mk98.p)}). Em 2014 mudam os satélites da chuva (TRMM para GPM), e a <a href="https://gpm.nasa.gov/sites/default/files/2024-12/IMERG_V07_ReleaseNotes_241126.pdf">NASA avisa</a> que a frequência de chuva detectada difere entre as duas fases. Dentro de cada uma, o aumento dos dias sem chuva não é conclusivo (${p(S.quebra[0].p)} e ${p(S.quebra[1].p)}), mas a relação com o fogo aparece nas duas (ρ = ${nf(S.rho_quebra[0][0], 2)} e ${nf(S.rho_quebra[1][0], 2)}).</p></section>`
    + (M ? secaoMapa(M) : "")
    + `<section><h2>Qual indicador do clima acompanha melhor o fogo nas áreas úmidas</h2><p class="selo sim">${nm[G.melhor]}: relação mais forte entre os cinco</p><p class="sub">Cinco indicadores do MapBiomas Atmosfera, todos nas áreas úmidas e nos mesmos anos (1998–2025), comparados com a parte queimada em cada ano, sem as tendências. Quanto mais longe do zero, mais forte a relação. A chuva fica do lado negativo porque chove menos nos anos de mais fogo.</p>${floresta(Object.keys(G.ind).sort((x, y) => Math.abs(G.ind[y].rho) - Math.abs(G.ind[x].rho)).map((k) => ({ nome: nm[k], v: G.ind[k].rho, ic: G.ind[k].ic, p: G.ind[k].p, cor: ["temp", "tmax", "calor"].includes(k) ? COR.calor : COR.agua })))}<details><summary>Ver os testes</summary><p class="sub">p corrigido por Holm. Previsão: parte da variação explicada em anos deixados de fora do ajuste. Última coluna: se o indicador ainda explica o fogo quando entra junto com ${nm[G.melhor].toLowerCase()}. É uma triagem exploratória, feita com os mesmos anos das análises abaixo.</p><div class="rolagem"><table><thead><tr><th>Indicador</th><th>ρ<small>IC de 95%</small></th><th>p</th><th>Previsão</th><th>Junto com ${nm[G.melhor].toLowerCase()}</th></tr></thead><tbody>${Object.keys(G.ind).sort((x, y) => Math.abs(G.ind[y].rho) - Math.abs(G.ind[x].rho)).map((k) => { const o = G.ind[k]; return `<tr><td>${nm[k]}</td><td>${sinal(o.rho, 2)}<small>${sinal(o.ic[0], 2)} a ${sinal(o.ic[1], 2)}</small></td><td>${p(o.p)}</td><td>${o.r2_fora > 0 ? nf(100 * o.r2_fora, 0) + "%" : "nenhuma"}</td><td>${o.com_melhor ? (o.com_melhor[0] < 0.05 ? "mantém efeito" : "perde o efeito") + `<small>${p(o.com_melhor[0])}</small>` : "–"}</td></tr>`; }).join("")}</tbody></table></div></details></section>`
    + bloco("Mais dias sem chuva, mais fogo", selo("sim", `Significativo (ρ sem tendência = ${sinal(G.ind.dias.rho, 2)}, ${p(G.ind.dias.p)} após Holm)`), `Descontadas as tendências, dez dias sem chuva a mais no ano correspondem a ${nf(S.por10, 0)}% mais fogo por hectare de área úmida (IC de 95%: ${nf(S.ic[0], 0)} a ${nf(S.ic[1], 0)}%). <b>Ano seco</b> é o que está no terço dos anos com mais dias sem chuva de 1998 a 2025: ${nf(S.limite, 0)} dias ou mais (${S.anos.join(", ")}). Nos anos secos queimaram ${nf(S.fogo[1], 0)}% das áreas úmidas, contra ${nf(S.fogo[0], 0)}% nos demais (medianas, ${p(S.p_fogo)}). Como o indicador foi escolhido com os mesmos anos, essa diferença não é uma confirmação independente.`,
      classes({ t: "Áreas úmidas queimadas por número de dias sem chuva no ano", s: "% da classe; quatro grupos de sete anos; barra: mediana; ponto: cada ano", cores: ["#f1e3b8", "#f0b75a", "#dd8038", "#9a3b1f"], itens: D.dias.classes.map((c, k, t) => ({ nome: `${k && Math.round(c.de) === Math.round(t[k - 1].ate) ? nf(Math.round(c.de) + 1, 0) : nf(c.de, 0)}–${nf(c.ate, 0)}${estreito ? "" : " dias"}`, med: c.med, anos: c.anos, v: c.anos.map((y) => D.umi[a.indexOf(y)]) })) }), "")
    + (E ? `<section><h2>Até maio já há um sinal do fogo do ano, mas fraco</h2>${selo("sim", `Significativo nas três janelas (${p(E.areas_umidas.maio.p_holm)} ou menos após Holm)`)}<p class="sub">Testamos se os dias sem chuva acumulados desde janeiro acompanham a parte das áreas úmidas queimada no ano inteiro (1998–2025). Até maio, antes do auge do fogo, a relação já aparece. Mas ela explica só ${nf(100 * E.areas_umidas.maio.r2_fora, 0)}% da variação em anos deixados de fora, contra ${nf(100 * G.ind.dias.r2_fora, 0)}% do ano inteiro. Serve de alerta, não de previsão. O mês que mais pesa é setembro (ρ = ${nf(E.set, 2)}).</p>
      ${floresta([["Ano inteiro", E.anual], ["Janeiro a julho", E.areas_umidas.julho], ["Janeiro a junho", E.areas_umidas.junho], ["Janeiro a maio", E.areas_umidas.maio]].map(([nome, o]) => ({ nome, v: o.rho, ic: o.ic, p: o.p, cor: COR.agua })), "Relação dos dias sem chuva acumulados com o fogo do ano")}
      <p class="nota">Média de ${E.n_pontos} dos 300 pontos nas áreas úmidas. Na TI Parque do Araguaia, com o fogo de agosto a outubro, o sinal até maio não é significativo (${p(E.ti_ago_out.maio.p)}). A API não informa o fogo mensal só das áreas úmidas.</p></section>` : "")
    + bloco("Com manejo do fogo na TI Parque do Araguaia, o fogo cedo aumentou, mas o fogo tardio não caiu", selo("quase", `Indício: uma área, comparação antes e depois`), `A TI reúne ${nf(A.parte_cerrado, 0)}% das áreas úmidas do Cerrado e tem Manejo Integrado do Fogo <a href="https://dataserver-coids.inpe.br/queimadas/queimadas/Publicacoes-Impacto/material3os/2016_Falleiro_etal_ManejoFogoTerrasIndigenas_BB_DE3os.pdf">desde 2015</a>. A época se refere à TI inteira, onde ${nf(A.fogo_umido, 0)}% do fogo ocorre em área úmida.`,
      linhas({ t: "Área queimada na TI, por época", s: "mil hectares por ano; traço: médias de 2004–2013 e 2015–2025", anos: a, series: [{ nome: "Agosto a outubro", cor: COR.fogo, y: TA.serie.tarde }, { nome: "Maio a julho", cor: COR.fogo2, y: TA.serie.cedo }], un: "mil ha", medias: [...per({ antes: TA.tarde[0], depois: TA.tarde[1] }), ...per({ antes: TA.cedo[0], depois: TA.cedo[1] })], W: estreito ? 360 : 900, H: estreito ? 230 : 280 }), "")
    + `<section><div class="mini quatro">${[["TI Parque do Araguaia, maio a julho", TA.cedo], ["TI Parque do Araguaia, agosto a outubro", TA.tarde], ["PN do Araguaia, vizinho, maio a julho", TV.cedo], ["PN do Araguaia, vizinho, agosto a outubro", TV.tarde]].map(([t, m]) => quadro("per", { cor: COR.fogo, t, s: "mil hectares por ano, média", per: m.slice(0, 2), f: (x) => nf(x, 0), p: m[2] }, [[2004, 2013], [2015, 2025]])).join("")}</div>
      <p class="nota">O PN do Araguaia não serve como área sem manejo: tem <a href="https://www.gov.br/icmbio/pt-br/assuntos/noticias/ultimas-noticias/instituto-chico-mendes-e-ibama-iniciam-prevencao-de-incendios-ao-parque-nacional-do-araguaia-e-terra-indigena-inawebohona">queimas prescritas</a>, com ano de início não confirmado. Nas outras áreas com MIF documentado, as áreas úmidas respondem por no máximo ${nf(A.outras_max, 0)}% do fogo, e a época não pode ser atribuída a elas.</p></section>`
    + lista("Limites", [
      "<b>Associação não é causa.</b> No manejo do fogo, é uma só área, sem controle equivalente, e a época do fogo se refere à TI inteira.",
      `<b>O aumento dos dias sem chuva precisa de confirmação com estações,</b> por causa da troca de satélites em 2014.`,
      "<b>A relação com a seca não é exclusiva das áreas úmidas.</b> As outras vegetações nativas também queimam mais em anos com menos chuva."])
    + lista("Dados e método", [
      '<b>Fogo e cobertura:</b> MapBiomas Fogo, Coleção 5.1, e Cobertura e Uso da Terra, Coleção 11, classe 11, bioma Cerrado, via API da Plataforma MapBiomas. <span id="api">Conferindo com a API…</span>',
      `<b>Clima:</b> <a href="https://brasil.mapbiomas.org/wp-content/uploads/sites/3/2026/12/ATBD_MAPBIOMAS_ATMOSFERA_COLECAO_2_2026.pdf">MapBiomas Atmosfera, Coleção 2</a>, valores anuais de janeiro a dezembro em ${D.amostra.umidas.dias} pontos sorteados dentro das áreas úmidas, em proporção à área média de 1985, 2005 e 2025. Os pontos são os mesmos em todos os anos. O pixel tem cerca de 11 km, então é o clima do entorno das áreas úmidas. Dia sem chuva: 0 mm.${D.confere ? ` Conferência com o cruzamento da própria plataforma, usando as áreas úmidas de 2024: correlação de ${nf(D.confere.chuva, 2)} na chuva, ${nf(D.confere.temp, 2)} na temperatura e ${nf(D.confere.dias, 2)} nos dias sem chuva.` : ""}`,
      "<b>Testes:</b> Mann-Whitney entre grupos de anos; regressão do logaritmo da proporção queimada nos dias sem chuva e Spearman, sem as tendências; frequência de anos secos por permutação bilateral; tendência por Mann-Kendall com bootstrap AR(1); Holm nas quatro vegetações nativas e nos cinco indicadores do clima. Foram mais de 20 testes; El Niño e La Niña não deram resultado conclusivo."]);
  const vazio = Array(13).fill(null), t98 = (y) => [...vazio, ...y], N = D.anual;
  const Is = [ // t: o que é; s: unidade
    { cor: COR.ext, t: "Extensão das áreas úmidas", s: "milhões de hectares", extra: { per: `${sinal(100 * (H.ext[3] / H.ext[0] - 1), 0)}% de 1985–94 a 2015–25`, ano: `${sinal(100 * (D.ext.at(-1) / D.ext[0] - 1), 0)}% de 1985 a 2025` }, per: H.ext, ano: D.ext, f: (x) => nf(x), un: 1, p: H.p_ext },
    { cor: COR.fogo, t: "Fogo do Cerrado que ocorre em áreas úmidas", s: "% de toda a área queimada no bioma", per: H.part, ano: N.part, f: (x) => nf(x) + "%", un: 1, p: H.p_part },
    { cor: COR.fogo, t: "Quanto das áreas úmidas queimou", s: "% das áreas úmidas, por ano", per: H.prop, ano: D.umi, f: (x) => nf(x) + "%", un: 1, p: D.p_holm },
    { cor: COR.fogo, t: "Área úmida queimada", s: "milhões de hectares por ano", per: H.mha, ano: N.mha, f: (x) => nf(x, 2), un: 1, p: H.p_mha },
    { cor: COR.agua, t: "Dias sem chuva", nota: GOTA, s: "dias por ano, desde 1998", per: H.dias98, ano: t98(D.dias.y), f: (x) => nf(x, 0), un: 1, p: D.dias.mk.p },
    { cor: COR.agua, t: "Anos secos", nota: GOTA, s: `anos com ${nf(S.limite, 0)} dias sem chuva ou mais`, per: S.periodos.map((x) => x && x[0] / x[1]), ano: t98(S.seco.map(Number)), f: (x, k) => (modo === "ano" ? (x ? "ano seco" : "não foi ano seco") : S.periodos[k].join(" de ")), un: 0, p: S.p_freq },
    { cor: COR.agua, t: "Chuva no ano", nota: GOTA, s: "mm acima ou abaixo da média", per: H.chuva.map((x) => x - Q.chuva.ref), ano: Q.chuva.y, f: (x) => sinal(x, 0), un: 1, p: F.mk.p },
    { cor: COR.calor, t: "Dias de onda de calor", s: "dias por ano", per: H.calor, ano: N.calor, f: (x) => nf(x, 0), un: 1, p: H.p_calor },
    { cor: COR.calor, t: "Temperatura média do ano", s: "°C acima ou abaixo da média", per: H.temp.map((x) => x - Q.temp.ref), ano: Q.temp.y, f: (x) => sinal(x), un: 1, p: Q.temp.mk.p }];
  let modo = "per";
  const pintar = () => { $("quadros").className = `mini ${modo}`; $("quadros").innerHTML = Is.map((i) => quadro(modo, { ...i, anos: a }, D.decadas)).join(""); document.querySelectorAll("[data-modo]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.modo === modo)); };
  document.querySelectorAll("[data-modo]").forEach((b) => b.addEventListener("click", () => { modo = b.dataset.modo; pintar(); }));
  pintar();
}
async function conferir(D) { // compara a série salva com a resposta atual da Plataforma
  const e = $("api");
  try {
    const L = await carregarDaApi([11, 4, 3, 12]), y = L.anos.map((x, i) => (100 * L.fogo[11][i]) / L.cob[11][i]), dif = Math.max(...D.anos.map((x, i) => Math.abs(D.umi[i] - (y[L.anos.indexOf(x)] ?? Infinity))));
    e.textContent = dif < 0.05 ? `Série salva em ${D.gerado}, igual à da API (Coleção ${L.colecao}) em ${new Date().toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}.` : `Atenção: a API já entrega valores diferentes da série salva em ${D.gerado}. A análise precisa ser refeita.`;
  } catch (x) { console.warn(x); e.textContent = `Série salva em ${D.gerado}; a API não respondeu agora.`; }
}
(async () => {
  try { const [D, M, N] = await Promise.all(["umidas", "mapa", "antecipa"].map(async (n) => { const x = await fetch(`data/${n}.json`); return x.ok ? x.json() : null; })); montar(D, M, N); conferir(D); }
  catch (e) { console.error(e); $("lide").textContent = "Não foi possível carregar os dados desta página. Recarregue para tentar de novo."; }
})();
const dica = $("dica");
document.addEventListener("pointermove", (e) => {
  const t = e.target.closest?.("[data-dica]"); dica.hidden = !t; if (!t) return;
  dica.textContent = t.dataset.dica; dica.style.left = `${Math.max(8, Math.min(e.clientX + 12, innerWidth - dica.offsetWidth - 8))}px`; dica.style.top = `${e.clientY - 40}px`;
});
