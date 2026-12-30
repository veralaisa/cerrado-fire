"""Áreas úmidas queimadas por bacia. Uso: python analise/mapa.py baixar | montar   (requer numpy, scipy e shapely)
baixar: API da Plataforma MapBiomas, bacias da DHN250 nível 3 dentro do Cerrado -> dados/bacias.json (ha por ano) e dados/bacias_geo.json (contornos)
montar: grava site/data/mapa.json
local PASTA_CACHE: site/umidas-local.png, com a máscara da classe 11 em 2025 feita por atmosfera_umidas.py"""
import json, pathlib, sys, time, urllib.parse, urllib.request
import concurrent.futures as cf
import numpy as np
import shapely
from shapely.geometry import shape
A = pathlib.Path(__file__).parent; D = A / "dados"; B = "https://plataforma.mapbiomas.org/api/v1/brazil"; CER = "1-4-3"; TI = "7730f164-a00e-4f36-8404-ba96f22e58bb"
Y = np.arange(1985, 2026); CORTE = 20000  # ha de área úmida (média 1985–2025) para a bacia entrar no mapa
CAMADA = {"f": ("fogo-copia-1h7mac_annual-t5v51p", "coverage-g2x3b21b"), "c": ("coverage_coverage-30m-droufo", "coverage-bypu14")}

def pede(rota, **q):
    u = B + rota + "?" + urllib.parse.urlencode({**q, "tenantId": "mapbiomas"}, doseq=True)
    for t in range(4):
        try: return json.load(urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "python"}), timeout=90))
        except Exception:
            if t == 3: raise
            time.sleep(3 * (t + 1))
geo = lambda i: shapely.make_valid(shape(pede("/territories/geometry", territoryId=i, simplify="true")["geometry"]))

def serie(i, k):
    q = dict(region="brazil", spatialMethod="intersection", subthemeKey=CAMADA[k][0], legendKey=CAMADA[k][1], pixelValue=11, year=Y.tolist(), territoryId=[i, CER])
    while True:
        r = pede("/statistics/area", **q)
        if isinstance(r.get("statistic"), list): break
        while pede(f"/statistics/task/{r['taskID']}")["status"] not in ("success", "exported", "failed", "aborted"): time.sleep(4)
    d = {x["year"][-1]: sum(z["value"] or 0 for z in x["items"]) for x in r["statistic"]}
    return [round(d.get(int(y), 0)) for y in Y]

def baixar():
    cer = geo(CER); L = [t for t in pede("/territories", page=1, pageSize=1000, categoryId=17)["territories"]]; G = {}
    for t in L:
        g = geo(t["id"])
        if g.intersection(cer).area > 0.01: G[t["id"]] = (t["name"], g)
    with cf.ThreadPoolExecutor(4) as e: S = {k: dict(zip(G, e.map(lambda i: serie(i, k), G))) for k in CAMADA}
    guarda(cer, G, S, geo(TI))

def guarda(cer, G, S, ti):
    ids = list(G); p = shapely.coverage_simplify(np.array([G[i][1] for i in ids]), 0.04)  # simplifica sem abrir frestas entre bacias
    c = shapely.simplify(cer, 0.04); m = lambda g: json.loads(shapely.to_geojson(shapely.set_precision(g, 0.001)))
    json.dump({"fonte": "API da Plataforma MapBiomas, 30/12/2026, classe 11, bacia DHN250 nível 3 dentro do Cerrado, ha, 1985–2025. f: área queimada; c: extensão", "bacias": {i: {"nome": G[i][0], "f": S["f"][i], "c": S["c"][i]} for i in ids}}, open(D / "bacias.json", "w"), ensure_ascii=False)
    json.dump({"cerrado": m(c), "ti": m(shapely.simplify(ti, 0.02)), "bacias": {i: m(shapely.make_valid(g).intersection(c)) for i, g in zip(ids, p)}}, open(D / "bacias_geo.json", "w"))

def montar():
    d = json.load(open(D / "bacias.json"))["bacias"]; g = json.load(open(D / "bacias_geo.json")); cer = shape(g["cerrado"]); x0, y0, x1, y1 = cer.bounds; W = 400; e = W / ((x1 - x0) * np.cos(np.radians(15)))
    P = lambda x, y: f"{(x - x0) * np.cos(np.radians(15)) * e:.1f} {(y1 - y) * e:.1f}"
    def tr(o):
        o = shape(o); ps = [q for q in getattr(o, "geoms", [o]) if q.geom_type == "Polygon" and q.area > 0.004]
        return "".join("M" + "L".join(P(*c[:2]) for c in r.coords[:-1]) + "Z" for q in ps for r in [q.exterior, *q.interiors])
    per = lambda v, a, b: float(np.median(v[(Y >= a) & (Y <= b)])); L = []; tot = [[0, 0], [0, 0]]
    for i, b in d.items():
        f, c = np.array(b["f"], float), np.array(b["c"], float); ok = c.mean() >= CORTE; pct = 100 * f / np.where(c > 0, c, np.nan)
        L.append({"nome": b["nome"], "d": tr(g["bacias"][i]), "ha": round(c.mean() / 1e3, 1), "m": round(f[Y >= 2015].mean() / 1e3, 1), **({"v": [round(per(pct, 1985, 1994), 1), round(per(pct, 2015, 2025), 1)], "f": [round(per(f, 1985, 1994) / 1e3, 1), round(per(f, 2015, 2025) / 1e3, 1)]} if ok else {})})
    T = sum(np.array(b["c"], float) for b in d.values()); F = sum(np.array(b["f"], float) for b in d.values()); vis = [b for b in d.values() if np.mean(b["c"]) >= CORTE]
    o = {"W": W, "H": round((y1 - y0) * e, 1), "corte": CORTE / 1e3, "bacias": L, "cerrado": tr(g["cerrado"]), "ti": tr(g["ti"]), "cobre": float(sum(np.mean(b["c"]) for b in vis) / T.mean())}
    json.dump(o, open(A.parent / "site/data/mapa.json", "w"), ensure_ascii=False, separators=(",", ":"))
    V = [b for b in L if "v" in b]; print(len(L), len(V), "cobre", o["cobre"], "subiu", sum(b["v"][1] > b["v"][0] for b in V), "total Mha", T[[0, -1]] / 1e6, F[[0, -1]] / 1e6)
    for b in sorted(V, key=lambda b: -b["f"][1])[:12]: print(b["nome"], b["ha"], b["v"], b["f"])
    print(np.percentile([x for b in V for x in b["v"]], [0, 10, 25, 50, 75, 90, 100]))
def local():
    """Parte de cada célula de cerca de 2,5 km coberta por áreas úmidas, na mesma projeção do mapa."""
    from PIL import Image
    m = np.load(pathlib.Path(sys.argv[2]) / "m2025.npy"); g = json.load(open(D / "bacias_geo.json")); cer = shape(g["cerrado"]); x0, y0, x1, y1 = cer.bounds; H, W = m.shape
    R = 20037508.342789244; lado = 2 * R / 256; bruto = json.load(open(sys.argv[3]))["geometry"]; c = shape(bruto).bounds; t = lambda v: int((v + R) / lado)
    mx = lambda lo: lo * R / 180; my = lambda la: np.log(np.tan(np.pi / 4 + np.radians(la) / 2)) * 6378137
    ox, oy = -R + t(mx(c[0])) * lado, R - (255 - t(my(c[3]))) * lado; px = lado / 256; i, j = np.nonzero(m)
    lon = (ox + (j + .5) * px) / R * 180; lat = np.degrees(2 * np.arctan(np.exp((oy - (i + .5) * px) / 6378137)) - np.pi / 2); w, k = 800, np.cos(np.radians(15)); e = w / ((x1 - x0) * k); h = round((y1 - y0) * e)
    dentro = shapely.contains_xy(shapely.buffer(cer, .02), lon, lat); a, b = ((lon - x0) * k * e).astype(int), ((y1 - lat) * e).astype(int); ok = dentro & (a >= 0) & (a < w) & (b >= 0) & (b < h); n = np.zeros((h, w)); np.add.at(n, (b[ok], a[ok]), 1)
    la = y1 - (np.arange(h) + .5) / e; f = n * (px * np.cos(np.radians(la))[:, None]) ** 2 / ((111320 * np.cos(np.radians(la))[:, None] / (k * e)) * (110600 / e))
    al = np.where(n > 0, np.clip(.55 + .45 * np.sqrt(np.clip(f, 0, 1)), 0, 1), 0); im = np.zeros((h, w, 4), np.uint8); im[..., :3] = (81, 151, 153); im[..., 3] = al * 255
    Image.fromarray(im).quantize(32).save(A.parent / "site/umidas-local.png", optimize=True); print(w, h, "Mha", (f * (111320 * np.cos(np.radians(la))[:, None] / (k * e)) * (110600 / e)).sum() / 1e10)
if __name__ == "__main__": {"baixar": baixar, "montar": montar, "local": local}[sys.argv[1]]()
