---
paths:
  - "vite.config.*"
  - "src/**/*.ts"
  - "src/**/*.tsx"
  - "scripts/**"
---

# Regras de desempenho

- Valores e método de medição: docs/PERFORMANCE.md; registre medições na tabela do documento.
- Dependência nova: registre custo em KB gzip e justificativa em docs/DECISIONS.md.
- Importe de forma seletiva; módulos de cada área e o painel contextual via importação dinâmica.
- Catálogo em shards sob demanda; no carregamento inicial, apenas o índice leve.
- Deduplique requisições em voo e cacheie por versão do catálogo.
- Trabalho acima de 50 ms sai da thread principal ou é pré-computado em build.
- Filtros locais operam sobre índice pré-computado, sem recalcular o catálogo.
