# DECISIONS — Registro de decisões

Formato: ID, data, decisão, motivo, consequências. Decisões novas entram no fim da seção.

## Decisões

### D-001 — Stack (2026-12-16)
React + TypeScript + Vite; React Spectrum S2 como único design system; IndexedDB para dados pessoais; hospedagem estática (GitHub Pages); Vitest e Playwright como candidatos de teste.
Motivo: requisitos do CLAUDE.md e da Tarefa 001. Excluídos sem necessidade comprovada: backend, Next.js, Redux, Tailwind.
Consequência: `base` do Vite configurável para subcaminho do GitHub Pages; roteamento compatível com hospedagem estática (hash ou fallback 404).

### D-002 — Separação de camadas (2026-12-16)
Interface / domínio (motor de regras) / catálogo / progresso pessoal em módulos distintos; catálogo imutável e versionado, progresso referencia IDs. Ver DATA_SCHEMA.md.

### D-003 — Sem módulos Living Dex convencional e Origin Mark Living Dex (2026-12-16)
Origin Living Dex é o único módulo de coleção por espécie/forma.

### D-004 — Evidência explícita (2026-12-16)
Todo fato do catálogo complementar carrega `status` (confirmed/hypothesis/missing/conflicting), fontes e data. Regras de transferência sem verificação resultam em `nao-verificado`, nunca `permitido`.

### D-005 — Skill React Spectrum S2 instalada localmente (2026-12-16)
Instalada via `npx skills add https://react-spectrum.adobe.com --skill react-spectrum-s2` em `.agents/skills/react-spectrum-s2`, com link em `.claude/skills/`; hash em `skills-lock.json`. Nada fora do projeto foi alterado.
Observação: o `.claude/skills/react-spectrum-s2` é um link simbólico com caminho absoluto; pode precisar ser recriado se o projeto for movido.

### D-006 — Orçamentos de desempenho (2026-12-16)
Adotados como orçamentos iniciais a validar (PERFORMANCE.md).

### D-007 — Regras com escopo e repositório local (2026-12-16)
Regras específicas em `.claude/rules/*.md` com `paths`, sem duplicar o CLAUDE.md; roadmap em ROADMAP.md; referências em REFERENCES.md. Repositório Git inicializado apenas localmente, sem remoto, sem commits e sem push.

## Pendências (perguntas em aberto)
1. Caso Caterpie (Time Capsule/VC/Poké Transporter): verificar mecânica antes de modelar a regra.
2. Origens de Mew por geração/versão.
3. Fonte oficial da lista de HOME Challenges e dos critérios de registro de movimentos/habilidades.
4. Termos de uso e licenças das fontes (PokéAPI, Bulbapedia, Serebii, PokémonDB, altissimo1) antes de gerar catálogo.
5. Comunicado oficial do encerramento do Bank (datas e efeitos).
6. Estratégia de roteamento no GitHub Pages (hash × fallback).
7. Biblioteca de virtualização compatível com acessibilidade (ou a nativa do React Spectrum/React Aria `Virtualizer`).
8. Gerenciador de pacotes e versões fixas do React Spectrum S2.
9. Controle de versão: repositório local inicializado (D-007); falta decidir o primeiro commit e a convenção de branches.
10. Texto da tarefa 001 terminava em "Solicite" (aparentemente truncado); nenhuma solicitação adicional foi assumida.

## Limitações conhecidas desta etapa
Sem pesquisa externa, nenhuma informação de domínio Pokémon foi verificada; sem código; sem testes.
