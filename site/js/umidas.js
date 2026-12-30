/* Página das áreas úmidas: lê data/umidas.json (gerado por analise/analisar.py) e confere o fogo com a API ao vivo.
   Nenhum número é digitado no texto. */
const $ = (id) => document.getElementById(id);
const nf = (v, d = 1) => v.toLocaleString("pt-BR", { minimumFractionDigits: d, maximumFractionDigits: d });
const sinal = (v, d = 1) => (v < 0 ? "−" : "+") + nf(Math.abs(v), d);
const p = (x) => (x < 0.001 ? "p < 0,001" : `p = ${nf(x, x < 0.01 ? 3 : 2)}`);
const FONTE = 'font-family="Montserrat, Segoe UI, sans-serif"', COR = { fogo: "#bb1420", calor: "#cf6a00", seca: "#8a5a10", chuva: "#2a78b8", ext: "#519799", fase1: "#2a78b8", fase2: "#c2410c" };
const passo = (d) => { const b = 10 ** Math.floor(Math.log10(d / 4)); return [1, 2, 2.5, 5, 10].map((m) => m * b).find((s) => d / s <= 5); };
const casas = (s) => (Number.isInteger(s) ? 0 : s < 0.1 ? 2 : 1);
const fig = (t, s, W, H, g, leg = "", c = "") => `<figure class="${c}"><figcaption>${t}<span>${s}</span>${leg}</figcaption><svg viewBox="0 0 ${W} ${H}" ${FONTE} role="img" aria-label="${t.replace(/<[^>]*>/g, "")}. ${s}">${g}</svg></figure>`;
const legenda = (ss) => (ss.length > 1 ? `<span class="leg">${ss.map((s) => `<i style="background:${s.cor}"></i>${s.nome}`).join(" &nbsp; ")}</span>` : "");

const GOTA = `<svg class="gota" viewBox="0 0 12 16" role="img" aria-label="atenção à fonte da chuva"><title>Atenção à fonte da chuva: veja a nota</title><path fill="${COR.chuva}" d="M6 0C7 3.5 12 7 12 10.5a6 5.5 0 0 1-12 0C0 7 5 3.5 6 0z"/></svg>`;
const rotulo = (x, y, txt, tam, peso = 600, cor = "#26302b", sobe = 0) => { const l = txt.split("|"); return l.map((q, i) => `<text x="${x}" y="${y + 13 * (i - sobe * (l.length - 1))}" text-anchor="middle" font-size="${i ? 11.5 : tam}" font-weight="${i ? 500 : peso}" fill="${cor}" ${HALO}>${q}</text>`).join(""); }; // "|" separa a segunda linha
function eixo(Y, a, b, L, W, un, graus, topo) { // escala própria de cada gráfico, com a unidade no alto
  let g = `<text x="0" y="11" font-size="11.5" font-weight="600" fill="#59645e">${un}</text>`;
  if (graus) return g + graus.map(([v, x]) => `<text x="${L - 5}" y="${Y(v) + 4}" text-anchor="end" font-size="11.5" fill="#59645e">${x}</text>`).join("");
  const st = passo((b - a) * topo);
  for (let v = Math.ceil(a / st - 1e-9) * st; v <= b + 1e-9; v += st) { const z = Math.abs(v) < 1e-9; g += `<line x1="${L}" x2="${W}" y1="${Y(v)}" y2="${Y(v)}" stroke="#e3e7e4"/><text x="${L - 5}" y="${Y(v) + 4}" text-anchor="end" font-size="11.5" fill="#59645e">${z ? 0 : a < 0 ? sinal(v, casas(st)) : nf(v, casas(st))}</text>`; }
  return g;
}
const TEXTO = { [COR.calor]: "#a65200", [COR.ext]: "#33696b" }; // tom mais escuro, só para o texto
const L_EIXO = 40;
function quadroMisto({ cor, t, s, per, ano, f, fa, un, coluna, marco, dec, anos, pe }) { // linha fina: cada ano; traço grosso: mediana do período, com o valor
  const W = 320, H = 210, L = L_EIXO, R = 6, T = 30, B = 22, ok = [...ano, ...per].filter((v) => v !== null), a = Math.min(0, ...ok), b = Math.max(0, ...ok), n = anos.length, X = (y) => L + ((W - L - R) * (y - anos[0])) / (n - 1), Y = (v) => T + ((H - T - B) * (b - v)) / (b - a), lw = (W - L - R) / (n - 1);
  let g = eixo(Y, a, b, L, W - R, un, null, 1.1) + `<line x1="${L}" x2="${W - R}" y1="${Y(0)}" y2="${Y(0)}" stroke="#87918b"/>`;
  if (marco) g += `<line x1="${X(marco) - lw / 2}" x2="${X(marco) - lw / 2}" y1="4" y2="${H - B}" stroke="#26302b" stroke-dasharray="4 3"/><text x="${X(marco) - lw / 2 - 4}" y="12" text-anchor="end" font-size="11" fill="#26302b">${marco}</text>`;
  if (coluna) ano.forEach((v, i) => { if (v) g += `<rect x="${X(anos[i]) - 2}" y="${Y(v)}" width="4" height="${Y(0) - Y(v)}" fill="${cor}" fill-opacity=".35"/>`; });
  else g += `<polyline fill="none" stroke="${cor}" stroke-opacity=".6" stroke-width="1.6" stroke-linejoin="round" points="${ano.map((v, i) => (v === null ? "" : `${X(anos[i])},${Y(v)}`)).join(" ")}"/>`;
  per.forEach((m, k) => { const [i, j] = dec[k], x = (X(i) + X(j)) / 2; if (m === null) { g += `<text x="${x}" y="${Y(0) - 6}" text-anchor="middle" font-size="11.5" fill="#59645e">sem dado</text>`; return; }
    g += `<line x1="${X(i)}" x2="${X(j)}" y1="${Y(m)}" y2="${Y(m)}" stroke="${cor}" stroke-width="4.5"/>` + rotulo(x, m < 0 ? Y(m) + 17 : Y(m) - 7, f(m, k), 13, 700, "#26302b", m < 0 ? 0 : 1); });
  anos.forEach((y, i) => { if (y % 10 === 5) g += `<text x="${X(y)}" y="${H - 5}" text-anchor="${y === 2025 ? "end" : "middle"}" font-size="11.5" fill="#59645e">${y}</text>`; g += `<rect class="alvo" x="${X(y) - lw / 2}" y="${T}" width="${lw}" height="${H - T - B}" fill="transparent" data-dica="${y}: ${ano[i] === null ? "sem dado" : fa(ano[i], i)}"/>`; });
  return fig(t, s, W, H, g, pe);
}
function quadro(modo, { cor, t, s: s_, nota = "", extra, per, ano, f, fa = f, un, coluna, graus, p: pv, pt, marco, dec: proprio, anos }, dec_) { // um indicador, por período, por ano ou os dois; tom escuro: 2015–2025; asterisco e negrito: p < 0,05
  const s = s_.per ? s_[modo] || s_.per : s_, pe = `<span class="p">${pt ? pt : pv < 0.05 ? `<b style="color:${TEXTO[cor] || cor}">${p(pv)}*</b>` : p(pv)}</span>${extra ? `<span class="perda" style="color:${TEXTO[cor] || cor}"><strong>${(extra[modo] || extra.ano)[0]}</strong> ${(extra[modo] || extra.ano)[1]}</span>` : ""}`;
  const dec = proprio || dec_; if (modo === "mix") return quadroMisto({ cor, t: t + nota, s, per, ano, f, fa, un, coluna, marco, dec, anos, pe });
  const an = modo === "ano", y = an ? ano : per, r = an ? anos : dec, pts = !an && !coluna ? ano : [], n = y.length, L = L_EIXO, W = 320, H = 190, duas = !an && per.some((v, k) => v !== null && f(v, k).includes("|")), T = an ? 22 : duas ? 42 : 30, B = 20, ok = [...y, ...pts].filter((v) => v !== null), a = Math.min(0, ...ok), b = Math.max(0, ...ok);
  const Y = (v) => T + ((H - T - B) * (b - v)) / (b - a), w = (W - L) / n, X = (k) => L + w * k, folga = an ? w * 0.12 : 6;
  let g = eixo(Y, a, b, L, W, an && graus ? "" : un, an && graus, 1.1);
  y.forEach((v, k) => { const rot = an ? r[k] : `${r[k][0]}–${String(r[k][1]).slice(2)}`, novo = an ? r[k] >= 2015 : k === n - 1, m = X(k) + w / 2;
    const caixa = `x="${X(k) + folga}" y="${Y(Math.max(v, 0))}" width="${w - 2 * folga}" height="${Math.abs(Y(v) - Y(0))}"`;
    if (v !== null) g += `<rect ${caixa} fill="${cor}" fill-opacity="${novo ? 1 : an ? 0.6 : 0.35}"${an ? "" : ` stroke="${cor}" stroke-width="1.2"`}/>`;
    if (!an && v !== null) { const q = anos.map((_, i) => i).filter((i) => anos[i] >= r[k][0] && anos[i] <= r[k][1] && pts[i] != null); q.forEach((i, z) => { g += `<circle class="ponto" cx="${X(k) + w * (0.2 + (0.6 * z) / Math.max(1, q.length - 1))}" cy="${Y(pts[i])}" r="2.8" fill="#26302b" fill-opacity=".6" stroke="#fff" stroke-width=".7" data-dica="${anos[i]}: ${fa(pts[i], i)}"/>`; }); }
    if (an) { g += `<rect class="alvo" x="${X(k)}" y="${T}" width="${w}" height="${H - T - B}" fill="transparent" data-dica="${rot}: ${v === null ? "sem dado" : fa(v, k)}"/>`; if (rot % 10 === 5) g += `<text x="${m}" y="${H - 5}" text-anchor="${rot === 2025 ? "end" : "middle"}" font-size="11.5" fill="#59645e">${rot}</text>`; }
    else g += (v === null ? rotulo(m, Y(0) - 5, "sem dado", 11.5, 400, "#59645e") : rotulo(m, 13, f(v, k), 14)) + `<text x="${m}" y="${H - 5}" text-anchor="middle" font-size="12" fill="#59645e">${rot}</text>`; });
  g += `<line x1="${L}" x2="${W}" y1="${Y(0)}" y2="${Y(0)}" stroke="#87918b"/>`;
  if (an && marco) { const x = X(anos.indexOf(marco)); g += `<line x1="${x}" x2="${x}" y1="2" y2="${H - B}" stroke="#26302b" stroke-width="1.4" stroke-dasharray="4 3"/><text x="${x - 4}" y="11" text-anchor="end" font-size="11" fill="#26302b" ${HALO}>${marco}</text>`; }
  if (an) { const x = X(anos.indexOf(2015)); g += `<rect x="${x - 1}" y="14" width="${W - x}" height="${H - B - 12}" rx="5" fill="none" stroke="#26302b" stroke-width="1.2" pointer-events="none"/>`; }
  return fig(t + nota, s, W, H, g, pe);
}
function floresta(itens, t = "Relação de cada indicador com o fogo nas áreas úmidas") { // correlação com o fogo: ponto e IC de 95%; o primeiro em destaque
  const W = estreito ? 360 : 760, M = estreito ? 128 : 190, D = estreito ? 14 : 90, h = 34, T = 4, H = T + h * itens.length + 24, X = (v) => M + ((W - M - D) * (v + 1)) / 2;
  let g = [-1, -0.5, 0, 0.5, 1].map((v) => `<line x1="${X(v)}" x2="${X(v)}" y1="${T}" y2="${H - 22}" stroke="${v ? "#e3e7e4" : "#87918b"}"/><text x="${X(v)}" y="${H - 6}" text-anchor="middle" font-size="11.5" fill="#59645e">${v ? sinal(v) : "0"}</text>`).join("");
  itens.forEach((i, k) => { const y = T + h * k + h / 2, f = k ? 400 : 700;
    g += `<text x="${M - 12}" y="${y + 4}" text-anchor="end" font-size="${estreito ? 11 : 13}" font-weight="${f}" fill="#26302b">${i.nome}</text><line x1="${X(i.ic[0])}" x2="${X(i.ic[1])}" y1="${y}" y2="${y}" stroke="${i.cor}" stroke-width="${k ? 3 : 5}" stroke-opacity=".5"/><circle cx="${X(i.v)}" cy="${y}" r="${k ? 5.5 : 8}" fill="${i.cor}"/>${estreito ? "" : `<text x="${W - D + 14}" y="${y + 4}" font-size="13" font-weight="${f}" fill="#26302b">${sinal(i.v, 2)}</text>`}<rect class="alvo" x="0" y="${y - h / 2}" width="${W}" height="${h}" fill="transparent" data-dica="${i.nome}: ρ = ${sinal(i.v, 2)} (IC de 95%: ${sinal(i.ic[0], 2)} a ${sinal(i.ic[1], 2)}), ${p(i.p)}"/>`; });
  return fig(t, "correlação (ρ), de −1 a +1; linha: IC de 95%", W, H, g, "", "floresta");
}
const eixoY = (Y, vs, L, W, un = "%") => vs.map((v) => `<line x1="${L}" x2="${W}" y1="${Y(v)}" y2="${Y(v)}" stroke="${v ? "#e3e7e4" : "#87918b"}"/><text x="${L - 6}" y="${Y(v) + 4}" text-anchor="end" font-size="11.5" fill="#59645e">${nf(v, 0)}${un}</text>`).join("");
const HALO = 'paint-order="stroke" stroke="#fff" stroke-width="4" stroke-linejoin="round"';
function dispersao({ t, s, x, y, anos, fases, rotulos }) { // cada ponto é um ano; curva: ajuste exponencial aos valores originais de cada fase
  const W = estreito ? 500 : 760, H = estreito ? 330 : 350, L = 44, R = 26, T = 24, B = 42, x0 = 117, x1 = 184, max = 45, X = (v) => L + ((W - L - R) * (v - x0)) / (x1 - x0), Y = (v) => H - B - ((H - T - B) * v) / max;
  let g = eixoY(Y, [0, 10, 20, 30, 40], L, W - R) + [120, 130, 140, 150, 160, 170, 180].map((v) => `<text x="${X(v)}" y="${H - 24}" text-anchor="middle" font-size="11.5" fill="#59645e">${v}</text>`).join("") + `<text x="${(L + W - R) / 2}" y="${H - 5}" text-anchor="middle" font-size="12" fill="#59645e">dias sem chuva no ano</text>`;
  fases.forEach((f) => { const k = anos.map((_, i) => i).filter((i) => anos[i] >= f.de && anos[i] <= f.ate), xs = k.map((i) => x[i]), a = Math.min(...xs), b = Math.max(...xs);
    g += `<polyline fill="none" stroke="${f.cor}" stroke-width="2.4" points="${Array.from({ length: 30 }, (_, i) => a + ((b - a) * i) / 29).map((v) => `${X(v)},${Y(Math.exp(f.a + f.b * v))}`).join(" ")}"/>`;
    k.forEach((i) => { const c = `class="ponto" fill="${f.cor}" stroke="#fff" data-dica="${anos[i]}: ${nf(x[i], 0)} dias sem chuva, ${nf(y[i], 0)}% queimado"`; g += f.quad ? `<rect ${c} x="${X(x[i]) - 5}" y="${Y(y[i]) - 5}" width="10" height="10"/>` : `<circle ${c} cx="${X(x[i])}" cy="${Y(y[i])}" r="5.5"/>`; const p_ = rotulos[anos[i]]; if (p_) g += `<text x="${X(x[i]) + (p_ > 0 ? 9 : -9)}" y="${Y(y[i]) + (Math.abs(p_) > 1 ? -6 : 4)}" text-anchor="${p_ > 0 ? "start" : "end"}" font-size="11" fill="#59645e">${anos[i]}</text>`; }); });
  return fig(t, s, W, H, g, `<span class="leg">${fases.map((f) => `<i style="background:${f.cor}${f.quad ? "" : ";border-radius:50%"}"></i>${f.nome}`).join(" &nbsp; ")}</span>`, "floresta");
}
const contorno = (M) => `<path d="${M.cerrado}" fill="none" stroke="#87918b" pointer-events="none"/>`;
function mapa(M, k, t, s) { // bacias coloridas pela mediana anual da parte queimada; k: 0 = 1985–1994, 1 = 2015–2025
  const cor = (v) => TONS[LIM.filter((l) => v >= l).length];
  return fig(t, s, M.W, M.H, M.bacias.map((b) => `<path class="ponto" d="${b.d}" fill="${b.v ? cor(b.v[k]) : "#eef0ee"}" stroke="#fff" stroke-width=".8" data-dica="${b.nome}: ${b.v ? `${nf(b.v[0], 0)}% ao ano em 1985–1994, ${nf(b.v[1], 0)}% em 2015–2025; ${nf(b.ha, 0)} mil ha de áreas úmidas` : `só ${nf(b.ha, 0)} mil ha de áreas úmidas`}"/>`).join("") + contorno(M));
}
const LIM = [5, 10, 20, 30], TONS = ["#fbe3df", "#f3b0a8", "#e37a73", "#cb3a3a", "#8f0d17"];
const secaoMapa = (M, U) => { const V = M.bacias.filter((b) => b.v), [x, y] = [...V].sort((p, q) => q.f[1] - p.f[1]), tot = M.bacias.reduce((s, b) => s + b.m, 0), ha = M.bacias.reduce((s, b) => s + b.ha, 0);
  return `<section id="mapa"><h2>Onde estão as áreas úmidas e onde elas queimam</h2><p class="sub">Duas bacias, ${x.nome} e Rio das ${y.nome}, têm ${nf((100 * (x.ha + y.ha)) / ha, 0)}% das áreas úmidas do Cerrado e ${nf((100 * (x.m + y.m)) / tot, 0)}% da área úmida queimada em 2015–2025. Na primeira, a parte que queima por ano passou de ${nf(x.v[0], 0)}% para ${nf(x.v[1], 0)}%; na segunda, de ${nf(y.v[0], 0)}% para ${nf(y.v[1], 0)}%.</p>
    <p class="leg faixa"><span><i style="background:${COR.ext}"></i>Áreas úmidas</span><span>Queima por ano:</span>${TONS.map((c, i) => `<span><i style="background:${c}"></i>${i === 0 ? `até ${LIM[0]}%` : i === LIM.length ? `${LIM[i - 1]}% ou mais` : `${LIM[i - 1]}–${LIM[i]}%`}</span>`).join("")}<span><i style="background:#eef0ee"></i>menos de ${nf(M.corte, 0)} mil ha de áreas úmidas</span></p>
    <div class="mapas">${fig("Onde estão as áreas úmidas", "2025", M.W, M.H, `<path d="${M.cerrado}" fill="#f6f7f5"/><image href="umidas-local.png" width="${M.W}" height="${M.H}" preserveAspectRatio="none"/>` + contorno(M))}${mapa(M, 0, "Quanto delas queima por ano", "1985–1994, por bacia")}${mapa(M, 1, "Quanto delas queima por ano", "2015–2025, por bacia")}</div>
    <p class="nota">A cor vale para as áreas úmidas da bacia, não para a bacia inteira (mediana anual). Bacias de nível 3 da Divisão Hidrográfica Nacional (ANA), só a parte dentro do Cerrado; as coloridas reúnem ${nf(100 * M.cobre, 0)}% das áreas úmidas. No teste por bacia, com Holm para as ${V.length}, a parte queimada subiu em ${U.bacias.sobem.length} bacias (${U.bacias.sobem.map((x) => x === "Velhas" ? "Rio das Velhas" : x).join(", ")}), todas com pouca área úmida, e caiu em ${U.bacias.caem.length}.</p></section>`; };
const bloco = (h, estado, sub, corpo, cls = "tres") => `<section><h2>${h}</h2>${estado}<p class="sub">${sub}</p><div class="${cls}">${corpo}</div></section>`;
const lista = (h, itens) => `<section class="metodo"><h2>${h}</h2><ul>${itens.map((i) => `<li>${i}</li>`).join("")}</ul></section>`;
const estreito = innerWidth < 700;

function montar(D, M, U) { // U: Araguaia e demais. Ordem: dias sem chuva e fogo, painel (período, ano ou os dois), mapa, indicador do clima
  const a = D.anos, F = D.chuva, Q = D.anom, S = D.secos, G = D.tri, H = D.periodos;
  const nm = { chuva: "Chuva", dias: "Dias sem chuva", temp: "Temperatura média", tmax: "Temperatura máxima", calor: "Dias de onda de calor" };
  $("mensagem").textContent = "As áreas úmidas queimam mais nos anos com mais dias sem chuva";
  const f0 = (x) => nf(x, 0);
  const R = [
    `As áreas úmidas ocupam ${f0(H.terr)}% do Cerrado, mas concentraram <b>${f0(H.part[3])}% da área queimada</b> em 2015–2025. Eram ${f0(H.part[0])}% em 1985–1994.`,
    `<b>Dez dias sem chuva a mais</b> no ano correspondem a <b>${f0(S.por10)}% mais fogo</b> nas áreas úmidas.`,
    `Nos <b>anos secos</b>, queimaram <b>${f0(U.seco.fogo[1])}%</b> das áreas úmidas, contra ${f0(U.seco.fogo[0])}% nos demais.`];
  $("lide").innerHTML = `<ul>${R.map((x) => `<li>${x}</li>`).join("")}</ul>`;
  $("conteudo").innerHTML =
      `<section id="figuras"><h2>Mais dias sem chuva, mais fogo</h2><p class="sub">Dez dias sem chuva a mais no ano correspondem a ${f0(S.por10)}% mais fogo nas áreas úmidas (IC de 95%: ${f0(S.ic[0])} a ${f0(S.ic[1])}%). A relação aparece antes e depois da troca dos satélites da chuva, em 2014, sem as tendências (ρ = ${nf(U.fases[0].rho, 2)} e ${nf(U.fases[1].rho, 2)}).</p>
      ${dispersao({ t: "Dias sem chuva e área úmida queimada, 1998–2025", s: "% das áreas úmidas; cada ponto é um ano", x: D.dias.y, y: D.umi.slice(13), anos: a.slice(13), rotulos: { 1998: -1, 2007: 1, 2009: 1, 2010: 2, 2011: 1, 2017: -2, 2023: -1, 2024: 0.5 }, fases: [{ nome: "1998–2013 (TRMM)", de: 1998, ate: 2013, cor: COR.fase1, ...U.fases[0] }, { nome: "2014–2025 (GPM)", de: 2014, ate: 2025, cor: COR.fase2, quad: 1, ...U.fases[1] }] })}</section>`
    + `<section id="painel"><h2>O que mudou nas áreas úmidas desde 1985</h2><div class="barra"><div class="modos" role="group" aria-label="Ver os gráficos"><button type="button" data-modo="per" aria-pressed="true">Por período</button><button type="button" data-modo="ano" aria-pressed="false">Por ano</button><button type="button" data-modo="mix" aria-pressed="false">Por ano e período</button></div>
      <p class="leg">${[["Extensão", COR.ext], ["Fogo", COR.fogo], ["Dias sem chuva", COR.seca], ["Chuva", COR.chuva], ["Calor", COR.calor]].map(([n, c]) => `<span><i style="background:${c}"></i>${n}</span>`).join("")}<span id="tom"></span><span><b>*</b> tendência significativa (p &lt; 0,05)</span></p></div>
      <div class="mini" id="quadros"></div>
      <p class="nota">Cada gráfico tem escala própria, com eixo a partir do zero. Por período, a barra é a mediana e cada ponto é um ano; em anos secos, contagem. Por ano e período, a linha fina é o valor de cada ano, e o traço, a mediana do período; em anos secos, a coluna marca o ano seco, e o traço, a parte de anos secos no período. O teste (p) usa a série ano a ano, com correção de Holm para as sete tendências do painel. Média de referência: 1991–2020 (${nf(Q.temp.ref)} °C e ${f0(Q.chuva.ref)} mm). Ano seco: terço dos anos com mais dias sem chuva dentro de cada fase dos satélites (${U.seco.anos.join(", ")}).</p>
      <p class="nota">${GOTA} Atenção à fonte da chuva. Em 2014 mudam os satélites (TRMM para GPM), e a <a href="https://gpm.nasa.gov/sites/default/files/2024-12/IMERG_V07_ReleaseNotes_241126.pdf">NASA avisa</a> que a frequência de chuva detectada difere entre as duas fases. Por isso dias sem chuva não têm teste da série inteira, e anos secos não servem para dizer se ficaram mais comuns. A chuva total muda de fonte em 1998 e, só de 1998 em diante, a queda não é significativa (${p(F.mk98.p)}). A tendência da área úmida queimada, em %, é fraca: com a série a partir de 1993, deixa de ser significativa (${p(D.p93)}).</p></section>`
    + (M ? secaoMapa(M, U) : "")
    + `<section><h2>Qual indicador do clima acompanha melhor o fogo nas áreas úmidas</h2><p class="selo sim">${nm[G.melhor]}: correlação mais alta entre os cinco</p><p class="sub">Cinco indicadores do MapBiomas Atmosfera, todos nas áreas úmidas e nos mesmos anos (1998–2025), comparados com a parte queimada em cada ano, sem as tendências. Quanto mais longe do zero, mais forte a relação. A chuva fica do lado negativo porque chove menos nos anos de mais fogo. A diferença entre dias sem chuva e os outros quatro não é conclusiva: ele fica em primeiro em ${f0(100 * U.triagem.primeiro)}% das reamostragens.</p>${floresta(Object.keys(G.ind).sort((x, y) => Math.abs(G.ind[y].rho) - Math.abs(G.ind[x].rho)).map((k) => ({ nome: nm[k], v: G.ind[k].rho, ic: G.ind[k].ic, p: G.ind[k].p, cor: ["temp", "tmax", "calor"].includes(k) ? COR.calor : k === "dias" ? COR.seca : COR.chuva })))}<details><summary>Ver os testes</summary><p class="sub">p corrigido por Holm. Previsão: parte da variação explicada em anos deixados de fora do ajuste; não vale como previsão operacional, porque a relação muda entre as fases dos satélites. Última coluna: se o indicador ainda explica o fogo quando entra junto com ${nm[G.melhor].toLowerCase()}. É uma triagem exploratória, feita com os mesmos anos das análises abaixo.</p><div class="rolagem"><table><thead><tr><th>Indicador</th><th>ρ<small>IC de 95%</small></th><th>p</th><th>Previsão</th><th>Junto com ${nm[G.melhor].toLowerCase()}</th></tr></thead><tbody>${Object.keys(G.ind).sort((x, y) => Math.abs(G.ind[y].rho) - Math.abs(G.ind[x].rho)).map((k) => { const o = G.ind[k]; return `<tr><td>${nm[k]}</td><td>${sinal(o.rho, 2)}<small>${sinal(o.ic[0], 2)} a ${sinal(o.ic[1], 2)}</small></td><td>${p(o.p)}</td><td>${o.r2_fora > 0 ? nf(100 * o.r2_fora, 0) + "%" : "nenhuma"}</td><td>${o.com_melhor ? (o.com_melhor[0] < 0.05 ? "efeito significativo" : "sem efeito significativo") + `<small>${p(o.com_melhor[0])}</small>` : "–"}</td></tr>`; }).join("")}</tbody></table></div></details></section>`
    + lista("Limites", [
      `<b>O aumento do fogo não é geral.</b> Fora da Terra Indígena Parque do Araguaia e do Parque Nacional do Araguaia, a parte das áreas úmidas que queima não tem tendência significativa (${p(U.dem.p_holm)}). Esse recorte foi definido depois de ver os dados.`,
      `<b>Sensores do fogo.</b> A parte do fogo do Cerrado que ocorre em áreas úmidas muda de patamar em ${U.degrau[0]} (${p(U.degrau[1])}), ano em que o Landsat 8 começou a operar. Os dados não separam esse efeito de um aumento gradual. Só de 1998 em diante, a tendência não é significativa (${p(H.part98)}).`,
      "<b>Dias sem chuva precisam de confirmação com estações,</b> por causa da troca dos satélites da chuva em 2014. O ano civil inclui chuva posterior ao fogo.",
      `<b>A resposta à seca não é exclusiva das áreas úmidas.</b> Dez dias sem chuva a mais correspondem a ${f0(U.outras.sav)}% mais fogo na formação savânica, ${f0(U.outras.flo)}% na florestal e ${f0(U.outras.cam)}% na campestre.`,
      "<b>Associação não é causa.</b> As causas do aumento ainda precisam ser investigadas."])
    + lista("Dados e método", [
      '<b>Fogo e cobertura:</b> MapBiomas Fogo, Coleção 5.1, e Cobertura e Uso da Terra, Coleção 11, classe 11, bioma Cerrado, via API da Plataforma MapBiomas. <span id="api">Conferindo com a API…</span>',
      `<b>Clima:</b> <a href="https://brasil.mapbiomas.org/wp-content/uploads/sites/3/2026/12/ATBD_MAPBIOMAS_ATMOSFERA_COLECAO_2_2026.pdf">MapBiomas Atmosfera, Coleção 2</a>, valores anuais de janeiro a dezembro em ${D.amostra.umidas.dias} pontos sorteados dentro das áreas úmidas, em proporção à área média de 1985, 2005 e 2025. Os pontos são os mesmos em todos os anos. O pixel tem cerca de 11 km, então é o clima do entorno das áreas úmidas. Dia sem chuva: 0 mm.${D.confere ? ` Conferência com o cruzamento da própria plataforma, usando as áreas úmidas de 2024: correlação de ${nf(D.confere.chuva, 2)} na chuva, ${nf(D.confere.temp, 2)} na temperatura e ${nf(D.confere.dias, 2)} nos dias sem chuva.` : ""}`,
      "<b>Testes:</b> Mann-Whitney entre grupos de anos; regressão do logaritmo da proporção queimada nos dias sem chuva e Spearman, sem as tendências; tendência por Mann-Kendall com bootstrap AR(1); Holm em cada conjunto: as sete tendências do painel, os dois recortes do Araguaia e os cinco indicadores do clima. Foram mais de 20 testes; El Niño e La Niña não deram resultado conclusivo. Os dias sem chuva acumulados só até maio têm relação significativa, mas explicam pouco do fogo do ano, e não foram aproveitados."]);
  const D98 = D.decadas.map((d, k) => (k === 1 ? [1998, 2004] : d));
  const vazio = Array(13).fill(null), t98 = (y) => [...vazio, ...y], N = D.anual;
  const Is = [ // t: o que é; s: o que a escala mede; un: unidade no eixo; f: rótulo do período; fa: valor do ano
    { cor: COR.ext, t: "Extensão das áreas úmidas", s: "milhões de hectares (Mha)", un: "Mha", extra: { per: [`${sinal(H.ext[3] - H.ext[0], 2)} Mha`, `perda líquida, mediana de 1985–94 a 2015–25 (${sinal(100 * (H.ext[3] / H.ext[0] - 1), 0)}%)`], ano: [`${sinal(D.ext.at(-1) - D.ext[0], 2)} Mha`, `perda líquida, do ano de 1985 ao de 2025 (${sinal(100 * (D.ext.at(-1) / D.ext[0] - 1), 0)}%)`] }, per: H.ext, ano: D.ext, f: (x) => nf(x), fa: (x) => `${nf(x, 2)} Mha`, p: U.painel_p.ext },
    { cor: COR.fogo, t: "Fogo do Cerrado que ocorre em áreas úmidas", s: "% de toda a área queimada no bioma", un: "%", per: H.part, ano: N.part, f: (x) => f0(x) + "%", fa: (x) => nf(x) + "%", p: U.painel_p.part },
    { cor: COR.fogo, t: "Área úmida queimada", s: { per: "Mha por ano; entre parênteses, % das áreas úmidas", ano: "milhões de hectares (Mha) por ano" }, un: "Mha", per: H.mha, ano: N.mha, f: (x, k) => `${nf(x)}|(${f0(H.prop[k])}%)`, fa: (x, i) => `${nf(x, 2)} Mha (${f0(D.umi[i])}% das áreas úmidas)`, pt: [["Mha", U.painel_p.mha], ["%", U.painel_p.prop]].map(([n, v]) => (v < 0.05 ? `<b style="color:${COR.fogo}">${n}: ${p(v)}*</b>` : `<span>${n}: ${p(v)}</span>`)).join("") },
    { cor: COR.seca, t: "Dias sem chuva", nota: GOTA, s: "dias por ano, desde 1998", un: "dias", per: H.dias98, ano: t98(D.dias.y), f: f0, fa: (x) => `${f0(x)} dias`, dec: D98, marco: 2014, pt: `antes e depois de 2014: ${p(U.fases[0].p_dias)} e ${nf(U.fases[1].p_dias, 2)}` },
    { cor: COR.seca, t: "Anos secos", nota: GOTA, s: { per: "% dos anos do período", ano: "terço com mais dias sem chuva em cada fase", mix: "coluna: ano seco; traço: % dos anos do período" }, un: "%", coluna: 1, graus: [[100, "seco"]], per: [null, ...U.seco.periodos.map((x) => (100 * x[0]) / x[1])], ano: t98(U.seco.y.map((x) => (x ? 100 : 0))), f: (x, k) => U.seco.periodos[k - 1].join(" de "), fa: (x) => (x ? "ano seco" : "não foi ano seco"), dec: D98, marco: 2014, pt: "sem teste de tendência" },
    { cor: COR.chuva, t: "Chuva no ano", nota: GOTA, s: "mm acima ou abaixo da média", un: "mm", per: H.chuva.map((x) => x - Q.chuva.ref), ano: Q.chuva.y, f: (x) => sinal(x, 0), fa: (x) => `${sinal(x, 0)} mm`, p: U.painel_p.chuva },
    { cor: COR.calor, t: "Dias de onda de calor", s: "dias por ano", un: "dias", per: H.calor, ano: N.calor, f: f0, fa: (x) => `${f0(x)} dias`, p: U.painel_p.calor },
    { cor: COR.calor, t: "Temperatura média do ano", s: "°C acima ou abaixo da média", un: "°C", per: H.temp.map((x) => x - Q.temp.ref), ano: Q.temp.y, f: (x) => sinal(x), fa: (x) => `${sinal(x)} °C`, p: U.painel_p.temp }];
  let modo = "per";
  const pintar = () => { $("quadros").className = `mini ${modo}`; $("quadros").innerHTML = Is.map((i) => quadro(modo, { ...i, anos: a }, D.decadas)).join(""); document.querySelectorAll("[data-modo]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.modo === modo)); $("tom").textContent = modo === "mix" ? "Linha: cada ano; traço: mediana do período" : "Tom escuro: 2015–2025"; };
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
  try { const [D, M, U] = await Promise.all(["umidas", "mapa", "araguaia"].map(async (n) => { const x = await fetch(`data/${n}.json`); return x.ok ? x.json() : null; })); montar(D, M, U); conferir(D); }
  catch (e) { console.error(e); $("lide").textContent = "Não foi possível carregar os dados desta página. Recarregue para tentar de novo."; }
})();
const dica = $("dica");
document.addEventListener("pointermove", (e) => {
  const t = e.target.closest?.("[data-dica]"); dica.hidden = !t; if (!t) return;
  dica.textContent = t.dataset.dica; dica.style.left = `${Math.max(8, Math.min(e.clientX + 12, innerWidth - dica.offsetWidth - 8))}px`; dica.style.top = `${e.clientY - 40}px`;
});
