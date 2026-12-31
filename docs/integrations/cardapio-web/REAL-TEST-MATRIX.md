# Matriz de testes locais e reais

Não executar esta matriz em lote contra a API externa. Todos os cenários automatizados usam dados sintéticos, banco descartável e provider interceptado. O status local não equivale ao status real.

| Caso | Cenário | Evidência automatizada | Resultado local | Resultado externo | Próxima ação |
| --- | --- | --- | --- | --- | --- |
| 01 | Coca 850 + 500 = 1350 | homologation, orçamento/mapper e navegador | APROVADO LOCALMENTE | NÃO EXECUTADO | Auditar pedido e aprovar ID |
| 02 | Calabresa 3990 + 500 = 4490 | quatro composições com fixture isolado | APROVADO LOCALMENTE | BLOQUEADO | Resolver divergência comercial 5999 x 3990 sem alterar preço |
| 03 | Mussarela 3590 + borda 800 + 500 = 4890 | mesmo serviço, adicionais SUM | APROVADO LOCALMENTE | BLOQUEADO | Equivalência local aprovada; atual 5699 x 3590 |
| 04 | Calabresa, borda, queijo, Coca, entrega = 6640 | duas linhas, dois adicionais, totais inteiros | APROVADO LOCALMENTE | BLOQUEADO | Catálogo exclusivo compatível, sem substituir produtos |
| 05 | Dinheiro para 5000 | change_for=50, PENDING | APROVADO LOCALMENTE | NÃO EXECUTADO | Aprovar cenário separado |
| 06 | Pix offline | payment_method_id=24744, sem marcação de recebimento | APROVADO LOCALMENTE | AGUARDANDO DADOS | Conferir vínculo atual |
| 07 | Crédito | 24742, brand ausente quando não selecionado | APROVADO LOCALMENTE | AGUARDANDO DADOS | Conferir vínculo individual |
| 08 | Débito | 24743, sem cobrança | APROVADO LOCALMENTE | AGUARDANDO DADOS | Conferir vínculo individual |
| 09 | Cancelamento Passira | worker selecionado, motivo, replay, PENDING preservado | APROVADO LOCALMENTE | AGUARDANDO AUTORIZAÇÃO | Outro pedido externo aprovado |
| 10 | Cancelamento CW | status-sync e processor, motivo consultado | APROVADO LOCALMENTE | AGUARDANDO AUTORIZAÇÃO | Autorizar outro pedido e janela |
| 11 | Envio duplicado | duplo clique, concorrência e job único | APROVADO LOCALMENTE | NÃO EXECUTADO | Conferir referência no Sandbox sem forçar duplicidade |
| 12 | Webhook duplicado | persistência única, mesmo event_id | APROVADO LOCALMENTE | BLOQUEADO | Token renovado |
| 13 | Evento fora de ordem | OUT_OF_ORDER e terminais preservados | APROVADO LOCALMENTE | BLOQUEADO | Janela de webhook segura |
| 14 | Comunicação e reconciliação | timeout, resposta inválida, persistência falha, lease e UNKNOWN | APROVADO LOCALMENTE | NÃO EXECUTADO | Não provocar indisponibilidade real |
| 15 | Renovação OAuth | token expirado, serviço oficial, persistência AES | APROVADO LOCALMENTE | NÃO EXECUTADO | Observar renovação real sob demanda |
| 16 | Produto sem vínculo | recusa antes de criar/transmitir | APROVADO LOCALMENTE | NÃO EXECUTADO | Não criar vínculos por nome |
| 17 | Pagamento sem vínculo | backend recusa, opção desabilitada no navegador | APROVADO LOCALMENTE | NÃO EXECUTADO | Conferir estado publicado |
| 18 | Snapshot vencido | recusa criar, simular e transmitir | APROVADO LOCALMENTE | NÃO EXECUTADO | Atualizar snapshot no backend |
| 19 | Taxa divergente | expectedTotal, revisão de regra e orçamento do servidor | APROVADO LOCALMENTE | NÃO EXECUTADO | Conferir 500 sem editar regra pública |
| 20 | Isolamento comercial | dashboard, SQL, CSV, ID, cozinha, impressões e histórico dedicado | APROVADO LOCALMENTE | AGUARDANDO DADOS | Publicar #4 e validar autenticado |

Arquivos: `tests/cardapio-web-homologation.test.ts`, `tests/cardapio-web-address.test.ts`, `tests/cw-operational-isolation.test.ts`, `tests/cardapio-web-pipeline.test.ts`, `tests/cardapio-web-oauth.test.ts` e os fluxos Playwright CW. O caso de persistência instala trigger de falha SOMENTE em schema/banco loopback aleatório do helper disposableCwDatabase. Nunca executar seus SQLs em banco operacional.

Os cenários 02 a 04 são hipóteses sintéticas declaradas; não correspondem a vínculos aprovados no catálogo comercial. Uma solução real exige catálogo exclusivo de teste aprovado, em ambiente isolado, ou alinhamento autorizado dos produtos Sandbox aos preços comerciais. Nenhuma dessas mudanças foi feita silenciosamente.

Cada evidência real deve registrar versão, ambiente, merchant, número/ID interno, referência estável, hash aprovado, horário, HTTP, externalOrderId, totais, itens e resultado da reconciliação. Remover tokens, cookies, telefone, rua/número e coordenadas das evidências públicas. Capturas do painel real devem ser revisadas antes de compartilhar.
