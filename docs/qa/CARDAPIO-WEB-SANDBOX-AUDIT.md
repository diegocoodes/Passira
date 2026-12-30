# Auditoria para conexão Sandbox

Data: 30/12/2026. Base inicial `ff62f2a`, branch `main`, remoto `origin` em `diegocoodes/Passira`. Lidos AGENTS.md, IMPLEMENTATION_PROGRESS.md, CARDAPIO-WEB-URLS.md, QA_REPORT.md, package.json, .env.example, documentação Next.js instalada sobre ambientes e rotas e documentação oficial CW atual. Alterações anteriores de impressão, schemas, package.json e .gitignore foram preservadas e não pertencem ao commit desta tarefa.

## Diagnóstico e correções

| Funcionalidade | Estado atual | Problemas encontrados | Correções realizadas | Pendências |
| --- | --- | --- | --- | --- |
| Node.js e npm | Node 24.15.0, npm 12.0.2, dependências instaladas sem erros em npm ls | Nenhuma dependência ausente | Nenhuma atualização desnecessária | Validar versões reais da hospedagem |
| Carregamento do ambiente | Next.js e CLIs compartilham o carregador oficial | CLIs liam apenas .env, enquanto a aplicação lia .env.local | Carregador comum com precedência do Next, testes de desenvolvimento/produção/teste/processo | Operador deve preservar separação por ambiente |
| Arquivos privados | .env.development.local ignorado pelo Git; .env.local anterior preservado | Origem pública anterior incompatível com execução local | Arquivo exclusivo de desenvolvimento com loopback e flags false | Preencher campos manualmente |
| Banco e Prisma | Novo SQLite local isolado, 14 migrations e setup aplicados; três clientes gerados | Banco local anterior sem tabelas da integração | Novo prisma/cw-sandbox.db, sem tocar no banco anterior | Nenhuma migration pendente nesse banco; hospedagem não inspecionada |
| OAuth Authorization Code e PKCE | S256, verifier aleatório, troca no servidor, sem client_secret | Nenhuma incompatibilidade bloqueante no contrato consultado | Funcionalidade existente preservada | Credenciais e consentimento real do Proprietário |
| State e callback | Hash persistido, sessão vinculada, TTL e consumo atômico; retorno Strict com confirmação na mesma origem | Callback registrado aponta para servidor público, não para o banco local | Origem e callback de desenvolvimento coerentes entre si; diagnóstico bloqueia cadastro incompatível | Aprovar callback adicional ou origem HTTPS exclusiva |
| Tokens e criptografia | AES 256 GCM, nonce por operação, contexto autenticado, tokens fora de DTOs/logs | Chave local ainda ausente | Chave criptograficamente segura gravada diretamente no arquivo privado | Preservar chave e backup; preencher client_id |
| Renovação automática | Sob demanda, expiração real, margem de 60 segundos, lease persistido e rotação | Resultado incerto de refresh exige reconexão, por projeto | Nenhuma recriação | Homologar renovação real posteriormente |
| Identificação da loja | identity/context, auth, company.id e application.id separados de client_id | IDs administrativos 494/344 não identificam a loja | Instruções explicitam a distinção | Conferir identidade real retornada |
| Cliente HTTP e endpoints | Sandbox do portal e API corretos; Bearer, form OAuth, timeout, limite de corpo e redirects bloqueados | Nenhuma incompatibilidade bloqueante encontrada nos contratos auditados | Preservado | Limites e disponibilidade reais ainda não exercitados |
| Catálogo | Catálogo completo, itens paginados, métodos de pagamento e snapshot | Conteúdo da loja foi informado pelo usuário, não consultado | Não duplicados categoria ou produto remoto | Consultar bebida e preço após conexão autorizada |
| Mapeamentos | Revisão humana de variantes, adicionais e pagamentos, revisões concorrentes | Composições complexas e dados incompletos ficam em revisão | Preservado | Mapear a bebida e pagamentos reais na próxima etapa |
| Pedidos | Outbox transacional, referência estável, validações financeiras e de endereço | Contrato externo não garante repetição segura após envio incerto | Flags de pedidos e fila permanecem false | Nenhum pedido real autorizado ou enviado |
| Webhooks | X-Webhook-Token, validação, persistência durável, resposta 200 e processamento assíncrono | Token ausente; localhost não é destino público do webhook cadastrado | Campo CARDAPIO_WEB_WEBHOOK_TOKEN preparado, flag false | HTTPS público, cadastro aprovado e token |
| Duplicidade e falhas | Chaves únicas, leases, deduplicação por evento, UNKNOWN sem reenvio cego, backoff e Retry-After | Processo de testes SQLite apresenta encerramento intermitente no Windows | Problema preservado no relatório, sem mascarar a execução | Investigar causa nativa; confirmar em ambiente Linux/hosted aprovado |
| Logs e monitoramento | SystemLog, request ID, códigos controlados, métricas e histórico | Não há evidência operacional real do CW nesta etapa | Diagnóstico local sem valores de ambiente ou erros externos | Scheduler e alertas na infraestrutura futura |
| Painel administrativo | ADMIN com settings.manage, ações existentes protegidas, configuração incompleta bloqueada | Credenciais e callback impedem conexão real | Acesso administrativo local preparado; integração desativada | Login e Conectar após liberação do cadastro |
| Hospedagem | Scripts indicam Hostinger Node.js/MySQL; site responde por HTTPS | Versão remota e variáveis reais desconhecidas | Nenhuma alteração remota | Configurar ambiente aprovado e publicar somente com autorização |

Nenhuma chamada autenticada foi feita ao CW. Testes de pedidos, OAuth e webhooks usam transporte simulado e dados sintéticos, sem atingir as APIs comerciais. Não houve deploy, reset, migração remota, cobrança, mudança de URLs no fornecedor ou implementação 3LM.

## Disponibilidade pública

Consulta GET por HTTPS, sem cookies, sem credenciais e sem parâmetros OAuth:

| Rota | Resposta observada |
| --- | --- |
| /admin/integracoes/cardapio-web | 307 para /admin/entrar/ |
| /admin/entrar/ | 200 |
| /api/integrations/cardapio-web/oauth/callback | 503, sem redirecionamento |
| /api/webhooks/cardapio-web | 405 para GET |

Essas respostas confirmam alcance e proteção básica, não a versão publicada nem OAuth/webhooks autenticados. Não foi feito POST ao webhook remoto. As URLs oficiais permanecem intactas.

## Validação desta tarefa

TypeScript aprovado com `npm run typecheck -- --incremental false`. Os três schemas Prisma foram validados e os três clientes gerados. `prisma migrate status` confirmou ausência de migrations pendentes no banco local isolado. Setup criou administrador local com senha aleatória no arquivo privado `admin-access.local.txt`.

Os três testes novos passaram: saída do diagnóstico sem segredos, bloqueios de configuração/callback/banco/flags e precedência do carregamento de ambientes. A suíte completa foi executada duas vezes: em ambas houve 193 asserções aprovadas e um arquivo encerrado com falha depois das asserções. Na primeira execução foi cardapio-web-pipeline.test.ts; na segunda, employees.test.ts. O pipeline executado separadamente passou os 31 cenários com saída zero. O padrão corresponde à instabilidade SQLite/Windows já documentada no projeto; a causa exata desta rodada não foi determinada por dump. A suíte completa não é declarada aprovada. Registro da segunda rodada em test-results/cw-sandbox-unit-final.log, ignorado pelo Git.

O diagnóstico confirmou Sandbox, banco conectado, chave configurada com formato válido, credenciais ausentes, callback incompatível com o cadastro atual e integração bloqueada. Não foram impressos valores secretos.

Build completo aprovado com `npm run build`, incluindo compilação e TypeScript. Playwright isolado aprovado nos três cenários CW com fornecedor simulado: OAuth com retorno entre origens e sessão Strict, pipeline de mapeamento/fila/webhook/relatórios e recuperação de rede do rastreamento. Nenhuma chamada comercial real. Evidências locais em test-results/cw-sandbox-build.log, test-results/cw-sandbox-browser.log e test-results/cw-sandbox-diagnostic.json, todos ignorados pelo Git.

Procedimento completo, todas as variáveis, migrations e desbloqueio em [SANDBOX-PREPARATION](../integrations/cardapio-web/SANDBOX-PREPARATION.md).
