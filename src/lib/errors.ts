/** Erro de regra de negócio: vira `{ erro, ...extra }` com o status indicado. */
export class AppError extends Error {
  constructor(
    public readonly code: string,
    public readonly status: number,
    public readonly extra: Record<string, unknown> = {},
  ) {
    super(code);
  }
}
