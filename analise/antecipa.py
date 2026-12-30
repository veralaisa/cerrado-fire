"""Os dias sem chuva acumulados até maio, junho ou julho já indicam o fogo do ano nas áreas úmidas?
Janelas definidas antes de olhar o resultado: janeiro a maio, a junho e a julho. Holm nas três. Validação deixando um ano de fora.
Resposta principal: parte das áreas úmidas queimada no ano (não há fogo mensal só na classe 11 pela API). Resposta de apoio: área queimada de agosto a outubro na TI Parque do Araguaia.
Uso: python analise/antecipa.py -> analise/antecipa.json e site/data/antecipa.json"""
import json
from analisar import *
M = np.array(ler("dias_mensal.json")["meses"]); ano = dias; r = {"n_pontos": ler("dias_mensal.json")["n"], "mediana_mes": np.round(np.median(M, 1), 1).tolist()}
ti = next(u for u in ler("fogo_mensal_unidades.json")["unidades"] if u["id"] == "7730f164-a00e-4f36-8404-ba96f22e58bb")
def fora(x, y):  # R² de previsão, ajuste e tendência refeitos sem o ano previsto
    t = np.arange(28.); e, b = [], []
    for i in range(28):
        k = np.arange(28) != i; A2 = np.column_stack([np.ones(28), t, x]); e.append(y[i] - A2[i] @ np.linalg.lstsq(A2[k], y[k], rcond=None)[0]); b.append(y[i] - A2[i, :2] @ np.linalg.lstsq(A2[k, :2], y[k], rcond=None)[0])
    return float(1 - np.sum(np.square(e)) / np.sum(np.square(b)))
def testa(y):
    o = {}
    for n, m in (("maio", 5), ("junho", 6), ("julho", 7)):
        x = M[:m].sum(0); s = stats.spearmanr(det(x), det(y)); g = np.random.default_rng(5); ib = g.integers(0, 28, (4999, 28)); dx_, dy_ = det(x), det(y)
        o[n] = {"rho": float(s[0]), "p": float(s[1]), "ic": np.nanpercentile([stats.spearmanr(dx_[i], dy_[i])[0] for i in ib], [2.5, 97.5]).tolist(), "r2_fora": fora(x, y)}
    for n, h in zip(o, holm([v["p"] for v in o.values()])): o[n]["p_holm"] = float(h)
    return o
r["areas_umidas"] = testa(np.log(u98)); r["mes_a_mes"] = {str(i + 1): float(stats.spearmanr(det(M[i]), y98d)[0]) for i in range(10)}
r["confere_ano"] = float(np.corrcoef(M.sum(0), ano)[0, 1])
r["janela_fogo"] = {n: float(stats.spearmanr(det(M[a - 1:b].sum(0)), y98d)[0]) for n, a, b in (("mai_set", 5, 9), ("ago_out", 8, 10), ("jan_mar", 1, 3))}
r["ti_ago_out"] = testa(np.log(np.array([m[7] + m[8] + m[9] for m in ti["mensal"]], float)[-28:]))
json.dump({"anual": {k: out["tri"]["ind"]["dias"][k] for k in ("rho", "ic", "p")}, **{k: r[k] for k in ("n_pontos", "areas_umidas", "ti_ago_out")}, "set": r["mes_a_mes"]["9"], "mai_set": r["janela_fogo"]["mai_set"]}, open(A.parent / "site/data/antecipa.json", "w"), separators=(",", ":"))
json.dump(r, open(A / "antecipa.json", "w"), ensure_ascii=False, indent=1); print(json.dumps(r, indent=1))
