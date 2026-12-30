# Pokémon Bank Legacy — Instruções para o Codex

## Regras compartilhadas

- Leia [CLAUDE.md](CLAUDE.md) e siga as regras de projeto aplicáveis, incluindo escopo, arquitetura, fontes, validação, publicação e comunicação. Configurações e instruções operacionais específicas do Claude Code pertencem ao Claude Code.
- Consulte as regras de [interface](.claude/rules/ui.md), [dados e domínio](.claude/rules/data.md), [desempenho](.claude/rules/performance.md) e [testes](.claude/rules/testing.md) conforme a tarefa. Use os padrões `paths` no início de cada arquivo para identificar quando a regra se aplica.
- Consulte em [docs/](docs/) apenas os documentos pertinentes, conforme as referências de `CLAUDE.md` e das regras por caminho. Use os arquivos compartilhados para requisitos, contratos e decisões. Mantenha um único catálogo, uma única documentação de projeto e um único registro de decisões.

## Preservação e skills

- Preserve `CLAUDE.md`, todo o diretório `.claude/` (incluindo regras, skills e configurações), `.agents/skills/`, `skills-lock.json`, os links simbólicos e junções existentes e quaisquer outras configurações específicas do Claude Code, inclusive globais. Não exclua, mova, renomeie, substitua ou modifique esses itens.
- Reutilize as skills compatíveis em `.agents/skills/`, como [react-spectrum-s2](.agents/skills/react-spectrum-s2/SKILL.md) para tarefas de interface pertinentes. Se uma skill necessária for incompatível, informe o problema ao usuário antes de realizar qualquer alteração. Não reinstale skills existentes nem altere seus vínculos.
- Mantenha instruções e configurações exclusivas do Codex em arquivos próprios do Codex.

## Trabalho simultâneo

- Execute `git status --short --branch --untracked-files=all` antes de iniciar cada tarefa. Preserve alterações não commitadas de outros agentes, inclusive arquivos não rastreados.
- Antes de cada edição, confira se o arquivo mudou desde a última leitura. Se mudou, releia e preserve as mudanças existentes. Se houver sobreposição que impeça uma edição segura, interrompa apenas a parte afetada, informe o usuário e prossiga com o trabalho independente.
- Nunca execute `git reset --hard`, `git clean` ou `git stash`. Não sobrescreva automaticamente trabalho alheio.
- Antes de um commit, confira o diff preparado e inclua somente alterações da tarefa atual.
