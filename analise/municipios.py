"""Tendência da parte queimada das áreas úmidas por município. Uso: python analise/municipios.py baixar | montar   (requer numpy, scipy e shapely)
baixar: API da Plataforma MapBiomas -> dados/municipios.json (ha por ano, só a parte dentro do Cerrado) e dados/municipios_geo.json
  1. lista os municípios que tocam o Cerrado; 2. ranking de 2020 (município inteiro) para descartar os de pouca área úmida sem pedir a série de cada um;
  3. série anual com spatialMethod=intersection (município e bioma). O resultado parcial fica salvo, e uma nova execução continua de onde parou.
montar: Mann-Kendall com bootstrap AR(1), inclinação de Sen e FDR (Benjamini-Hochberg) -> site/data/municipios.json"""
import json, sys
import concurrent.futures as cf
import numpy as np
import shapely
from shapely.geometry import shape
from mapa import A, D, CER, CAMADA, Y, geo, pede, serie
CORTE, TRIAGEM, CAT = 5000, 3500, 230  # ha: média 1985–2025 dentro do Cerrado; município inteiro em 2020; categoria "Municípios (IBGE, 2025)"

def baixar():
    T = []; pg = 1
    while True:
        r = pede("/territories", page=pg, pageSize=1000, categoryId=CAT, intersectsTerritory=CER); T += r["territories"]
        if pg >= r["numberOfPages"]: break
        pg += 1
    k = pede("/statistics/ranking/area", subthemeKey=CAMADA["c"][0], legendKey=CAMADA["c"][1], pixelValue=11, year=2020, territoryCategoryId=CAT, pageSize=2000)
    v = {x["territory"]["id"]: x["value"] for x in k["ranking"]}; C = [t for t in T if v.get(t["id"], 0) >= TRIAGEM]
    f = D / "municipios.json"; S = json.load(open(f)) if f.exists() else {"municipios": {}}; M = S["municipios"]
    S["fonte"] = "API da Plataforma MapBiomas, classe 11, municípios IBGE 2025, só a parte dentro do Cerrado, ha, 1985–2025. f: área queimada; c: extensão"
    S["tocam"] = len(T); print(len(T), "tocam o Cerrado;", len(C), "passam da triagem", flush=True)
    for t in C: M.setdefault(t["id"], {"nome": t["name"]})
    def um(i, c):
        try: M[i][c] = serie(i, c)
        except Exception as e: print("falhou", M[i]["nome"], c, e, flush=True)
    for c, quais in (("c", lambda m: True), ("f", lambda m: np.mean(m.get("c", 0)) >= CORTE)):
        P = [i for i, m in M.items() if c not in m and quais(m)]
        with cf.ThreadPoolExecutor(5) as e:
            for n, _ in enumerate(e.map(lambda i: um(i, c), P), 1):
                if n % 20 == 0 or n == len(P): print(c, n, len(P), flush=True); json.dump(S, open(f, "w"), ensure_ascii=False)
    ids = [i for i, m in M.items() if "f" in m]
    with cf.ThreadPoolExecutor(4) as e: G = list(e.map(geo, ids))
    json.dump({i: json.loads(shapely.to_geojson(shapely.set_precision(g, 0.001))) for i, g in zip(ids, shapely.coverage_simplify(np.array(G), 0.02))}, open(D / "municipios_geo.json", "w")); print("fim", len(ids))
def fdr(ps):  # Benjamini-Hochberg
    p = np.asarray(ps); o = np.argsort(p); q = p[o] * len(p) / np.arange(1, len(p) + 1); out = np.empty(len(p)); out[o] = np.minimum(1, np.minimum.accumulate(q[::-1])[::-1]); return out

def montar():
    from analisar import mk
    S = json.load(open(D / "municipios.json")); g = json.load(open(D / "municipios_geo.json")); cer = shape(json.load(open(D / "bacias_geo.json"))["cerrado"])
    x0, y0, x1, y1 = cer.bounds; W = 520; k = np.cos(np.radians(15)); e = W / ((x1 - x0) * k); R = lambda v: round(float(v), 2)
    def tr(o, a):
        ps = [q for q in getattr(o, "geoms", [o]) if q.geom_type == "Polygon" and q.area > a]
        return "".join("M" + "L".join(f"{(x - x0) * k * e:.1f} {(y1 - y) * e:.1f}" for x, y in r.coords[:-1]) + "Z" for q in ps for r in [q.exterior, *q.interiors])
    M = []
    for i, m in S["municipios"].items():
        if "f" not in m or i not in g: continue
        f, c = np.array(m["f"], float), np.array(m["c"], float); y = 100 * f / np.where(c > 0, c, np.nan); t = mk(y)
        M.append({"nome": m["nome"], "ha": R(c.mean() / 1e3), "t": R(10 * t["sen"]), "p": t["p"], "zeros": int((y < .05).sum()), "y": [R(v) if v < 10 else round(v, 1) for v in y.tolist()], "d": tr(shapely.make_valid(shape(g[i])).intersection(cer), 4e-4)})
    for m, q in zip(M, fdr([m["p"] for m in M])): m["q"] = round(float(q), 4)
    M.sort(key=lambda m: m["q"] < .05)  # os significativos por cima, para o contorno aparecer
    tot = 6.94e6 if not (D.parent.parent / "site/data/umidas.json").exists() else 1e6 * np.mean(json.load(open(D.parent.parent / "site/data/umidas.json"))["ext"])
    o = {"W": W, "H": R((y1 - y0) * e), "corte": CORTE / 1e3, "tocam": S["tocam"], "cobre": R(100 * 1e3 * sum(m["ha"] for m in M) / tot), "cerrado": tr(cer, 4e-3), "mun": M}
    json.dump(o, open(D.parent.parent / "site/data/municipios.json", "w"), ensure_ascii=False, separators=(",", ":"))
    s = [m for m in M if m["q"] < .05]; print(len(M), "mapeados, cobrem", o["cobre"], "%; sobem", sum(m["t"] > 0 for m in M), "caem", sum(m["t"] < 0 for m in M), "zero", sum(m["t"] == 0 for m in M), "| significativos: sobem", sum(m["t"] > 0 for m in s), "caem", sum(m["t"] < 0 for m in s))
    print(np.percentile([m["t"] for m in M], [0, 5, 10, 25, 50, 75, 90, 95, 100])); print([(m["nome"], m["ha"], m["t"], m["q"], m["zeros"]) for m in sorted(s, key=lambda m: -m["ha"])]); print([(m["nome"], m["ha"], m["t"], m["q"]) for m in sorted(M, key=lambda m: -m["ha"])[:12]])
if __name__ == "__main__": {"baixar": baixar, "montar": lambda: montar()}[sys.argv[1]]()
