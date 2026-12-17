# RADIO — Pokémon Radio (DESATIVADO desde a v0.3.0)

Desativado na Tarefa 015: nada do Radio aparece na interface pública nem é carregado. O código, o catálogo e os testes foram **preservados**.

## O que permanece
- `src/radio/` — `RadioLauncher`, `RadioPlayer`, `RadioConsent`, `RadioSettings`, `PrivacyNotice`, `catalog`, `queue`, `external`, `youtube`, `prefs`, `useRadioPrefs`.
- `src/catalog/radio/radio.json` e `scripts/radio-catalog.mjs` + `scripts/radio/*` (compilação das faixas oficiais). `tests/radio.test.ts` continua na suíte.
- Preferências já salvas (`settings['radio-prefs']`): **intocadas** — nada as lê, grava ou apaga; continuam nos backups e na restauração.

## O que NÃO acontece
Nenhum módulo/chunk do Radio é importado a partir de `src/main.tsx`/`src/app/*`; portanto o Vite não os inclui no build. Sem requisições ao YouTube/Google, sem iframes, sem instância de reprodução.

## Como reativar
1. `src/app/Shell.tsx`: `const RadioLauncher = lazy(() => import('../radio/RadioLauncher'));`, estado `radioOn` (`useState(false)`) e, no cabeçalho, `<Suspense fallback={null}><RadioLauncher active={radioOn} onActivate={() => setRadioOn(true)} onDeactivate={() => setRadioOn(false)} /></Suspense>` (visível só se `radioPrefs.enabled`).
2. Obter `radioPrefs` no Shell com `useRadioPrefs()` (`src/radio/useRadioPrefs.ts`; autocontido: lê/grava a chave `radio-prefs` direto no banco, normalizando com `normalizeRadioPrefs`). O contexto da aplicação não é necessário.
3. `src/modules/Settings.tsx`: importar e renderizar `RadioSettings` de `../radio/RadioSettings` (seção com o interruptor «Exibir o Pokémon Radio no cabeçalho»; o padrão é desligado).
4. Revalidar: typecheck, `tests/radio.test.ts`, orçamento do JS inicial (ver `docs/PERFORMANCE.md`: ≈ +9 KB gzip de launcher após o shell; player ≈ 32 KB só após o clique) e a verificação de «zero requisições ao YouTube antes do clique».
5. Registrar a decisão em `docs/DECISIONS.md`. Limitações herdadas: ver D-033/D-034 (cobertura de 4 vídeos; o player do YouTube pausa ao ocultar a página).
