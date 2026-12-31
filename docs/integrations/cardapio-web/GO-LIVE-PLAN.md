# Entrada futura da loja comercial

Estado: NÃO EXECUTADO. Não mudar CARDAPIO_WEB_ENVIRONMENT para production nesta sessão.

1. Concluir matriz real Sandbox e obter aprovação formal CW. Registrar responsável, janela e suporte, sem segredos em tickets.
2. Verificar backup recente de banco e arquivos, inclusive chave AES em armazenamento protegido. Ensaiar restauração em banco novo isolado, comparar contagens e integridade e manter rede de saída e workers desligados durante o ensaio. Presença de snapshot não prova restauração.
3. Publicar apenas código revisado com CI aprovado. build:hostinger executa db:prepare: conferir diff de migrations e efeitos idempotentes de setup antes de qualquer mudança. Não executar reset ou restaurar dados por falha de aplicação.
4. Receber client_id e webhook_token próprios de produção por canal oficial. Preservar DATABASE_URL, administradores e chave de criptografia existente. Atualizar campos individuais, nunca substituir todas as variáveis com máscaras.
5. Começar com orders=false, queue=false, webhooks=false, catálogo conforme etapa aprovada e política pausada. Realizar NOVA autorização oficial de produção pelo proprietário. Tokens, conexão e mapeamentos são segregados por ambiente; não transportar os do Sandbox.
6. Conferir identity/context com loja real e escopos. Consultar catálogo real e pagamentos; revisar cada variante/adicional/tamanho/sabor. Não reutilizar merchant 13042, produtos 68223/68266/68267, opções 55700/55701 ou pagamentos 24721/24742/24743/24744. Esses IDs pertencem somente ao Sandbox.
7. Aprovar regras comerciais reais: frete, mínimo, gratuidade, horários, disponibilidade, prazos, custos e formas de recebimento. O overlay privado San Martin de homologação não ativa zonas públicas.
8. Validar token de webhook novo, recepção e processador autorizado. Scheduler deve usar worker secret exclusivo, sem registrar Authorization. Limitar lote/tentativas, observar falhas e definir alertas para UNKNOWN, fila envelhecida, 401/429 e indisponibilidade.
9. Habilitar status e canais somente após decisão operacional. Ativar fila geral de produção em janela aprovada, não para transmitir pedido de teste. O worker exclui CW_HOMOLOGATION. Confirmar que pedidos legítimos alimentam dashboard, cozinha e relatórios; testes permanecem isolados.
10. Validar primeiro fluxo comercial supervisionado pelo responsável, com conferência no CW para evitar duplicação manual. Não confirmar pagamento por status. Impressão física exige sua homologação independente e não foi ativada por esta entrega.
11. Contingência: pausar integração e atendimento conforme decisão do restaurante; manter referência, tentativas e UNKNOWN; conferir CW antes de cadastrar outro pedido. Nunca gerar outro integratorOrderId para contornar incerteza.
12. Rollback: reverter código se necessário, preservar banco, tokens, mapeamentos, eventos e trabalhos posteriores. Alterações de ambiente requerem plano próprio para não reutilizar conexão errada. Não apagar recursos do Sandbox independente.

Critério de abertura: loja e credenciais de produção verificadas, catálogo e entrega aprovados, matriz real completa, backup/restauração comprovados, monitoramento e contingência com responsável. Até lá, o domínio principal permanece ligado apenas à API Sandbox.
