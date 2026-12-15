# Diagrama de persistência

Relações reais da etapa 02. Campos e nulabilidade completos no [schema](../../prisma/schema.prisma). As referências lógicas productId de OrderItem e ator/entidade de SystemLog continuam sem FKs deliberadamente.

```mermaid
erDiagram
    Category ||--o{ Product : classifica
    Product ||--o{ Variant : possui
    Role o|--o{ Admin : autoriza
    Role ||--o{ RolePermission : associa
    Permission ||--o{ RolePermission : concede
    Admin ||--o{ Session : autentica
    CustomerAccount ||--o{ CustomerSession : autentica
    CustomerAccount o|--o| Customer : vincula
    CustomerAccount o|--o{ Order : compra
    Customer ||--o{ CustomerAddress : possui
    Customer o|--o{ Order : identifica
    DeliveryZone o|--o{ CustomerAddress : atende
    DeliveryZone o|--o{ Order : referencia
    Admin o|--o{ Order : cria
    Order ||--o{ OrderItem : contem
    Order ||--o{ OrderEvent : registra
    Admin o|--o{ OrderEvent : executa
    Admin o|--o{ StorePause : inicia_ou_encerra
    PrintAgent o|--o{ Printer : conecta
    Order ||--o{ PrintJob : possui
    OrderEvent o|--o{ PrintJob : dispara
    Printer ||--o{ PrintJob : recebe
    PrintAgent o|--o{ PrintJob : reserva
    PrintJob o|--o{ PrintJob : reimprime
    Admin o|--o{ PrintJob : solicita
    PrintJob ||--o{ PrintJobAttempt : tenta
    PrintAgent o|--o{ PrintJobAttempt : executa
    CatalogSetting { String id PK }
    AdditionCost { String id PK }
    Expense { String id PK }
    RateLimit { String id PK }
    SystemLog { String id PK }
    StoreSettings { String id PK }
    AutomationSettings { String id PK }
    BusinessHours { String id PK }
    SpecialBusinessHours { String id PK }
```

StoreSettings e AutomationSettings têm id store obrigatório por CHECK. Não há multiempresa. Grade semanal e exceções são independentes desse singleton no modelo de estabelecimento único. Há 30 modelos; o diagrama não declara campos de entidades conectadas para manter a leitura.
