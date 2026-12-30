# Fogo Áreas Úmidas Cerrado

Página estática sobre fogo, seca e calor nas áreas úmidas do Cerrado (campo alagado e área pantanosa), 1985 a 2025. Análise em andamento. Não há build nem chave de acesso.

- `site/`: página publicada pelo GitHub Pages a cada push na `main`. `js/umidas.js` monta os gráficos com `data/umidas.json`; `js/api.js` confere os valores de fogo com a API da Plataforma MapBiomas
- `analise/analisar.py`: refaz as estatísticas (`python analise/analisar.py`, com numpy e scipy); usa `unidades.py`
- `analise/atmosfera_umidas.py`: chuva, temperatura e dias sem chuva do MapBiomas Atmosfera em pontos dentro das áreas úmidas
- `analise/municipios.py`: tendência da parte queimada das áreas úmidas por município (`baixar` e `montar`); grava `site/data/municipios.json`
- `analise/mapa.py`: onde estão as áreas úmidas (`site/umidas-local.png`) e as séries por bacia, hoje fora da página
- `analise/mensal_umidas.py`: dias sem chuva por mês nos pontos das áreas úmidas
- `analise/antecipa.py`: testa se os dias sem chuva até maio, junho ou julho antecipam o fogo do ano
- `analise/araguaia.py`: TI e PN do Araguaia e demais áreas úmidas, ano seco por fase dos satélites e correção dos testes do painel
- `analise/participacao.json`: participação das áreas úmidas no fogo do Cerrado, calculada e fora da página
- `analise/dados/`: respostas da API em 29 e 30/12/2026

Para testar no computador: `python -m http.server -d site 8000`. A página pede aos buscadores que não a indexem (`noindex` em `site/index.html`).
