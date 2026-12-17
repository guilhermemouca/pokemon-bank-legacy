---
paths:
  - "**/*.test.ts"
  - "**/*.test.tsx"
  - "tests/**"
  - "e2e/**"
  - "vitest.config.*"
  - "playwright.config.*"
---

# Regras de testes

- Vitest para domínio, catálogo, migrações e componentes; Playwright para fluxos, teclado, temas e acessibilidade.
- Teste regras de origem/transferência por caso, incluindo o caso negativo (condição não atendida) e o resultado `nao-verificado`; não generalize um caso para outras gerações.
- Fixtures de dados Pokémon só com fatos que tenham fonte registrada; marque fixtures sintéticas como tais.
- Testes de interface usam papéis e nomes acessíveis (não seletores de implementação); consulte as referências de teste da Skill `react-spectrum-s2`.
- Fluxos E2E cobrem navegação por teclado e ambos os temas nos módulos implementados.
- Testes de migração: banco da versão anterior preservado após migrar; backup exportado e restaurado resulta em dados idênticos.
- Testes não dependem de rede; PokéAPI é substituída por fixtures.
- Fixtures de progresso sintéticas ficam comentadas como tais; o catálogo semente (`src/catalog/seed`) é a única fonte de fatos nos testes de domínio.
- Testes de interface e verificação manual usam SEMPRE banco isolado (fake-indexeddb no Vitest; no navegador, origem separada `dev-isolated`/porta 5199). Nunca modifique o progresso pessoal real para testar.
