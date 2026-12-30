"""Áreas úmidas dentro de UCs e TIs e o caso da TI Parque do Araguaia (MIF desde 2015)."""
import numpy as np
from scipy import stats
Y = np.arange(1985, 2026); P1, P2 = (Y >= 2004) & (Y <= 2013), Y >= 2015
# fora do Cerrado, versões antigas do mesmo limite, sobreposição com outra unidade ou menores que 10 mil ha
FORA = {"São Marcos - RR", "Pequizal do Naruvôtu", "Pequizal", "Inawebohona", "Kanela", "Porquinhos", "PARQUE NACIONAL DO ARAGUAIA"}
MIF = {"Xerente", "Kraolandia", "ESTAÇÃO ECOLÓGICA SERRA GERAL DO TOCANTINS", "PARQUE ESTADUAL DO JALAPÃO", "PARQUE NACIONAL DA CHAPADA DAS MESAS"}   # demais áreas com MIF documentado
def por_epoca(x, seco):
    """Área queimada por época (mil ha/ano), todos os anos e só anos secos: 2004–2013 e 2015–2025."""
    o = {"serie": {k: np.round(x[:, a:b].sum(1) / 1e3, 1).tolist() for k, (a, b) in (("cedo", (4, 7)), ("tarde", (7, 10)))}}
    for k, (a, b) in (("cedo", (4, 7)), ("tarde", (7, 10))):
        z = x[:, a:b].sum(1) / 1e3; f = lambda u, w: [float(z[u].mean()), float(z[w].mean()), float(stats.mannwhitneyu(z[u], z[w]).pvalue)]
        o[k] = f(P1, P2); o[k + "_secos"] = f(P1 & seco, P2 & seco) + [int((P1 & seco).sum()), int((P2 & seco).sum())]
    return o
def analisar_unidades(W, M, F, C, seco):
    U = [d for d in M["unidades"] if d["cat"] in ("UC", "TI") and d["nome"] not in FORA and d["area"] >= 1e4 and not (d["nome"] == "Bacurizinho" and d["area"] < 1e5)]
    w = W["unidades"]; f = np.array([w[d["id"]]["f"] for d in U], float); c = np.array([w[d["id"]]["c"] for d in U], float); m = {d["nome"]: np.array(d["mensal"], float) for d in M["unidades"]}
    a = next(i for i, d in enumerate(U) if d["nome"] == "Parque do Araguaia"); x = m["Parque do Araguaia"]
    cedo, tarde = x[:, 4:7].sum(1), x[:, 7:10].sum(1); part = 100 * cedo / (cedo + tarde); q = 100 * f[a] / c[a]
    R = m["Cerrado"] - sum(np.array(d["mensal"], float) for d in U); pr = 100 * R[:, 4:7].sum(1) / R[:, 4:10].sum(1)
    par = lambda v: {"antes": float(v[P1].mean()), "depois": float(v[P2].mean()), "p": float(stats.mannwhitneyu(v[P1], v[P2]).pvalue)}
    return {"n": len(U), "area": float(100 * c.sum() / C.sum()), "fogo": float(100 * f.sum() / F.sum()),
            "ara": {"outras_max": max(100 * sum(w[d["id"]]["f"]) / m[d["nome"]].sum() for d in M["unidades"] if d["id"] in w and d["nome"] in MIF), "parte_cerrado": float(100 * c[a].sum() / C.sum()), "umida": float(100 * c[a].mean() / U[a]["area"]), "fogo_umido": float(100 * f[a].sum() / x.sum()),
                    "cedo": np.round(part, 2).tolist(), "queima": np.round(q, 2).tolist(), "m_cedo": par(part), "m_queima": par(q), "m_tarde": par(100 * tarde / U[a]["area"]), "m_cedo_fora": par(pr), "m_dif": par(part - pr),
                    "mha": por_epoca(x, seco), "viz": por_epoca(m["PARQUE NACIONAL DO ARAGUAIA"], seco), "secos": [float(np.median(q[~seco])), float(np.median(q[seco]))], "p_secos": float(stats.mannwhitneyu(q[seco], q[~seco]).pvalue)}}
