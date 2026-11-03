# PMP — Instruções para agentes de desenvolvimento

Ao iniciar trabalho no PMP, lê `PMP_CONTEXTO_PARA_CODE.md`,
`Docs/AUDIT_PRO_001_CLOSURE.md` e a documentação específica da tarefa.

- Confirma a branch, HEAD, referência local de origin e working tree. Preserva as alterações locais.
- Limita as mudanças ao âmbito autorizado. Distingue funcionalidades existentes de propostas.
- Mantém FREE-ONLY e o PHOTO-AI automático desativado.
- Reabre P01–P08 apenas com nova evidência de regressão.
- Usa mocks ou emuladores para testes que precisem de Firebase. Exclui produção desses testes.
- Mantém código e documentação coerentes. Atualiza o contexto principal após alterações materiais ao código, arquitetura, funcionalidades, decisões ou testes.
- Trata alteração, commit, push e deploy como etapas separadas. Commit, push e deploy exigem autorização explícita.
