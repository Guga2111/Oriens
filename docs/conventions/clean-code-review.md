Parte de [Clean code e boas práticas — Oriens](clean-code.md).

## 10. Git, commits e PRs

- **Conventional Commits** em inglês, imperativo, com escopo:
  `feat(tasks): add account-scoped labels`, `fix(mcp): …`, `refactor(layout): …`, `docs: …`, `test: …`.
- **Um assunto por commit/PR.** Refatoração separada de mudança de comportamento.
- PR pequeno o bastante para revisar com atenção; entregas grandes quebradas em fases (P0, P1…) com spec.
- Descrição do PR: o quê, por quê, como foi provado (comandos e resultados), riscos e o que ficou de fora.
- Nunca commitar segredos, artefatos de build, `test-results/` ou arquivos locais (`.env`, `*.local`).

## 11. Revisão de código — checklist

**Correção**
- [ ] Faz o que a tarefa pede, e só isso? Casos de borda (vazio, nulo, limite, fuso, concorrência)?

**Segurança**
- [ ] Toda leitura/escrita é escopada pelo dono? IDs vindos do cliente têm posse validada? (IDOR)
- [ ] Entrada validada na fronteira? Nada sensível em log ou resposta?

**Desempenho**
- [ ] Nenhuma consulta em laço (N+1), no back **e** no front? Listagens paginadas?

**Design**
- [ ] Está na camada dona do assunto? Reusa o que existe? Sem abstração especulativa?
- [ ] Frontend: shadcn em vez de HTML cru, tokens em vez de valores literais?

**Qualidade**
- [ ] Nomes claros, funções curtas, sem código morto, sem comentário óbvio?
- [ ] Testes cobrem o comportamento novo e o bug corrigido? Lint e testes passando?
