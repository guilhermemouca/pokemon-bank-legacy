---
paths:
  - "src/**/*.tsx"
  - "src/**/*.css"
  - "src/ui/**"
---

# Regras de interface

- Antes de criar ou alterar componente, consulte a Skill `react-spectrum-s2` e a referência do componente correspondente.
- Use o componente oficial S2 e style macro/tokens; estilos inline e cores literais só com justificativa registrada.
- Aplique os critérios D-01 a D-15 de docs/DESIGN.md; novo componente customizado só se não houver equivalente oficial.
- Estados de evidência (Confirmado, Hipótese, Ausente, Conflitante) sempre com texto, nunca só cor.
- Sprites: dimensões fixas, `alt` significativo ou vazio se decorativo, carregamento sob demanda.
- Coleções grandes: virtualização com foco e semântica preservados.
- Componentes de UI não contêm regras de domínio; consomem funções da camada de domínio.
