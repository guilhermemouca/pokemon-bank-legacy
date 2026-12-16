# REFERENCES — Referências de design, ergonomia, acessibilidade e desenvolvimento

Status: **Consultado** = conteúdo efetivamente lido; **Não consultado** = apenas listado. Referências de domínio Pokémon ficam em DATA_SOURCES.md.
Verificação de datas: nenhuma referência de design/acessibilidade foi aberta; referências de PWA/armazenamento/desempenho/hospedagem abaixo foram abertas em 2026-12-16 (Tarefa 002-B).

## Design e componentes
| Referência | URL | Status | Uso |
|---|---|---|---|
| Adobe Spectrum | https://spectrum.adobe.com/ | Não consultado | princípios e tokens |
| React Spectrum | https://react-spectrum.adobe.com/ | Não consultado | componentes S2 |
| React Spectrum para IA | https://react-spectrum.adobe.com/ai | Não consultado | orientação para agentes |
| Skill `react-spectrum-s2` (local) | `.agents/skills/react-spectrum-s2/` | Parcial: instalada; só o cabeçalho de SKILL.md foi lido | consulta pontual por componente |

## Acessibilidade
| Referência | URL | Status |
|---|---|---|
| WCAG 2.2 | https://www.w3.org/TR/WCAG22/ | Não consultado |
| WAI-ARIA APG | https://www.w3.org/WAI/ARIA/apg/ | Não consultado |

## Usabilidade e ergonomia
| Referência | URL | Status |
|---|---|---|
| 10 heurísticas de Nielsen | https://www.nngroup.com/articles/ten-usability-heuristics/ | Não consultado |
| ISO 9241-11 (usabilidade) | norma paga | Não consultado |
| ISO 9241-110 (princípios de interação) | norma paga | Não consultado |
| ISO 9241-112 (apresentação da informação) | norma paga | Não consultado |
| ISO 9241-115 (interação com dados) | norma paga | Não consultado |

Os critérios de DESIGN.md citam esses documentos por conhecimento geral, não por leitura; revisar após consulta.

## Desenvolvimento
| Referência | URL | Status |
|---|---|---|
| MDN Web Docs | https://developer.mozilla.org/ | Não consultado |

## PWA, armazenamento, desempenho e hospedagem (Tarefa 002-B, consulta em 2026-12-16)
| Referência | URL | Status | Uso / o que foi lido |
|---|---|---|---|
| MDN — Making PWAs installable | https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable | **Consultado** | manifesto (name, ícones 192/512, start_url, display), HTTPS obrigatório |
| MDN — Storage quotas and eviction criteria | https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria | **Consultado (parcial)** | cota/eviction **por origem**; armazenamento *best-effort* × persistente |
| Vite — Deploying a Static Site (GitHub Pages) | https://vite.dev/guide/static-deploy.html | **Consultado (seção GitHub Pages)** | `base: '/<REPO>/'`; fonte "GitHub Actions"; exemplo de workflow |
| web.dev — Web Vitals | https://web.dev/articles/vitals | **Consultado (parcial)** | LCP ≤ 2,5 s, INP ≤ 200 ms, CLS ≤ 0,1 no p75 |
| MDN — Progressive web apps (guia) | https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps | Não consultado | |
| MDN — Service Worker API | https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API | Não consultado | ciclo de vida/atualização a confirmar |
| MDN — Cache | https://developer.mozilla.org/en-US/docs/Web/API/Cache | Não consultado | |
| MDN — IndexedDB API | https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API | Não consultado | |
| GitHub Docs — Pages | https://docs.github.com/en/pages | **Não consultado** | limites e requisitos do plano a verificar |

## Pendências
Consultar, na ordem: WCAG 2.2 (critérios citados em DESIGN.md), APG (padrões de grid/listbox/dialog), React Spectrum (coleções e style macro), Nielsen, MDN (Service Worker, IndexedDB, Cache Storage), GitHub Docs (Pages). Ao consultar, atualizar o status e a data aqui.
