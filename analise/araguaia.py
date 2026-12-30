"""Araguaia (TI Parque do Araguaia e PN do Araguaia) e demais áreas úmidas do Cerrado. Recorte definido depois de ver os dados: análise exploratória.
Uso: python analise/araguaia.py [baixar] -> site/data/araguaia.json. "baixar" pede à API a união dos dois limites, para não contar duas vezes a sobreposição (893 ha)."""
import sys
from analisar import *
TI, PN = "7730f164-a00e-4f36-8404-ba96f22e58bb", "d287fe1f-ace3-4abc-b337-89afb315e0ea"
if sys.argv[1:] == ["baixar"]:
    import mapa; o = {}
    for k in "fc":
        q = dict(region="brazil", spatialMethod="union", subthemeKey=mapa.CAMADA[k][0], legendKey=mapa.CAMADA[k][1], pixelValue=11, year=Y.tolist(), territoryId=[TI, PN]); r = mapa.pede("/statistics/area", **q)
        d = {x["year"][-1]: sum(z["value"] or 0 for z in x["items"]) for x in r["statistic"]}; o[k] = [round(d[int(y)]) for y in Y]
    json.dump({"fonte": "API da Plataforma MapBiomas, 30/12/2026, classe 11, união da TI Parque do Araguaia e do PN do Araguaia, ha, 1985–2025", **o}, open(A / "dados/araguaia.json", "w"), ensure_ascii=False)
U = ler("araguaia.json"); fa, ca = np.array(U["f"], float), np.array(U["c"], float); fT, cT = v("fogo_cobertura", 11) * 1e3, v("cobertura", 11); Q = tot * 1e3   # Q: toda a área queimada do Cerrado, ha
S = {"ara": (fa, ca), "dem": (fT - fa, cT - ca)}; o = {"anos": Y.tolist(), "parte_area": float(100 * (ca / cT).mean())}
for k, (f, c) in S.items():
    x = 100 * f / c; m = mk(x); l = stats.linregress(dx["dias"] / 10, det(np.log(x[-28:]))); tq = stats.t.ppf(.975, 25)
    o[k] = {"y": r1(x), "med": pm_(x), "p": m["p"], "p98": mk(x[13:])["p"], "p2000": mk(x[15:])["p"], "mha": pm_(f / 1e6), "p_mha": mk(f)["p"], "por10": pc(l.slope), "ic": [pc(l.slope - tq * l.stderr), pc(l.slope + tq * l.stderr)],
            "rho": float(stats.spearmanr(det(x[-28:]), dx["dias"])[0]), "parte": [float(100 * f[per(a, b)].sum() / Q[per(a, b)].sum()) for a, b in DEC]}
for k, h_ in zip(S, holm([o[k]["p"] for k in S])): o[k]["p_holm"] = h_
# ano seco dentro de cada fase dos satélites da chuva
f1 = y98 <= 2013; se = np.zeros(28, bool)
for w in (f1, ~f1): se |= w & (dias >= np.percentile(dias[w], 200 / 3))
o["seco"] = {"anos": y98[se].tolist(), "y": se.tolist(), "limite": [float(dias[se & w].min()) for w in (f1, ~f1)], "fogo": [float(np.median(u98[~se])), float(np.median(u98[se]))], "p": float(stats.mannwhitneyu(u98[se], u98[~se]).pvalue), "p_det": float(stats.mannwhitneyu(y98d[se], y98d[~se]).pvalue), "periodos": [[int(se[(y98 >= a) & (y98 <= b)].sum()), b - a + 1] for a, b in DEC98]}
o["fases"] = [{"rho": out["secos"]["rho_quebra"][i][0], "p_rho": out["secos"]["rho_quebra"][i][1], "p_dias": out["secos"]["quebra"][i]["p"], "media": float(dias[w].mean()), "a": float(np.polyfit(dias[w], np.log(u98[w]), 1)[1]), "b": float(np.polyfit(dias[w], np.log(u98[w]), 1)[0])} for i, w in enumerate((f1, ~f1))]
# efeito de dez dias com tendência e/ou degrau em 2014 no modelo
t = np.arange(28.); D_ = (~f1) * 1.; o["por10_modelos"] = {n: pc(np.linalg.lstsq(np.column_stack([np.ones(28), dias / 10, *z]), np.log(u98), rcond=None)[0][1]) for n, z in (("tendencia", [t]), ("degrau", [D_]), ("ambos", [t, D_]))}
# demais vegetações, com os dias sem chuva do Cerrado todo
o["outras"] = {k: pc(stats.linregress(det(np.array(W["cerrado"]["dias"]["media"], float)) / 10, det(np.log(pct[k][-28:]))).slope) for k in ("sav", "flo", "cam")}
# primeiro lugar da triagem nas reamostragens e diferença para os demais
R = np.array([[abs(stats.spearmanr(dx[k][i], y98d[i])[0]) for k in X] for i in ib[:4999]]); n_ = list(X); d_ = n_.index("dias"); o["triagem"] = {"primeiro": float((R.argmax(1) == d_).mean()), "dif": {k: np.percentile(R[:, d_] - R[:, j], [2.5, 97.5]).tolist() for j, k in enumerate(n_) if k != "dias"}}
# apoio independente do recorte: bacias (Holm em todas as do mapa) e bacias do Araguaia sem a TI e o PN
B = ler("bacias.json")["bacias"]; V = {b["nome"]: 100 * np.array(b["f"], float) / np.array(b["c"], float) for b in B.values() if np.mean(b["c"]) >= 20000}
pb = {k: mk(x) for k, x in V.items()}; hb = dict(zip(pb, holm([z["p"] for z in pb.values()]))); o["bacias"] = {"n": len(V), "sobem": sorted(k for k in V if hb[k] < .05 and pb[k]["sen"] > 0), "caem": sorted(k for k in V if hb[k] < .05 and pb[k]["sen"] < 0), "p": {k: [pb[k]["p"], hb[k]] for k in ("Médio Araguaia", "Mortes")}}
am = [np.sum([np.array(b[z], float) for b in B.values() if b["nome"] in ("Médio Araguaia", "Mortes")], 0) for z in "fc"]; x = 100 * (am[0] - fa) / (am[1] - ca); o["entorno"] = {"med": pm_(x), "p": mk(x)["p"], "parte": float(100 * ((am[1] - ca) / cT).mean())}
# painel: Holm nas sete tendências de série completa
P7 = {"ext": mk(v("cobertura", 11))["p"], "part": mk(part["umi"])["p"], "prop": mk(umi)["p"], "mha": mk(fT)["p"], "chuva": mk(civil)["p"], "calor": mk(CO)["p"], "temp": mk(T)["p"]}; o["painel_p"] = dict(zip(P7, holm(list(P7.values())))); o["painel_bruto"] = P7; o["degrau"] = [ano, pt]
g = np.random.default_rng(9); tz = {}
for n, i in (("ti", TI), ("pn", PN)):
    z = np.array(next(u for u in ler("fogo_mensal_unidades.json")["unidades"] if u["id"] == i)["mensal"], float); tz[n] = z[:, 7:10].sum(1) / 1e3
    a, b = tz[n][per(2004, 2013)], tz[n][per(2015, 2025)]; o["tardio_" + n] = np.percentile([g.choice(b, len(b)).mean() - g.choice(a, len(a)).mean() for _ in range(9999)], [2.5, 97.5]).tolist()
json.dump(o, open(A.parent / "site/data/araguaia.json", "w"), ensure_ascii=False, separators=(",", ":"), allow_nan=False)
if __name__ == "__main__": print(json.dumps({k: ({a: b for a, b in z.items() if a != "y"} if isinstance(z, dict) else z) for k, z in o.items() if k != "anos"}, ensure_ascii=False, indent=1))
