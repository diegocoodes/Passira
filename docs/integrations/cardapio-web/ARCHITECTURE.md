# Arquitetura Cardápio Web

Revisão de 29/12/2026. Reaproveita os serviços de orçamento, aceitação, permissões, transações e OAuth de CW01 a CW03. A aplicação continua operando localmente com todos os bloqueios externos desligados.

```mermaid
flowchart LR
  Cliente --> Passira[Backend Passira]
  Passira --> Comercial[Orçamento e admissão]
  Comercial --> Banco[(Pedido e outbox na mesma transação)]
  Banco --> Worker[Worker autenticado]
  Worker --> Mapeamento[Mapeamentos humanos e validação]
  Mapeamento --> CW[API CW com Bearer]
  CW --> Recibo[Webhook persistido]
  Recibo --> Processador[Processamento assíncrono]
  Processador --> Banco
  Banco --> Painel[Painel e rastreamento seguro]
```

Estados independentes: Order.status operacional; Order.paymentStatus financeiro; IntegrationOrder.result e IntegrationJob.status de comunicação; PrintJob.status de impressão; IntegrationConnection.status de autorização. Uma resposta 201 não prova preparo, recebimento financeiro, impressão ou comunicação com a 3LM.

41 modelos no total, oito novos: IntegrationProductMapping, IntegrationOptionMapping, IntegrationPaymentMapping, IntegrationCatalogSnapshot, IntegrationOrder, IntegrationJob, IntegrationJobAttempt e IntegrationWebhookEvent. Variante já é a unidade de mapeamento de produto, evitando outra tabela redundante. IDs externos são isolados pela conexão, ambiente e estabelecimento. FKs RESTRICT, índices, unicidade, versão e leases controlam concorrência.

Migration aditiva 20261229160000_cardapio_web_delivery em prisma/migrations, prisma/mysql/migrations e prisma/sqlite/migrations. Acrescenta também política da conexão, paidAt e estimatedMinutes do pedido e categoria histórica dos itens. Legados ficam nulos quando não existe informação real. SQLite usa ADD COLUMN sem reconstruir tabelas. MySQL requer versão com defaults de expressão JSON e CHECK efetivo, como MySQL 8.0.16 ou superior; CI prepara MySQL 8.4. PostgreSQL 16/MySQL 8.4 executaram as migrations e 24 testes de sistema cada no CI descartável; pipeline real/hospedagem final pendentes.

```mermaid
sequenceDiagram
  participant A as Administrador
  participant P as Passira
  participant C as Portal CW
  A->>P: Sessão administrativa e conectar
  P->>P: State, verifier cifrado e S256
  P->>C: Autorização com Redirect URI canônica
  C->>P: Callback de uso único
  P->>A: Confirmação na mesma origem com cookie Strict
  A->>P: POST de conclusão
  P->>C: Código e verifier no servidor
  C-->>P: Tokens e identidade
  P->>P: AES256GCM e vínculo à loja
```

Hosts oficiais por ambiente ficam em config.ts; domínio próprio vem exclusivamente de APP_PUBLIC_URL. Não há simulador importado pela aplicação. Consulte [SANDBOX](SANDBOX.md), [QUEUE](QUEUE.md) e [HOMOLOGATION](HOMOLOGATION.md).

No CI, MySQL 8.4 usa a chave pública do próprio contêiner copiada pelo Docker. O parâmetro opcional cachingRsaPublicKey em DATABASE_URL aponta para um PEM conhecido e protegido no cliente, conforme [opções oficiais do conector](https://mariadb.com/docs/connectors/mariadb-connector-nodejs/node-js-connection-options). Não há allowPublicKeyRetrieval automático; TLS verificado continua inalterado. Não configure caminho de chave proveniente de entrada do navegador. PostgreSQL 16 e MySQL 8.4 descartáveis passaram nas migrations e 24 testes de sistema cada no [CI](https://github.com/diegocoodes/Passira/actions/runs/52630356822).
