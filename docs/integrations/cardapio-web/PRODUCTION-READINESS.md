# Preparação para aprovação oficial

Estado: BLOQUEADO para publicação definitiva e atendimento comercial. A publicação de código na Hostinger, o ciclo de homologação na CW Sandbox e a ativação da loja comercial são três decisões separadas.

## Dados preparados para revisão no CW Devs

| Campo | Proposta ou referência | Verificação pendente |
| --- | --- | --- |
| Nome | Passira Delivery | Conferir cadastro app 344 |
| Integradora | 494 | Conferir cadastro oficial |
| Visibilidade | Privada | Confirmar no CW Devs, não inferida pelo MCP da loja |
| Descrição curta proposta | Integração privada do Passira Delivery para conectar catálogo, pedidos e estados operacionais ao Cardápio Web. | Aprovação do responsável |
| Descrição completa proposta | O Passira Delivery utiliza OAuth com PKCE, vinculação revisada de produtos, complementos e pagamentos, validação de pedidos no servidor, acompanhamento de estados, webhooks autenticados, auditoria e recuperação conservadora de resultados incertos. Os testes ficam separados da operação comercial. | Publicar apenas funcionalidades homologadas; não prometer impressão física ou cobrança |
| Suporte | Contato oficial do responsável pelo Passira | AGUARDANDO DADOS; não inventar e-mail/telefone |
| Escopos | auth, store, orders, catalog | Conferir instalação de produção futura |
| Callback | https://restaurantepassira.com.br/api/integrations/cardapio-web/oauth/callback | Preservar cadastro exato |
| Instalação | https://restaurantepassira.com.br/admin/integracoes/cardapio-web | Login interno existente, proprietário autoriza CW |
| Login | https://restaurantepassira.com.br/admin/entrar/ | Validar sessão e URLs |
| Webhook | https://restaurantepassira.com.br/api/webhooks/cardapio-web | Token novo e ciclo real |

O fluxo é de integração com conta Passira já existente. Não criar contas administrativas a partir de e-mail externo nem enfraquecer cookies Strict. As identidades company/application vêm da API após OAuth; app ID não substitui client_id.

## Dossiê técnico

Anexar FINAL-HOMOLOGATION, REAL-TEST-MATRIX, WEBHOOK-VALIDATION, runs aprovados do CI e evidências sanitizadas de criação, estados, reconciliação, cancelamento e deduplicação. A evidência atual de OAuth e catálogo foi confirmada em etapas anteriores; as leituras MCP atuais confirmam referências da loja, sem provar OAuth atual do backend. Não apresentar mocks como ciclo externo concluído.

O [processo oficial](https://docs.cardapioweb.com/cw-app-store/cadastro-e-publicacao) separa Sandbox e Produção. Enviar solicitação ao suporte somente após revisão humana. Para distribuição pública, conferir com a equipe a exigência de vídeo demonstrativo; não presumir que visibilidade privada remove os critérios técnicos. Não clicar em Publicação Pronta para Produção nesta tarefa.

Gates restantes: publicação #4 verificada, novos ajustes aprovados, pedido externo aprovado por ID, endereço controlado, token de webhook renovado, janela de eventos, cancelamento separado, recuperação, suporte do app e restauração ensaiada em destino isolado. A aprovação de testes locais não elimina esses gates.
