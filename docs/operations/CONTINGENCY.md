# Contingência operacional

1. Confirmar se o pedido foi salvo localmente e identificar número, loja e referência de integração.
2. Administrador pausa sincronização e verifica fila/última comunicação. O atendimento local continua conforme horários e pausa comercial própria.
3. Para UNKNOWN, consultar reconciliação e conferir painel CW. Ausência no polling limitado não comprova que o fornecedor não recebeu.
4. Usar procedimento manual combinado com o restaurante, documentando quem conferiu. Nunca cadastrar outra cópia sem verificar o fornecedor.
5. Corrigir catálogo, vínculo, pagamento ou endereço apenas quando o envio ainda não iniciou. Dados enviados não são editados para contornar a referência estável.
6. Após reconectar/retomar, conferir somente novos pedidos e operações seguras. Esgotamento de tentativas não deve ser contornado com SQL direto.
7. Falhas de impressão e dúvidas 3LM seguem operação manual; não declarar saída física sem conferência.

Tokens, corpos completos, dados pessoais e segredos não devem entrar em chamados. Use códigos seguros e referências internas. [ERROR-RECOVERY](../integrations/cardapio-web/ERROR-RECOVERY.md).
