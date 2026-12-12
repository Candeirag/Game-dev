/**
 * Migração do save da versão 13 para a 14 (Fase 9.1): a marca de carreira importada.
 *
 * A versão 14 acrescenta `importedAt`, a data em que a carreira entrou no aparelho por um arquivo
 * importado. Um save de antes não sabe se foi importado: fica com `importedAt: null`, como as
 * carreiras que nasceram no aparelho. A importação de agora em diante marca a data
 * (`importJson`, na store), seja qual for a versão do arquivo.
 *
 * Pode rodar duas vezes sem mudar nada na segunda.
 */
type Loose = Record<string, unknown>;

export function migrateV13(data: Loose): Loose {
  return { ...data, importedAt: typeof data.importedAt === 'string' ? data.importedAt : null };
}
