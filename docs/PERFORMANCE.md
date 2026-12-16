# PERFORMANCE — Orçamentos e validação

Valores são **orçamentos iniciais a validar**, não resultados garantidos. Nenhuma medição existe ainda.

## 1. Orçamentos
| Métrica | Meta | Como medir |
|---|---|---|
| JavaScript inicial | ≤ 200 KB gzip | análise do build (visualizador de bundle + soma dos chunks de entrada gzip) |
| Transferência inicial total | ≤ 500 KB | Lighthouse / DevTools, cache frio, 4G simulado |
| LCP | ≤ 2,5 s | Lighthouse (lab) + `web-vitals` em campo, se adotado |
| INP | ≤ 200 ms | Playwright/trace (lab); `web-vitals` |
| CLS | ≤ 0,1 | Lighthouse |
| Resposta visual a filtros locais | ≤ 100 ms | `performance.mark/measure` em teste Playwright com catálogo completo |

## 2. Estratégias
- Divisão de código por módulo (rota) e por painel; importações seletivas do React Spectrum S2.
- Catálogo em shards estáticos (por geração/região), carregados sob demanda; índice leve inicial (id, nome, dex, geração).
- Sprites sob demanda (lazy, tamanho fixo para evitar CLS, `decoding=async`); sem sprites no caminho crítico além do viewport.
- Virtualização de grade/lista com acessibilidade preservada (APG, `aria-rowcount/posinset` quando aplicável, foco gerenciado).
- Cache: PokéAPI e shards em Cache Storage/IndexedDB com versão; sem requisições duplicadas (dedupe em voo).
- Filtros locais em índice pré-computado; trabalho pesado fora da thread principal se > 50 ms.
- Processamento em massa em scripts de build determinísticos, nunca no cliente.
- Evitar re-render: estado local, seletores, memoização justificada por medição.

## 3. Validação
- Orçamento de bundle verificado no CI/`npm run build` (falha acima do limite).
- Lighthouse e Playwright em perfis desktop e móvel; registrar resultados em `docs/DECISIONS.md` ao primeiro marco.
- Qualquer dependência nova: registrar custo em KB gzip e justificativa.

## 4. Registro de medições
| Data | Build | JS gzip | Transf. total | LCP | INP | CLS | Filtro | Notas |
|---|---|---|---|---|---|---|---|---|
| — | nenhuma | — | — | — | — | — | — | — |
