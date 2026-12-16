---
paths:
  - "src/domain/**"
  - "src/catalog/**"
  - "src/progress/**"
  - "src/schema/**"
  - "src/data/**"
  - "src/importer/**"
  - "tests/**"
  - "scripts/**"
  - "public/data/**"
---

# Regras de dados e domínio

- Contratos em docs/DATA_SCHEMA.md; mudança de contrato exige atualização do documento e entrada em docs/DECISIONS.md.
- Todo fato do catálogo complementar tem `Evidence` (grade, fontes, data). Sem evidência, o valor é ausente, nunca inferido.
- Regras de transferência e registro são dados versionados, válidas apenas para as condições declaradas; sem regra verificada, o veredito é `unverified` (nao-verificado).
- Scripts de importação: determinísticos (entrada fixa, saída ordenada, hash), sem rede em tempo de execução do app, relatório de lacunas e conflitos.
- Progresso pessoal nunca é apagado ou reescrito por atualização de catálogo; migrações IndexedDB idempotentes e testadas.
- Funções de domínio puras, sem dependência de React ou do DOM.
- Dados de terceiros: armazenar o mínimo necessário, com atribuição, conforme verificação de termos em docs/DATA_SOURCES.md.
