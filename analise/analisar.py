"""Fogo nas áreas úmidas do Cerrado e anos secos. Lê analise/dados e grava site/data/umidas.json.
Uso: python analise/analisar.py   (requer numpy e scipy)"""
import json, pathlib
import numpy as np
from scipy import stats
from unidades import analisar_unidades
A = pathlib.Path(__file__).parent
Y = np.arange(1985, 2026); per = lambda a, b: (Y >= a) & (Y <= b)
P0, P2 = per(1985, 1994), per(2015, 2025); DEC = [(1985, 1994), (1995, 2004), (2005, 2014), (2015, 2025)]
ler = lambda f: json.load(open(A / "dados" / f))
r1 = lambda x, d=2: np.round(np.asarray(x, float), d).tolist()

def sen(y):
    i, j = np.triu_indices(len(y), 1); return float(np.median((y[j] - y[i]) / (j - i)))
def mk(y, reps=9999, seed=42):
    """Mann-Kendall com bootstrap AR(1) (Noguchi et al. 2011)."""
    y = np.asarray(y, float); n = len(y); i, j = np.triu_indices(n, 1); s = sen(y)
    S = lambda v: abs(np.sign(v[..., j] - v[..., i]).sum(-1))
    e = y - s * np.arange(n); e -= e.mean()
    rho = min(.95, max(0, ((e[1:] @ e[:-1]) / (e @ e) * n + 2) / (n - 4)))
    u = e[1:] - rho * e[:-1]; u = (u - u.mean()) * np.sqrt(n / (n - 2))
    z = np.zeros(reps); out = np.empty((reps, n)); g = np.random.default_rng(seed)
    for k in range(-50, n):
        z = rho * z + g.choice(u, reps)
        if k >= 0: out[:, k] = z
    return {"sen": s, "p": float((1 + (S(out) >= S(y)).sum()) / (reps + 1))}
def holm(ps):
    o = np.argsort(ps); m = 0; out = [0] * len(ps)
    for k, i in enumerate(o): m = max(m, ps[i] * (len(ps) - k)); out[i] = float(min(1, m))
    return out
det = lambda y: np.asarray(y) - sen(np.asarray(y, float)) * np.arange(len(y))
med = lambda y: [float(np.median(np.asarray(y)[P0])), float(np.median(np.asarray(y)[P2]))]

C = ler("cerrado_anual.json")
v = lambda t, c: np.array([C[t][str(y)].get(str(c), 0) for y in Y], float)
VEG = {"umi": 11, "sav": 4, "flo": 3, "cam": 12}
pct = {k: 100 * v("fogo_cobertura", c) * 1e3 / v("cobertura", c) for k, c in VEG.items()}
umi = pct["umi"]

def relacao(y, P, w):
    """Efeito de 100 mm a menos de chuva, só com a variação entre anos (as duas séries sem tendência)."""
    l = stats.linregress(det(P[w]) / 100, det(np.log(y[w]))); q = stats.t.ppf(.975, w.sum() - 3); f = lambda b: float(100 * (np.exp(-b) - 1))
    aj = np.log(y[w]) - l.slope * (P[w] - P[w].mean()) / 100; r = stats.spearmanr(det(P[w]), det(y[w]))
    return {"por100": f(l.slope), "ic": [f(l.slope + q * l.stderr), f(l.slope - q * l.stderr)], "r2": l.rvalue ** 2, "p": l.pvalue, "rho": float(r[0]), "p_rho": float(r[1]), "p_ajustada": mk(aj)["p"]}
def anos_secos(P, seed=3):
    """Ano seco: chuva no terço mais seco da normal 1991–2020 (categoria 'abaixo do normal' usual em climatologia)."""
    lim = float(np.percentile(P[per(1991, 2020)], 100 / 3)); s = P <= lim; g = np.random.default_rng(seed)
    d = lambda z: Y[z].mean() - Y[~z].mean(); o = d(s); pm = np.array([d(g.permutation(s)) for _ in range(9999)])
    p2 = per(2005, 2025); tab = lambda w, c: stats.fisher_exact([[s[w & c].sum(), (~s)[w & c].sum()], [s[w & ~c].sum(), (~s)[w & ~c].sum()]])[1]
    return {"limite": lim, "seco": s.tolist(), "n": int(s.sum()), "decadas": [[int(s[per(a, b)].sum()), b - a + 1] for a, b in DEC], "p_freq": float((1 + (np.abs(pm) >= abs(o)).sum()) / 1e4),
            "p_freq98": float(tab(per(1998, 2025), per(2012, 2025))), "n98": [int(s[per(1998, 2011)].sum()), int(s[per(2012, 2025)].sum())],
            "fogo": [float(np.median(umi[~s])), float(np.median(umi[s]))], "p_fogo": float(stats.mannwhitneyu(umi[s], umi[~s]).pvalue)}
def fonte(P):
    return {"chuva": r1(P, 0), "med": med(P), "mk": mk(P), "mk98": mk(P[13:]), "secos": anos_secos(P),
            "rel": {n: relacao(umi, P, per(a, 2025)) for n, a in (("s85", 1985), ("s93", 1993), ("s98", 1998))}}
m = {k: mk(x) for k, x in pct.items()}; h = holm([m[k]["p"] for k in VEG])
out = {"anos": Y.tolist(), "gerado": "29/12/2026", "decadas": DEC, "umi": r1(umi), "med": med(umi), "p_holm": h[0], "p93": mk(umi[8:])["p"],
       "ext": r1(v("cobertura", 11) / 1e6)}
# clima: MapBiomas Atmosfera, Coleção 2, média de pontos sorteados dentro das áreas úmidas (atmosfera_umidas.py), ano civil
W = ler("atmosfera_umidas.json"); civil, T = np.array(W["umidas"]["chuva"]["media"], float), np.array(W["umidas"]["temp"]["media"], float)
out["chuva"] = fonte(civil); out["amostra"] = {k: {v: W[k][v]["n"] for v in W[k]} for k in ("umidas", "cerrado")}
CP, CT = np.array(W["cerrado"]["chuva"]["media"], float), np.array(W["cerrado"]["temp"]["media"], float); out["cerrado"] = {"ref": float(CP[per(1991, 2020)].mean()), "tref": float(CT[per(1991, 2020)].mean()), "r": float(np.corrcoef(civil, CP)[0, 1])}
out["outras"] = {k: relacao(pct[k], CP, per(1985, 2025)) for k in ("sav", "flo", "cam")}   # demais vegetações com a chuva do Cerrado todo
N = per(1991, 2020); an = lambda x: x - x[N].mean()            # anomalia: desvio da média 1991–2020
def anomalia(x, d):
    a = an(x); return {"y": r1(a, d), "ref": float(x[N].mean()), "med": [float(a[P0].mean()), float(a[P2].mean())], "abaixo": [int((a[w] < 0).sum()) for w in (P0, P2)], "mk": mk(x)}
out["anom"] = {"chuva": anomalia(civil, 1), "temp": anomalia(T, 2), "fogo": anomalia(umi, 2)}
seco, quente, lf = civil <= out["chuva"]["secos"]["limite"], an(T) > 0, det(np.log(umi))
# anos secos e quentes ao mesmo tempo (quente: acima da média 1991–2020)
sq = seco & quente; g = np.random.default_rng(3); d = lambda z: Y[z].mean() - Y[~z].mean(); pm = np.array([d(g.permutation(sq)) for _ in range(9999)])
out["sq"] = {"anos": Y[sq].tolist(), "decadas": [int(sq[per(a, b)].sum()) for a, b in DEC], "p_freq": float((1 + (np.abs(pm) >= abs(d(sq))).sum()) / 1e4), "fogo": [float(np.median(umi[~sq])), float(np.median(umi[sq]))],
             "p_fogo": float(stats.mannwhitneyu(umi[sq], umi[~sq]).pvalue), "p_fogo_det": float(stats.mannwhitneyu(lf[sq], lf[~sq]).pvalue), "secos_nao_quentes": Y[seco & ~quente].tolist()}
# participação de cada vegetação nativa em toda a área queimada do Cerrado
tot = np.array([sum(C["fogo_nat_antr"][str(y)].values()) for y in Y], float); part = {k: 100 * v("fogo_cobertura", c) / tot for k, c in VEG.items()}
mp = {k: mk(x) for k, x in part.items()}; hp = dict(zip(VEG, holm([mp[k]["p"] for k in VEG]))); h93 = dict(zip(VEG, holm([mk(part[k][8:])["p"] for k in VEG])))
cob = next(x["area"] for x in ler("fogo_mensal_unidades.json")["unidades"] if x["nome"] == "Cerrado")
out["part"] = {"umi": r1(part["umi"]), "med": {k: med(x) for k, x in part.items()}, "p": hp, "p93": h93, "terr": med(100 * v("cobertura", 11) / cob), "mha": {k: med(v("fogo_cobertura", c) / 1e3) for k, c in VEG.items()}, "p_mha": mk(v("fogo_cobertura", 11))["p"]}
# evolução da participação: índice de concentração, época da mudança e decomposição
def pettitt(x):
    n = len(x); U = np.array([np.sign(x[k:, None] - x[None, :k]).sum() for k in range(1, n)]); k = int(np.abs(U).argmax()); u = abs(U[k]); return int(Y[k + 1]), float(min(1, 2 * np.exp(-6 * u ** 2 / (n ** 3 + n ** 2))))
ext, q = v("cobertura", 11), umi / 100; fu = v("fogo_cobertura", 11) * 1e3; resto = tot * 1e3 - fu; terr = 100 * ext / cob; idx = part["umi"] / terr
def decomp(a, b):   # variação do log de fogo úmido ÷ fogo no resto = extensão + proporção queimada + resto
    e, w, r = [np.log(x[b].mean() / x[a].mean()) for x in (ext, fu, resto)]; return np.array([e, w - e, -r, w - r])
g = np.random.default_rng(5); ia, ib = np.flatnonzero(P0), np.flatnonzero(P2); bs = np.array([decomp(g.choice(ia, len(ia)), g.choice(ib, len(ib))) for _ in range(9999)]); d0 = decomp(ia, ib)
o = np.argsort(part["umi"]); sem = np.setdiff1d(np.arange(41), np.r_[o[:3], o[-3:]])
ano, pt = pettitt(part["umi"])
out["evol"] = {"p_ext": mk(ext)["p"], "terr": r1(terr), "idx": r1(idx), "idx_med": med(idx), "idx_mk": mk(idx), "idx93": mk(idx[8:])["p"], "part98": mk(part["umi"][13:])["p"], "part_mk": mk(part["umi"]), "sem_extremos": mk(part["umi"][sem])["p"], "degrau": ano, "p_degrau": pt,
               "antes_depois": [float(np.median(part["umi"][Y < ano])), float(np.median(part["umi"][Y >= ano]))], "p_dentro": [mk(part["umi"][Y < ano])["p"], mk(part["umi"][Y >= ano])["p"]], "decadas": [float(np.median(part["umi"][per(a, b)])) for a, b in DEC],
               "dec": {k: {"v": float(100 * (np.exp(d0[i]) - 1)), "ic": [float(100 * (np.exp(z) - 1)) for z in np.percentile(bs[:, i], [2.5, 97.5])], "log": float(d0[i])} for i, k in enumerate(("ext", "prop", "resto", "total"))}}
# dias sem chuva (0 mm, GPM), só de 1998 em diante; calculado, fora da página
w98 = per(1998, 2025); dias = np.array(W["umidas"]["dias"]["media"], float); u98, y98 = umi[w98], Y[w98]; k = np.searchsorted(np.percentile(dias, [25, 50, 75]), dias, side="left")
rd = stats.spearmanr(det(dias), det(np.log(u98)))
out["dias"] = {"y": r1(dias, 1), "classes": [{"de": float(dias[k == q].min()), "ate": float(dias[k == q].max()), "anos": y98[k == q].tolist(), "med": float(np.median(u98[k == q]))} for q in range(4)], "mk": mk(dias), "med": [float(np.median(dias[:10])), float(np.median(dias[-10:]))], "rho": float(rd[0]), "p_rho": float(rd[1])}
pm_ = lambda x: [float(np.median(x[per(a, b)])) for a, b in DEC]
out["periodos"] = {"part": pm_(part["umi"]), "mha": pm_(v("fogo_cobertura", 11) / 1e3), "prop": pm_(umi), "ext": pm_(ext / 1e6), "chuva": pm_(civil), "temp": pm_(T), "dias": [None, None] + [float(np.median(dias[(y98 >= a) & (y98 <= b)])) for a, b in DEC[2:]],
                   "secos": [int(seco[per(a, b)].sum()) for a, b in DEC], "sq": [int(sq[per(a, b)].sum()) for a, b in DEC], "n": [b - a + 1 for a, b in DEC]}
# triagem: cinco indicadores do Atmosfera contra a proporção queimada, mesmos anos (1998–2025), sem tendência, Holm
X = {k: np.array(W["umidas"][k]["media"], float)[-28:] for k in ("chuva", "dias", "temp", "tmax", "calor")}; dx = {k: det(x) for k, x in X.items()}; y98d = det(np.log(u98)); g = np.random.default_rng(7); ib = g.integers(0, 28, (9999, 28))
rs = {k: stats.spearmanr(x, y98d) for k, x in dx.items()}; ph = dict(zip(rs, holm([float(r[1]) for r in rs.values()])))
rk = lambda z: stats.rankdata(z, axis=-1); cor = lambda a, b: ((a - a.mean(-1, keepdims=True)) * (b - b.mean(-1, keepdims=True))).sum(-1) / np.sqrt(((a - a.mean(-1, keepdims=True)) ** 2).sum(-1) * ((b - b.mean(-1, keepdims=True)) ** 2).sum(-1))
def fora(ks):       # R² deixando um ano de fora, regressão linear do log da proporção queimada
    A_ = np.column_stack([np.ones(28)] + [dx[k] for k in ks]); H = A_ @ np.linalg.pinv(A_); e = (y98d - H @ y98d) / (1 - np.diag(H)); return float(1 - (e @ e) / ((y98d - y98d.mean()) @ (y98d - y98d.mean())))
def parcial(k, z):  # p de k na regressão com z junto
    A_ = np.column_stack([np.ones(28), dx[k], dx[z]]); b, *_ = np.linalg.lstsq(A_, y98d, rcond=None); e = y98d - A_ @ b; se = np.sqrt(e @ e / 25 * np.linalg.inv(A_.T @ A_)[1, 1]); return float(2 * stats.t.sf(abs(b[1] / se), 25))
bst = max(rs, key=lambda k: abs(rs[k][0]))
out["tri"] = {"melhor": bst, "ind": {k: {"rho": float(rs[k][0]), "ic": [float(z) for z in np.percentile(cor(rk(dx[k][ib]), rk(y98d[ib])), [2.5, 97.5])], "p": ph[k], "r2_fora": fora([k]), "com_melhor": None if k == bst else [parcial(k, bst), parcial(bst, k)],
              "med": [float(np.median(X[k][:10])), float(np.median(X[k][-10:]))], "p_tend": mk(X[k])["p"]} for k in X}}
CO = np.array(W["umidas"]["calor"]["media"], float); out["periodos"]["calor"] = pm_(CO); out["periodos"]["p_calor"] = mk(CO)["p"]
out["unidades"] = analisar_unidades(ler("umidas_unidades.json"), ler("fogo_mensal_unidades.json"), v("fogo_cobertura", 11) * 1e3, v("cobertura", 11), np.array(out["chuva"]["secos"]["seco"]))
U = ler("umidas_unidades.json")["unidades"]; ta = np.array(U[next(x["id"] for x in ler("fogo_mensal_unidades.json")["unidades"] if x["nome"] == "Parque do Araguaia")]["f"], float)
out["unidades"]["ara"]["fatia"] = [float(100 * ta[w].sum() / fu[w].sum()) for w in (P0, P2)]
Zp = W.get("plataforma"); out["confere"] = Zp and {k: float(np.corrcoef(Zp[k], W["umidas"][k]["media"])[0, 1]) for k in ("chuva", "temp", "dias")}
json.dump(out, open(A.parent / "site/data/umidas.json", "w"), ensure_ascii=False, separators=(",", ":"), allow_nan=False)
if __name__ == "__main__":
    def mostra(o, k=""):
        for a, b in o.items():
            if isinstance(b, dict): mostra(b, k + a + ".")
            elif not (isinstance(b, list) and len(b) > 5): print(k + a, b if not isinstance(b, float) else round(b, 4))
    mostra(out)
