# Mapeamento de pagamentos

GET /api/partner/v1/merchant/payment_methods, escopo store. Relaciona CASH a money, PIX a pix, CREDIT a credit_card e DEBIT a debit_card. Escolha payment_method_id e, quando necessário, brand_id pertencente ao método; servidor rejeita vínculo de tipo diferente ou bandeira inválida.

Apenas ON_RECEIPT e paymentStatus PENDING podem ser exportados. PAID, UNKNOWN e PREPAID exigem revisão ou são incompatíveis. Nenhuma resposta CW muda pagamento local. Dinheiro exige valor ofertado suficiente; change_for só é enviado quando maior que o total. Soma dos pagamentos coincide com total histórico em centavos. A API não efetua cobranças pelo Passira.

Descrição legada de alguns endpoints ainda menciona X-API-KEY/X-PARTNER-KEY. Apps seguem [OAuth Bearer](https://docs.cardapioweb.com/autenticacao/oauth) e os esquemas gerais OpenAPI; não misturamos as chaves. Confirmar escopos e comportamento no Sandbox real.
