// esqueleto (vermelho do SDD): a implementação vem no commit feat
export const VERSAO = 1
export const CHAVE = ''
export const MIGRACOES = {}
export function migrar() { return { ok: false, save: null, aplicadas: [], motivo: '' } }
export class EstadoHistoria {
  constructor() { this.marcas = {} }
  carregar() { return { ok: false } }
  salvar() {}
  ler() { return undefined }
  marcar() {}
  somar() {}
  zerar() {}
}
