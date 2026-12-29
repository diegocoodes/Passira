# Monitoramento administrativo

Administrador com settings.manage: /admin/integracoes/cardapio-web. Seções de visão geral, conexão, produtos, pagamentos, pedidos, fila, webhooks, histórico e política. Dados reais do banco, páginas de 20, métricas vazias explícitas e flags visíveis; nenhuma resposta fictícia em produção.

API GET/POST /api/admin/integrations/cardapio-web/workspace/. Operações: refreshCatalog, saveMapping, validateMappings, settings, deliveryContext, reconcile, retry, cancelExternal e retryWebhook. Mutação exige origem e sessão válidas. Tentativas exibem data/status/HTTP/código e limites. Taxa de sucesso usa apenas tentativas que iniciaram HTTP, e duração ignora validações sem comunicação.

Central de pedidos mostra resultado de integração separado do status operacional; cozinha recebe projeção mínima sem informações financeiras/identificadores externos. Histórico combina eventos operacionais e recibos externos com origem real. Nenhum estado significa que o pedido chegou à 3LM ou foi impresso.

Retenção proposta: metadados de webhooks e tentativas por 90 dias; logs de auditoria por 180 dias, sujeita à política aprovada e obrigações do restaurante. Não há exclusão automática implementada ou executada. Preservar operações abertas, vínculos e eventos de pedido. Qualquer rotina futura requer backup restaurável, janela autorizada e validação.
