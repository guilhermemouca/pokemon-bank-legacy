# Backup dos estilos visuais (v1.5.0)

Cópia dos arquivos que davam ao site os estilos **Pokémon GO**, **Pokémon HOME**, **Nintendo 3DS** e **Pokémon Scarlet**, retirados na v1.6.0 (docs/DECISIONS.md, D-066). Nada aqui entra no build.

- Origem: commit `c8dadb5` (v1.5.0). Os caminhos repetem os do projeto.
- `src/themes.css` traz os quatro estilos inteiros; os demais arquivos mostram onde eles se ligavam.

## Como restaurar

1. Copie `src/themes.css` de volta e importe em `src/main.tsx`, depois de `index.css`.
2. Em `src/app/context.tsx`, devolva o campo `appearance` a `Prefs`.
3. Em `src/app/Shell.tsx`, ponha `data-look={prefs.appearance ?? 'classic'}` ao lado de `data-scheme`.
4. Em `src/index.css`, devolva as linhas `[data-look="…"] { --accent-ui: … }`.
5. Devolva a escolha de estilo em `ThemePicker.tsx`, `AppearanceSettings.tsx` e `labels.ts`.

Os outros arquivos mudaram depois da v1.5.0: compare antes de sobrescrever. O estilo que cada pessoa usava continua salvo em `settings['prefs'].appearance`, sem efeito.
