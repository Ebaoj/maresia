// esqueleto (o teste vem antes): docs/specs/2026-12-10-medidor-repetivel.md
export const criarMedicaoAoVivo = () => ({ ativo: false, pronto: Promise.resolve(), antes: () => 0, depois() {} })
