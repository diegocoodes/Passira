import { HttpError } from '@/server/auth';

export class CardapioWebError extends HttpError {
  constructor(public code: string, status: number, message: string, public retryAfterSeconds?: number) {
    super(status, message);
  }
}
export const unavailable = () => new CardapioWebError('CARDAPIO_WEB_NOT_CONFIGURED', 503,
  'Cardápio Web indisponível. Revise a ativação, a URL pública, o client_id e a chave de criptografia no servidor.');
export function safeIntegrationError(error: unknown) {
  return error instanceof CardapioWebError ? error
    : new CardapioWebError('CARDAPIO_WEB_INTERNAL_ERROR', 500, 'Não foi possível concluir a operação com o Cardápio Web.');
}
