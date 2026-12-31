# Preparação para produção

**Decisão atual: NÃO solicitar Publicação Pronta para Produção.** Faltam ciclo real de pedido, eventos, cancelamento, duplicidade e recuperação com evidências.

* Aprovar todos os cenários aplicáveis do HOMOLOGATION-REPORT, separando teste local e Sandbox real.
* Revisar scopes auth, store, orders, catalog e permissões administrativas.
* Manter URLs oficiais cadastradas: instalação `/admin/integracoes/cardapio-web`, login `/admin/entrar/`, callback `/api/integrations/cardapio-web/oauth/callback`, webhook `/api/webhooks/cardapio-web`, todas no domínio HTTPS restaurantepassira.com.br. Não alterar sem aprovação.
* Obter credenciais oficiais de produção somente após aprovação CW, com client_id e webhook_token próprios. Não usar client_secret no fluxo PKCE.
* Confirmar banco, backup recuperável, deploy, chave AES e plano de rollback. Não transportar tokens entre bancos/ambientes.
* Registrar produção como conexão separada por environment; selecionar environment=production apenas na mudança aprovada, com todas as flags operacionais desligadas.
* Autorizar a loja real no fluxo oficial com o Proprietário. Conferir a identidade retornada pelo context; não usar merchant 13042, produto 68223 ou pagamentos de teste.
* Consultar o catálogo real e revisar os mapeamentos manualmente. O código operacional já usa identidade e vínculos por conexão, sem dependência dos IDs de homologação. A seção de homologação permanece restrita ao Sandbox.
* Instalar token de webhook novo e validar autenticação/merchant/ordem de eventos antes de abrir a operação.
* Aprovar canais, data de ativação, tratamento de pagamento, política de status, observabilidade e suporte antes da fila geral.
* Definir responsável operacional, janela de mudança, limites de alerta e procedimento de contingência. Não inferir cobrança ou recebimento por status do pedido.

Variáveis existentes, sem valores secretos: APP_PUBLIC_URL, CARDAPIO_WEB_REDIRECT_URI, CARDAPIO_WEB_ENVIRONMENT, CARDAPIO_WEB_ENABLED, CARDAPIO_WEB_CLIENT_ID, CARDAPIO_WEB_WEBHOOK_TOKEN, CARDAPIO_WEB_ENCRYPTION_KEY, CARDAPIO_WEB_HTTP_TIMEOUT_MS, CARDAPIO_WEB_OAUTH_STATE_TTL_SECONDS, CARDAPIO_WEB_ORDER_SYNC_ENABLED, CARDAPIO_WEB_QUEUE_ENABLED, CARDAPIO_WEB_CATALOG_SYNC_ENABLED, CARDAPIO_WEB_WEBHOOK_ENABLED. O worker geral também consome CARDAPIO_WEB_WORKER_SECRET e seus limites opcionais existentes. Não cadastrar uma variável nova para liberar o despacho supervisionado.

Preservar DATABASE_URL, ADMIN_EMAIL, ADMIN_PASSWORD e configurações da hospedagem. O MCP oferece substituição integral do ambiente; não usá-la com valores mascarados. Atualizações individuais necessárias devem ser feitas no hPanel.
