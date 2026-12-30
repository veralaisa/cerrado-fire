"""Clima do MapBiomas Atmosfera (Coleção 2) no entorno das áreas úmidas do Cerrado, pela API pública da Plataforma.
Uso: python analise/atmosfera_umidas.py contorno.json PASTA_CACHE
1. Máscara fixa: classe 11 (Coleção 11) de 1985, 2005 e 2025, dos blocos do mapa em zoom 8 (cerca de 600 m), dentro do bioma.
2. Amostra sistemática de N pontos nas áreas úmidas, em ordem espacial: cada ponto representa a mesma área úmida.
3. Valor original (rawPixelValue) de cada variável em cada ponto (chuva, temperatura média e máxima, dias sem chuva e de onda de calor); a série é a média dos pontos. Pixel do Atmosfera: cerca de 11 km.
Pontos no Cerrado todo servem de conferência com o factsheet."""
import sys, json, io, time, pathlib, urllib.request, urllib.parse, concurrent.futures as cf
import numpy as np
from PIL import Image
from rasterio.features import rasterize
from rasterio.transform import from_bounds
from rasterio.warp import transform_geom
B = "https://plataforma.mapbiomas.org/api/v1/brazil/maps/"; P = pathlib.Path(sys.argv[2]); P.mkdir(exist_ok=True); Z = 8; K = 2 ** Z; R = 20037508.342789244; N, NC = 300, 150
VAR = {"chuva": ("annual-precipitation-36tqw9", "annual-precipitation-rw7fup"), "temp": ("annual-mean-surface-temperature-7fvurb", "annual-land-surface-temperature-4y02oq"),
       "dias": ("annual-number-of-days-without-rain-ti4pvs", "annual-number-of-days-without-rain-lsxawv"),
       "tmax": ("temperatura-maxima-anual-do-ar-eqvo0d", None), "calor": ("dias-de-onda-de-calor-anual-rpt2ok", None)}   # None: legenda lida da API
for v, (s, l) in VAR.items():
    if not l: VAR[v] = (s, json.loads(urllib.request.urlopen(B.replace("maps/", "legends") + "?tenantId=mapbiomas&subthemeKey=atmosfera-copia-pv0jeu_" + s, timeout=60).read())["legends"][0]["key"])
SAIDA = pathlib.Path(__file__).parent / "dados/atmosfera_umidas.json"   # "plataforma": média pelo cruzamento da própria Plataforma, guardada como conferência
def baixa(u, q=None):
    if q: u += "?" + urllib.parse.urlencode({"tenantId": "mapbiomas", "region": "brazil", **q})
    for k in range(6):
        try: return urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "python"}), timeout=90).read()
        except Exception as e: erro = e; time.sleep(2 * (k + 1))
    raise RuntimeError(f"{u[:120]} {erro}")
geo = json.load(open(sys.argv[1]))["geometry"]; merc = transform_geom("EPSG:4326", "EPSG:3857", geo)
def lista(c): return [c] if isinstance(c[0], (int, float)) else [x for y in c for x in lista(y)]
xy = np.array([p[:2] for p in lista(merc["coordinates"])]); t = lambda v: ((v + R) / (2 * R) * K).astype(int)
x0, x1 = t(xy[:, 0].min(keepdims=True))[0], t(xy[:, 0].max(keepdims=True))[0]; y0, y1 = K - 1 - t(xy[:, 1].max(keepdims=True))[0], K - 1 - t(xy[:, 1].min(keepdims=True))[0]
H, W = (y1 - y0 + 1) * 256, (x1 - x0 + 1) * 256; lado = 2 * R / K; tr = from_bounds(-R + x0 * lado, R - (y1 + 1) * lado, -R + (x1 + 1) * lado, R - y0 * lado, W, H)
bioma = rasterize([(merc, 1)], out_shape=(H, W), transform=tr).astype(bool)
def mascara(ano):
    f = P / f"m{ano}.npy"
    if f.exists(): return np.load(f)
    u = json.loads(baixa(B + "map", {"subthemeKey": "coverage_coverage-30m-droufo", "legendKey": "coverage-bypu14", "pixelValue": 11, "year": ano}))["url"]; m = np.zeros((H, W), bool)
    def um(a):
        x, y = a; i = Image.open(io.BytesIO(baixa(u.replace("{z}", str(Z)).replace("{x}", str(x)).replace("{y}", str(y))))).convert("RGBA").resize((256, 256), 0)
        m[(y - y0) * 256:(y - y0 + 1) * 256, (x - x0) * 256:(x - x0 + 1) * 256] = np.array(i)[..., 3] > 0
    with cf.ThreadPoolExecutor(8) as e: list(e.map(um, [(x, y) for x in range(x0, x1 + 1) for y in range(y0, y1 + 1)]))
    np.save(f, m); return m
yy = tr.f + tr.e * (np.arange(H) + .5); lat = np.degrees(2 * np.arctan(np.exp(yy / 6378137)) - np.pi / 2); lon = np.degrees((tr.c + tr.a * (np.arange(W) + .5)) / 6378137); ha = (tr.a * np.cos(np.radians(lat))) ** 2 / 1e4
M = {a: mascara(a) & bioma for a in (1985, 2005, 2025)}; area = {a: float((m * ha[:, None]).sum() / 1e6) for a, m in M.items()}; print("área úmida na máscara, Mha", area, flush=True)
peso = sum(m.astype(float) for m in M.values()) / 3 * ha[:, None]
def amostra(w, n, semente):   # sistemática, proporcional ao peso, percorrendo faixas de 0,5° em ziguezague
    i, j = np.nonzero(w); fx = np.floor(-lat[i] / .5).astype(int); o = np.lexsort((np.where(fx % 2, -lon[j], lon[j]), fx)); i, j = i[o], j[o]; c = np.cumsum(w[i, j]); k = np.searchsorted(c, (np.arange(n) + np.random.default_rng(semente).random()) * c[-1] / n)
    return [(round(float(lat[a]), 4), round(float(lon[b]), 4)) for a, b in zip(i[k], j[k])]
pts = {"umidas": amostra(peso, N, 1), "cerrado": amostra(bioma * ha[:, None], NC, 2)}
cache = P / "hist.json"; C = json.loads(cache.read_text()) if cache.exists() else {}
def hist(a):
    v, (la, lo) = a; k = f"{v},{la},{lo}"
    if k in C: return
    s, l = VAR[v]; r = json.loads(baixa(B + "pixel-history", {"subthemeKey": "atmosfera-copia-pv0jeu_" + s, "legendKey": l, "pixelValue": 1, "latitude": la, "longitude": lo}).replace(b"NaN", b"null"))
    C[k] = {str(h["year"]): h.get("rawPixelValue") for h in r["history"]}
T = [(v, p) for v in VAR for p in pts["umidas"]] + [(v, p) for v in ("chuva", "temp", "dias") for p in pts["cerrado"]]
try:
    with cf.ThreadPoolExecutor(6) as e:
        for n, _ in enumerate(e.map(hist, T)):
            if n % 60 == 0: cache.write_text(json.dumps(C)); print(n, "de", len(T), flush=True)
finally: cache.write_text(json.dumps(C))
def serie(v, onde):
    anos = range(1985 if v != "dias" else 1998, 2026); X = np.array([[C[f"{v},{a},{b}"].get(str(y)) if C[f"{v},{a},{b}"].get(str(y)) is not None else np.nan for y in anos] for a, b in pts[onde]], float); ok = ~np.isnan(X).any(1); X = X[ok]
    an = X - X.mean(1, keepdims=True); return {"media": np.round(X.mean(0), 3).tolist(), "n": int(ok.sum()), "erro": round(float((an.std(0, ddof=1) / np.sqrt(len(X))).mean()), 3)}
json.dump({"fonte": "MapBiomas Atmosfera, Coleção 2, valores originais por ponto, API da Plataforma MapBiomas, 30/12/2026", "area_mascara_mha": area, "pontos": pts["umidas"],
           "plataforma": (json.load(open(SAIDA)) if SAIDA.exists() else {}).get("plataforma"),
           **{o: {v: serie(v, o) for v in VAR if o == "umidas" or v not in ("tmax", "calor")} for o in pts}}, open(SAIDA.with_suffix(".tmp"), "w"), ensure_ascii=False); SAIDA.with_suffix(".tmp").replace(SAIDA); print("PRONTO")
