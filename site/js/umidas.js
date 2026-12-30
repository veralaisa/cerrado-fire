/* Página das áreas úmidas: lê data/umidas.json (gerado por analise/analisar.py) e confere o fogo com a API ao vivo.
   Nenhum número é digitado no texto. */
const $ = (id) => document.getElementById(id);
const nf = (v, d = 1) => v.toLocaleString("pt-BR", { minimumFractionDigits: d, maximumFractionDigits: d });
const sinal = (v, d = 1) => (v < 0 ? "−" : "+") + nf(Math.abs(v), d);
const p = (x) => (x < 0.001 ? "p < 0,001" : `p = ${nf(x, x < 0.01 ? 3 : 2)}`);
const FONTE = 'font-family="Montserrat, Segoe UI, sans-serif"', COR = { a: "#9a3b1f", b: "#2a78b8", c: "#87918b", sav: "#4f9e47", umi: "#3f8486" };
const passo = (d) => { const b = 10 ** Math.floor(Math.log10(d / 4)); return [1, 2, 2.5, 5, 10].map((m) => m * b).find((s) => d / s <= 5); };
const casas = (s) => (Number.isInteger(s) ? 0 : s < 0.1 ? 2 : 1);
const fig = (t, s, W, H, g, leg = "", c = "") => `<figure class="${c}"><figcaption>${t}<span>${s}</span>${leg}</figcaption><svg viewBox="0 0 ${W} ${H}" ${FONTE} role="img" aria-label="${t}. ${s}">${g}</svg></figure>`;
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
function barras({ t, s, itens, un = "%", M = 150 }) { // itens: {nome, v, ic, cor}
  const W = 340, h = 34, T = 6, H = T + h * itens.length + 26, vs = itens.flatMap((i) => [i.v, ...(i.ic || [])]), a = Math.min(0, ...vs), b = Math.max(0, ...vs) * 1.12, X = (v) => M + ((W - M - 14) * (v - a)) / (b - a), st = passo(b - a);
  let g = "";
  for (let v = Math.ceil(a / st) * st; v <= b; v += st) g += `<line x1="${X(v)}" x2="${X(v)}" y1="${T}" y2="${H - 24}" stroke="${v ? "#e3e7e4" : "#87918b"}"/><text x="${X(v)}" y="${H - 8}" text-anchor="middle" font-size="11" fill="#59645e">${nf(v || 0, casas(st))}</text>`;
  itens.forEach((i, k) => { const y = T + h * k + 7;
    g += `<text x="${M - 8}" y="${y + 14}" text-anchor="end" font-size="11.5" fill="#26302b">${i.nome}</text><rect x="${X(Math.min(0, i.v))}" y="${y}" width="${Math.max(1, Math.abs(X(i.v) - X(0)))}" height="20" fill="${i.cor}"/>`;
    if (i.ic) g += `<line x1="${X(i.ic[0])}" x2="${X(i.ic[1])}" y1="${y + 10}" y2="${y + 10}" stroke="#26302b" stroke-width="1.6"/>`;
    else g += `<text x="${X(i.v) - 5}" y="${y + 14}" text-anchor="end" font-size="11.5" font-weight="700" fill="#fff">${nf(i.v)}</text>`;
    g += `<rect class="alvo" x="0" y="${y - 6}" width="${W}" height="${h}" fill="transparent" data-dica="${i.nome}: ${nf(i.v)}${un}${i.ic ? ` (IC 95%: ${nf(i.ic[0])} a ${nf(i.ic[1])})` : ""}"/>`; });
  return fig(t, s, W, H, g);
}
function colunas({ t, s, anos, y, seco, un, W = 900, H = 260 }) { // uma coluna por ano; anos secos em destaque
  const L = 48, R = 12, T = 12, B = 26, max = Math.max(...y) * 1.05, X = (i) => L + ((W - L - R) * i) / anos.length, w = (W - L - R) / anos.length, Y = (v) => H - B - ((H - T - B) * v) / max, st = passo(max);
  let g = "";
  for (let v = 0; v <= max; v += st) g += `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" stroke="#e3e7e4"/><text x="${L - 6}" y="${Y(v) + 4}" text-anchor="end" font-size="11" fill="#59645e">${nf(v, 0)}${un === "%" ? "%" : ""}</text>`;
  y.forEach((v, i) => { g += `<rect class="ponto" x="${X(i) + w * 0.12}" y="${Y(v)}" width="${w * 0.76}" height="${H - B - Y(v)}" fill="${seco[i] ? COR.a : "#a9c6de"}" data-dica="${anos[i]}: ${nf(v, un === "%" ? 1 : 0)}${un === "%" ? "%" : " " + un}${seco[i] ? " (ano seco)" : ""}"/>`; if (anos[i] % 10 === 5) g += `<text x="${X(i) + w / 2}" y="${H - 8}" text-anchor="middle" font-size="11" fill="#59645e">${anos[i]}</text>`; });
  return fig(t, s, W, H, g, legenda([{ nome: "Ano seco", cor: COR.a }, { nome: "Demais anos", cor: "#a9c6de" }]), "largo");
}
function anomalias({ t, s, anos, y, un, d, neg, pos, limite, desde, W = 900, H = 230 }) { // desvio da média; caixa marca os anos recentes
  const L = 48, R = 12, T = 14, B = 26, m = Math.max(...y.map(Math.abs)) * 1.12, w = (W - L - R) / anos.length, X = (i) => L + w * i, Y = (v) => T + ((H - T - B) * (m - v)) / (2 * m), st = passo(2 * m), k = anos.indexOf(desde);
  let g = "";
  for (let v = Math.ceil(-m / st) * st; v <= m; v += st) g += `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" stroke="${Math.abs(v) < 1e-9 ? "#87918b" : "#e3e7e4"}"/><text x="${L - 6}" y="${Y(v) + 4}" text-anchor="end" font-size="11" fill="#59645e">${Math.abs(v) < 1e-9 ? "0" : sinal(v, casas(st))}</text>`;
  y.forEach((v, i) => { g += `<rect class="ponto" x="${X(i) + w * 0.12}" y="${Y(Math.max(v, 0))}" width="${w * 0.76}" height="${Math.max(1, Math.abs(Y(v) - Y(0)))}" fill="${v < 0 ? neg.cor : pos.cor}" data-dica="${anos[i]}: ${sinal(v, d)} ${un}${limite && v <= limite ? " (ano seco)" : ""}"/>`; if (anos[i] % 10 === 5) g += `<text x="${X(i) + w / 2}" y="${H - 8}" text-anchor="middle" font-size="11" fill="#59645e">${anos[i]}</text>`; });
  if (limite) g += `<line x1="${L}" x2="${W - R}" y1="${Y(limite)}" y2="${Y(limite)}" stroke="#26302b" stroke-dasharray="5 4"/>`;
  if (desde) g += `<rect x="${X(k) - 1}" y="${T - 8}" width="${W - R - X(k) + 5}" height="${H - T - B + 14}" rx="7" fill="none" stroke="#26302b" stroke-width="1.4" pointer-events="none"/>`;
  return fig(t, s, W, H, g, legenda([neg, pos]), "largo");
}
function periodos(dec, cor, t, y, f, pv) { // quatro barras, uma por período; cinza quando o teste anual não é conclusivo
  const W = 250, Hh = 150, T = 18, B = 20, a = Math.min(0, ...y), b = Math.max(0, ...y), Y = (v) => T + ((Hh - T - B - (a < 0 ? 14 : 0)) * (b - v)) / (b - a), w = W / 4, c = pv < 0.05 ? cor : "#a3aca6";
  const g = `<line x1="0" x2="${W}" y1="${Y(0)}" y2="${Y(0)}" stroke="#87918b"/>` + y.map((v, k) => `<rect x="${w * k + 6}" y="${Y(Math.max(v, 0))}" width="${w - 12}" height="${Math.abs(Y(v) - Y(0))}" fill="${c}" fill-opacity="${k === 3 ? 1 : 0.55}"/><text x="${w * (k + 0.5)}" y="${v < 0 ? Y(v) + 14 : Y(v) - 5}" text-anchor="middle" font-size="13" font-weight="600" fill="#26302b">${f(v, k)}</text><text x="${w * (k + 0.5)}" y="${Hh - 5}" text-anchor="middle" font-size="11.5" fill="#59645e">${dec[k][0]}–${String(dec[k][1]).slice(2)}</text>`).join("");
  return fig(t, `${p(pv)}${pv < 0.05 ? "" : ", não conclusivo"}`, W, Hh, g);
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
const bloco = (h, estado, sub, corpo, cls = "tres") => `<section><h2>${h}</h2>${estado}<p class="sub">${sub}</p><div class="${cls}">${corpo}</div></section>`;
const lista = (h, itens) => `<section class="metodo"><h2>${h}</h2><ul>${itens.map((i) => `<li>${i}</li>`).join("")}</ul></section>`;
const selo = (tipo, txt) => `<p class="selo ${tipo}">${txt}</p>`;
const estreito = innerWidth < 700, LARG = estreito ? { W: 360, H: 230 } : {}, PAINEL = estreito ? { W: 360, H: 170 } : { H: 180 };

function montar(D) {
  const a = D.anos, F = D.chuva, Q = D.anom, S = F.secos, r = F.rel.s85, d = S.decadas, A = D.unidades.ara, TA = A.mha, TV = A.viz, G = D.tri;
  const per = (m) => [{ de: 2004, ate: 2013, v: m.antes, cor: "#26302b" }, { de: 2015, ate: 2025, v: m.depois, cor: "#26302b" }];
  const V = D.evol, H = D.periodos, K = D.sq, P = D.part;
  $("mensagem").textContent = "As áreas úmidas queimam mais nos anos secos, e os anos secos ficaram mais comuns";
  $("lide").textContent = `As áreas úmidas são ${nf(P.terr[1], 0)}% do Cerrado e concentram ${nf(P.med.umi[1], 0)}% do fogo. Em anos secos, queimam ${nf(S.fogo[1], 0)}% delas, contra ${nf(S.fogo[0], 0)}% nos demais. Os anos ao mesmo tempo secos e quentes foram de ${K.decadas[0] || "nenhum"} em 1985–1994 para ${K.decadas[3]} em 2015–2025.`;
  const parte = (h, t) => `<section class="parte"><h2>${h}</h2><p class="sub">${t}</p></section>`;
  const nm = { chuva: "Chuva", dias: "Dias sem chuva", temp: "Temperatura média", tmax: "Temperatura máxima", calor: "Dias de onda de calor" };
  const DC = V.dec, tx = (o) => `${sinal(o.v, 0)}% (IC de 95%: ${sinal(o.ic[0], 0)} a ${sinal(o.ic[1], 0)}%)`;
  $("conteudo").innerHTML =
    parte("Resultados mais fortes", "Fogo e clima só das áreas úmidas: campos alagados e áreas pantanosas do Cerrado.")
    + `<section><h2>As áreas úmidas, período a período</h2><p class="sub">Medianas anuais; anos secos e quentes são contagens. O último período tem 11 anos. Cada gráfico tem sua escala. O teste (p) usa a série ano a ano, porque quatro períodos são poucos pontos. Em cinza, mudança não conclusiva.</p>
      <h3>Fogo e extensão</h3><div class="mini">${[["Parte de todo o fogo do Cerrado", H.part, (x) => `${nf(x)}%`, P.p.umi], ["Parte das áreas úmidas que queimou", H.prop, (x) => `${nf(x)}%`, D.p_holm], ["Área queimada por ano, Mha", H.mha, (x) => nf(x, 2), P.p_mha], ["Extensão das áreas úmidas, Mha", H.ext, (x) => nf(x), V.p_ext]].map((x) => periodos(D.decadas, COR.a, ...x)).join("")}</div>
      <h3>Clima nas áreas úmidas</h3><div class="mini">${[["Dias de onda de calor por ano", H.calor, (x) => nf(x, 0), H.p_calor], ["Anos secos e quentes*", H.sq, (x, k) => `${x} de ${H.n[k]}`, K.p_freq], ["Temperatura, °C acima ou abaixo da média", H.temp.map((x) => x - Q.temp.ref), (x) => sinal(x), Q.temp.mk.p], ["Chuva no ano, mm*", H.chuva, (x) => nf(x, 0), F.mk.p], ["Anos secos*", H.secos, (x, k) => `${x} de ${H.n[k]}`, S.p_freq]].map((x) => periodos(D.decadas, COR.b, ...x)).join("")}</div>
      <p class="nota">* A fonte da chuva muda em 1998, dentro do segundo período. Só de 1998 em diante, nem a queda da chuva (${p(F.mk98.p)}) nem o aumento dos anos secos (${p(S.p_freq98)}) são conclusivos. Temperatura: média de 1991–2020, ${nf(Q.temp.ref)} °C.</p></section>`
    + bloco(`${nf(P.terr[1], 0)}% do Cerrado, ${nf(P.med.umi[1], 0)}% do fogo`, selo("sim", `Aumento significativo (${p(P.p.umi)} após Holm; ${p(P.p93.umi)} com a série a partir de 1993)`), `A participação das áreas úmidas na área queimada passou de ${nf(P.med.umi[0], 0)}% em 1985–1994 para ${nf(P.med.umi[1], 0)}% em 2015–2025 (medianas). Hoje é cerca de ${nf(V.idx_med[1], 0)} vezes o que seria esperado pelo tamanho delas. A mudança parece mais um degrau em torno de ${V.degrau} (${p(V.p_degrau)}) do que um aumento contínuo: antes e depois dele não há tendência conclusiva.`,
      linhas({ t: "Parte de todo o fogo do Cerrado que ocorre em áreas úmidas", s: "% da área queimada no ano; traço: medianas de 1985–1994 e 2015–2025", anos: a, series: [{ nome: "Na área queimada", cor: COR.a, y: P.umi }], medias: [{ de: 1985, ate: 1994, v: P.med.umi[0], cor: "#26302b" }, { de: 2015, ate: 2025, v: P.med.umi[1], cor: "#26302b" }], W: estreito ? 360 : 900, H: estreito ? 230 : 280 }), "")
    + `<section><div class="tres">${barras({ t: "Por que a participação subiu", s: "Efeito de cada parte na razão entre o fogo nas áreas úmidas e no resto do Cerrado, 1985–1994 a 2015–2025 (%); traço: IC de 95%", M: 150, itens: [["Mais fogo por hectare", "prop", COR.a], ["Menos fogo no resto", "resto", COR.c], ["Perda de extensão", "ext", COR.umi]].map(([n, k, cor]) => ({ nome: n, v: DC[k].v, ic: DC[k].ic, cor })) })}
      <div><p class="sub">A área queimada nas áreas úmidas foi de ${nf(P.mha.umi[0])} para ${nf(P.mha.umi[1])} Mha por ano (medianas). Três partes explicam a mudança:</p><ul class="sub"><li>mais fogo por hectare de área úmida: ${tx(DC.prop)}</li><li>menos fogo no resto do Cerrado: ${tx(DC.resto)}</li><li>perda de extensão das áreas úmidas: ${tx(DC.ext)}</li></ul><p class="sub">Ressalva: o intervalo compara dois períodos e trata os anos como independentes. No teste de tendência ano a ano, o aumento da proporção queimada não é conclusivo (${p(D.p_holm)} após Holm).</p><p class="sub">Onde: a TI Parque do Araguaia respondia por ${nf(A.fatia[0], 0)}% do fogo em áreas úmidas do Cerrado em 1985–1994 e por ${nf(A.fatia[1], 0)}% em 2015–2025.</p></div></div></section>`
    + `<section><h2>Qual indicador do clima acompanha melhor o fogo nas áreas úmidas</h2><p class="selo sim">${nm[G.melhor]}: relação mais forte entre os cinco</p><p class="sub">Primeiro passo da análise: cinco indicadores do MapBiomas Atmosfera, todos nas áreas úmidas e nos mesmos anos (1998–2025), comparados com a proporção queimada sem as tendências. p corrigido por Holm. Previsão: parte da variação explicada em anos deixados de fora do ajuste. É uma triagem exploratória, feita com os mesmos anos das análises abaixo.</p><div class="rolagem"><table><thead><tr><th>Indicador</th><th>ρ<small>IC de 95%</small></th><th>p</th><th>Previsão</th><th>Junto com ${nm[G.melhor].toLowerCase()}</th></tr></thead><tbody>${Object.keys(G.ind).sort((x, y) => Math.abs(G.ind[y].rho) - Math.abs(G.ind[x].rho)).map((k) => { const o = G.ind[k]; return `<tr><td>${nm[k]}</td><td>${sinal(o.rho, 2)}<small>${sinal(o.ic[0], 2)} a ${sinal(o.ic[1], 2)}</small></td><td>${p(o.p)}</td><td>${o.r2_fora > 0 ? nf(100 * o.r2_fora, 0) + "%" : "nenhuma"}</td><td>${o.com_melhor ? (o.com_melhor[0] < 0.05 ? "mantém efeito" : "perde o efeito") + `<small>${p(o.com_melhor[0])}</small>` : "–"}</td></tr>`; }).join("")}</tbody></table></div></section>`
    + bloco("Mais dias sem chuva, mais fogo", selo("sim", `Significativo (ρ sem tendência = ${sinal(G.ind.dias.rho, 2)}, ${p(G.ind.dias.p)} após Holm)`), `De 1998 a 2025, as áreas úmidas ganharam ${nf(D.dias.mk.sen * 10, 0)} dias sem chuva por década (${p(D.dias.mk.p)}): de ${nf(D.dias.med[0], 0)} dias por ano em 1998–2007 para ${nf(D.dias.med[1], 0)} em 2016–2025. No quarto dos anos com mais dias, queimaram ${nf(D.dias.classes[3].med, 0)}% delas; no quarto com menos, ${nf(D.dias.classes[0].med, 0)}%. O dado só existe a partir de 1998. Barra: mediana; ponto: cada ano.`,
      classes({ t: "Áreas úmidas queimadas por número de dias sem chuva no ano", s: "% da classe; dias por ano abaixo de cada barra", cores: ["#f1e3b8", "#f0b75a", "#dd8038", "#9a3b1f"], itens: D.dias.classes.map((c) => ({ nome: `${nf(c.de, 0)}–${nf(c.ate, 0)}${estreito ? "" : " dias"}`, med: c.med, anos: c.anos, v: c.anos.map((y) => D.umi[a.indexOf(y)]) })) }), "")
    + bloco("As áreas úmidas queimam mais nos anos secos", selo("sim", `Significativo (${p(S.p_fogo)})`), `Queimaram ${nf(S.fogo[1], 0)}% das áreas úmidas nos anos secos e ${nf(S.fogo[0], 0)}% nos demais (medianas). Cada 100 mm a menos de chuva corresponde a ${nf(r.por100, 0)}% mais fogo (IC de 95%: ${nf(r.ic[0], 0)} a ${nf(r.ic[1], 0)}%), contando só a variação de um ano para outro. Ano seco: chuva no terço mais baixo da normal 1991–2020, até ${nf(S.limite, 0)} mm.`,
      colunas({ t: "Quanto das áreas úmidas queimou em cada ano", s: "% da classe", anos: a, y: D.umi, seco: S.seco, un: "%", ...LARG }), "")
    + bloco(`Anos secos e quentes ao mesmo tempo: ${K.decadas[0] || "nenhum"} em 1985–1994, ${K.decadas[3]} em 2015–2025`, selo("sim", `Significativo (${p(K.p_freq)})`), `Nesses ${K.anos.length} anos (${K.anos.join(", ")}), queimaram ${nf(K.fogo[1], 0)}% das áreas úmidas, contra ${nf(K.fogo[0], 0)}% nos demais (medianas, ${p(K.p_fogo)}). Os anos secos, quentes ou não, passaram de ${d[0][0] || "nenhum"} em 10 para ${d[3][0]} em 11 (${p(S.p_freq)}), com a ressalva da troca de fonte da chuva em 1998. Ano quente: acima da média de 1991–2020. A caixa marca 2015–2025.`,
      anomalias({ t: "Temperatura", s: `°C; média: ${nf(Q.temp.ref)} °C`, anos: a, y: Q.temp.y, un: "°C", d: 1, neg: { nome: "Abaixo da média", cor: "#e9a9a0" }, pos: { nome: "Acima da média", cor: "#b3261e" }, desde: 2015, ...PAINEL })
      + anomalias({ t: "Chuva de janeiro a dezembro", s: `mm; média: ${nf(Q.chuva.ref, 0)} mm. Abaixo do tracejado, ano seco`, anos: a, y: Q.chuva.y, un: "mm", d: 0, neg: { nome: "Abaixo da média", cor: "#9c6b30" }, pos: { nome: "Acima da média", cor: "#0b6f70" }, limite: S.limite - Q.chuva.ref, desde: 2015, ...PAINEL })
      + anomalias({ t: "Áreas úmidas queimadas", s: `pontos percentuais; média: ${nf(Q.fogo.ref)}% da classe`, anos: a, y: Q.fogo.y, un: "p.p.", d: 1, neg: { nome: "Abaixo da média", cor: "#a9c6de" }, pos: { nome: "Acima da média", cor: COR.a }, desde: 2015, ...PAINEL }), "")
    + parte("Exploração", "Indício de apoio. Não basta sozinho para o resumo.")
    + bloco("Com manejo do fogo na TI Parque do Araguaia, o fogo cedo aumentou, mas o fogo tardio não caiu", selo("quase", `Indício: uma área, comparação antes e depois`), `A TI reúne ${nf(A.parte_cerrado, 0)}% das áreas úmidas do Cerrado e tem Manejo Integrado do Fogo <a href="https://dataserver-coids.inpe.br/queimadas/queimadas/Publicacoes-Impacto/material3os/2016_Falleiro_etal_ManejoFogoTerrasIndigenas_BB_DE3os.pdf">desde 2015</a>. A época se refere à TI inteira, onde ${nf(A.fogo_umido, 0)}% do fogo ocorre em área úmida.`,
      linhas({ t: "Área queimada na TI, por época", s: "mil hectares por ano; traço: médias de 2004–2013 e 2015–2025", anos: a, series: [{ nome: "Agosto a outubro", cor: COR.a, y: TA.serie.tarde }, { nome: "Maio a julho", cor: COR.umi, y: TA.serie.cedo }], un: "mil ha", medias: [...per({ antes: TA.tarde[0], depois: TA.tarde[1] }), ...per({ antes: TA.cedo[0], depois: TA.cedo[1] })], W: estreito ? 360 : 900, H: estreito ? 230 : 280 }), "")
    + `<section><div class="rolagem"><table><thead><tr><th>Mil hectares por ano</th><th>2004–2013</th><th>2015–2025</th><th>Teste</th></tr></thead><tbody>${[["TI Parque do Araguaia, maio a julho", TA.cedo], ["TI Parque do Araguaia, agosto a outubro", TA.tarde], [`TI, agosto a outubro, só anos secos (${TA.tarde_secos[3]} e ${TA.tarde_secos[4]} anos)`, TA.tarde_secos], ["PN do Araguaia, vizinho, maio a julho", TV.cedo], ["PN do Araguaia, vizinho, agosto a outubro", TV.tarde], [`PN, agosto a outubro, só anos secos (${TV.tarde_secos[3]} e ${TV.tarde_secos[4]} anos)`, TV.tarde_secos]].map(([n, m]) => `<tr><td>${n}</td><td>${nf(m[0], 0)}</td><td>${nf(m[1], 0)}</td><td>${p(m[2])}</td></tr>`).join("")}</tbody></table></div>
      <p class="nota">Nos anos secos, o fogo tardio da TI foi menor depois de 2015, mas são poucos anos. O PN do Araguaia não serve como área sem manejo: tem <a href="https://www.gov.br/icmbio/pt-br/assuntos/noticias/ultimas-noticias/instituto-chico-mendes-e-ibama-iniciam-prevencao-de-incendios-ao-parque-nacional-do-araguaia-e-terra-indigena-inawebohona">queimas prescritas</a>, com ano de início não confirmado. Nas outras áreas com MIF documentado, as áreas úmidas respondem por no máximo ${nf(A.outras_max, 0)}% do fogo, e a época não pode ser atribuída a elas.</p></section>`
    + lista("O que não se pode afirmar", [
      `<b>Que há mais anos secos dentro de 1998–2025.</b> A chuva do Atmosfera vem do ERA5-Land corrigido até 1997 e do GPM a partir de 1998. Só na parte com fonte única, foram ${S.n98[0]} anos secos nos 14 primeiros e ${S.n98[1]} nos 14 últimos (${p(S.p_freq98)}), e a chuva não tem tendência conclusiva (${p(F.mk98.p)}). O aumento de ${d[0][0] || "nenhum"} para ${d[3][0]} anos secos depende da comparação entre as duas fontes.`,
      `<b>Que a proporção queimada das áreas úmidas aumentou de forma comprovada.</b> Ela passou de ${nf(D.med[0])}% para ${nf(D.med[1])}%, mas a tendência não é conclusiva (${p(D.p_holm)} após Holm; ${p(D.p93)} com a série a partir de 1993).`,
      `<b>Que a participação no fogo segue subindo.</b> Só com 1998–2025, a tendência não é conclusiva (${p(V.part98)}).`,
      `<b>Que a relação com a seca é exclusiva das áreas úmidas.</b> A vegetação savânica, a florestal e a campestre também queimam mais em anos com menos chuva.`,
      "<b>Que a seca, o calor ou o MIF são a causa.</b> São associações entre anos e, no MIF, uma só área, sem controle equivalente. A época do fogo se refere à TI inteira, porque a API não cruza mês e cobertura.",
      `<b>Que tudo o que foi testado deu resultado.</b> Foram mais de 20 testes. El Niño e La Niña não deram resultado conclusivo: a relação com o fogo some conforme o ano a que o episódio é atribuído. Os anos secos e quentes são significativos, mas a diferença de fogo neles cai para ${p(K.p_fogo_det)} sem as tendências.`])
    + lista("Dados e método", [
      '<b>Fogo e cobertura:</b> MapBiomas Fogo, Coleção 5.1, e Cobertura e Uso da Terra, Coleção 11, classe 11, bioma Cerrado, via API da Plataforma MapBiomas. <span id="api">Conferindo com a API…</span>',
      `<b>Clima:</b> <a href="https://brasil.mapbiomas.org/wp-content/uploads/sites/3/2026/12/ATBD_MAPBIOMAS_ATMOSFERA_COLECAO_2_2026.pdf">MapBiomas Atmosfera, Coleção 2</a>, valores anuais de janeiro a dezembro em ${D.amostra.umidas.dias} pontos sorteados dentro das áreas úmidas, em proporção à área média de 1985, 2005 e 2025. Os pontos são os mesmos em todos os anos. O pixel tem cerca de 11 km, então é o clima do entorno das áreas úmidas. Dia sem chuva: 0 mm.${D.confere ? ` Conferência com o cruzamento da própria plataforma, usando as áreas úmidas de 2024: correlação de ${nf(D.confere.chuva, 2)} na chuva, ${nf(D.confere.temp, 2)} na temperatura e ${nf(D.confere.dias, 2)} nos dias sem chuva.` : ""}`,
      "<b>Testes:</b> Mann-Whitney entre grupos de anos; regressão do logaritmo da proporção queimada na chuva e Spearman, sem as tendências; frequência de anos por permutação bilateral; tendência por Mann-Kendall com bootstrap AR(1); mudança em degrau por Pettitt; Holm nas quatro vegetações nativas."]);
}
async function conferir(D) { // compara a série salva com a resposta atual da Plataforma
  const e = $("api");
  try {
    const L = await carregarDaApi([11, 4, 3, 12]), y = L.anos.map((x, i) => (100 * L.fogo[11][i]) / L.cob[11][i]), dif = Math.max(...D.anos.map((x, i) => Math.abs(D.umi[i] - (y[L.anos.indexOf(x)] ?? Infinity))));
    e.textContent = dif < 0.05 ? `Série salva em ${D.gerado}, igual à da API (Coleção ${L.colecao}) em ${new Date().toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}.` : `Atenção: a API já entrega valores diferentes da série salva em ${D.gerado}. A análise precisa ser refeita.`;
  } catch (x) { console.warn(x); e.textContent = `Série salva em ${D.gerado}; a API não respondeu agora.`; }
}
(async () => {
  try { const D = await (await fetch("data/umidas.json")).json(); montar(D); conferir(D); }
  catch (e) { console.error(e); $("lide").textContent = "Não foi possível carregar os dados desta página. Recarregue para tentar de novo."; }
})();
const dica = $("dica");
document.addEventListener("pointermove", (e) => {
  const t = e.target.closest?.("[data-dica]"); dica.hidden = !t; if (!t) return;
  dica.textContent = t.dataset.dica; dica.style.left = `${Math.max(8, Math.min(e.clientX + 12, innerWidth - dica.offsetWidth - 8))}px`; dica.style.top = `${e.clientY - 40}px`;
});
