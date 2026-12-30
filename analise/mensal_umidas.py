"""Dias sem chuva por mês (MapBiomas Atmosfera, Coleção 2) em 100 dos 300 pontos das áreas úmidas. Uso: python analise/mensal_umidas.py PASTA_CACHE
A API responde com erro para novembro e dezembro; a análise usa janeiro a outubro."""
import json, pathlib, sys, time, urllib.parse, urllib.request, concurrent.futures as cf
import numpy as np
D = pathlib.Path(__file__).parent / "dados"; P = pathlib.Path(sys.argv[1]) / "mensal.json"; C = json.loads(P.read_text()) if P.exists() else {}
pts = json.load(open(D / "atmosfera_umidas.json"))["pontos"][1::3]
def um(a):
    m, (la, lo) = a; k = f"{m},{la},{lo}"
    if k in C: return
    q = {"tenantId": "mapbiomas", "region": "brazil", "subthemeKey": "atmosfera-copia-pv0jeu_numero-mensal-de-dias-sem-chuva-7pcbny", "legendKey": "numero-mensal-de-dias-sem-chuva-vwphbm72", "pixelValue": m, "latitude": la, "longitude": lo}  # aqui pixelValue é o mês
    for t in range(6):
        try: r = json.loads(urllib.request.urlopen(urllib.request.Request("https://plataforma.mapbiomas.org/api/v1/brazil/maps/pixel-history?" + urllib.parse.urlencode(q), headers={"User-Agent": "python"}), timeout=60).read().replace(b"NaN", b"null")); break
        except Exception as e:
            if t == 5: print('sem resposta', k, e, flush=True); return
            time.sleep(2 * (t + 1))
    h = {x["year"]: x.get("rawPixelValue") for x in r["history"]}; assert all(x["month"] == m for x in r["history"]); C[k] = [h.get(y) for y in range(1998, 2026)]
T = [(m, p) for p in pts for m in range(1, 11)]
try:
    with cf.ThreadPoolExecutor(6) as e:
        for n, _ in enumerate(e.map(um, T)):
            if n % 100 == 0: P.write_text(json.dumps(C)); print(n, "de", len(T), flush=True)
finally: P.write_text(json.dumps(C))
X = np.array([[[np.nan if v is None else v for v in C.get(f"{m},{a},{b}", [None] * 28)] for m in range(1, 11)] for a, b in pts], float); ok = ~np.isnan(X).any((1, 2))
json.dump({"fonte": "MapBiomas Atmosfera, Coleção 2, dias sem chuva por mês, 1998–2025, API da Plataforma MapBiomas, 30/12/2026", "n": int(ok.sum()), "meses": np.round(X[ok].mean(0), 3).tolist()}, open(D / "dias_mensal.json", "w"), ensure_ascii=False); print("PRONTO", ok.sum())
