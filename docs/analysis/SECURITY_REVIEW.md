# Segurança e confiabilidade

Revisão defensiva do código em 15/12/2026. Não houve exploração, requisição a produção, login operacional, coleta de segredos, alteração de banco ou teste de intrusão. Não foi confirmado achado crítico. Lacunas de requisitos novos são distinguidas de controles já presentes.

## Matriz de controles

| Controle | Evidência atual | Avaliação e melhoria |
| --- | --- | --- |
| Autenticação administrativa | `server/auth.ts:currentAdmin`, `requireAdmin`, `api/admin/**`, `app/admin/page.tsx` | Página e APIs verificam sessão no servidor. Login tem limites por endereço e email. Teste completo de sessão não executado nesta etapa |
| Autorização | Handlers privados chamam requireAdmin ou requireCustomer; pedidos da conta filtram accountId | Adequado para papel único atual. Implementar permissões por ação e projeção de dados antes de cadastrar funcionários limitados; não confiar em esconder abas |
| Sessões | Tokens aleatórios de 32 bytes, SHA-256 no banco, expiração de 24 h para Admin e 30 dias para cliente | Cookies HttpOnly, Secure em production, SameSite strict/lax respectivamente. Rotação do navegador atual, revogação no logout; senha administrativa revoga todas. Planejar expiração/limpeza e desativação de funcionário |
| Senhas | `server/passwords.ts` | scrypt assíncrono, salt de 16 bytes, chave de 64 bytes e timingSafeEqual. Testes de compatibilidade e hashes inválidos passaram. Sem MFA, recuperação de senha ou papéis distintos encontrados |
| Origem e CSRF | `server/http.ts:checkOrigin`, readJson | Confere esquema/host/porta, sec-fetch-site, MIME e origem em mutações. DELETE/logout verificam origem explicitamente. Cabeçalhos do proxy precisam ser normalizados na hospedagem |
| Corpo e validação | `readJson`, Zod em handlers e serviços | Limite real de 100.000 bytes, timeout de 10 s e limite de campos/arrays. Testes de JSON e origem aprovados. JSON persistido ainda é convertido com casts |
| Dados pessoais | Snapshot em Order.customer; campos de conta; APIs de titularidade | API por número tem projeção reduzida. Token compartilhável retorna CPF, contato e endereço; tratar como credencial de acesso. Navegador mantém rascunho completo |
| Preços no servidor | `order-service.ts:createOrder`, `lib/menu.ts:calculateItem`, `cartTotals` | Recalcula catálogo, compara total esperado e rejeita item indisponível. Não usa preço arbitrário do cliente |
| Adicionais | requiredGroups e calculateItem | Confere grupo, owner/scope, mínimo/máximo, repetição, preço conhecido e opção ativa. Testes puros aprovados |
| Entrega | getDeliveryFee e createOrder | Retirada zero; bairro desconhecido e taxa null bloqueiam. Regiões duplicadas não são rejeitadas na configuração; normalização requer unicidade |
| Duplicidade | requestKey unique + requestHash, proprietário e recuperação de corrida | Retentativa idêntica recupera pedido; outra conta/conteúdo gera conflito. Integração concorrente existente em system.test.ts não foi rodada |
| Dinheiro | Centavos Int, arredondamento explícito e expectedTotal limitado | Bom controle de cálculo. Sem pagamento confirmado ou reconciliação. Planejar limites de agregados e CHECKs compatíveis; não converter escolha Pix em situação paga |
| Concorrência de status | updateMany com id/status esperado dentro de transação | Evento e log acompanham alteração. Novo limite de capacidade exige bloqueio adicional; contar ativos fora da transação seria insuficiente |
| Transações | Pedido/itens/evento/log; produto/variantes/log; status/evento/log | Reduz inconsistência. Integrar enqueue de impressão ao commit de negócio; não chamar impressora ou WhatsApp dentro da transação |
| Rastreamento | Token de 24 bytes em hex, 48 caracteres; regex e rate limit; no-referrer | Entropia elevada. Não há prazo/revogação no modelo atual. Consulta pública por número é enumerável, mas não retorna PII/token. Revisar necessidade operacional de expor atividade por número |
| Erros | api, database-health, error/global-error, instrumentation | Respostas genéricas, requestId e diagnóstico reduzido. Falha no log defensivo não derruba resposta. Layout raiz ainda depende de catálogo para todas as páginas |
| Logs | system-logs:safeLogDetails, logRoute, logs-query:logsCsv | Allowlist de detalhes e rotas templadas sem tokens/CEP/query; CSV neutraliza fórmulas. Ator/email podem ser registrados intencionalmente e também exigem retenção e acesso restrito |
| Headers e conteúdo | next.config.mjs, proxy.ts, validação de imagem, print-order:textContent | CSP com nonce e sem unsafe-eval em production; bloqueio de frame, no-referrer, nosniff, HSTS. Estilos inline são permitidos. Cabeçalhos não foram verificados na hospedagem nesta etapa |
| Ambiente | .gitignore, .env.example, scripts de setup/migração | Segredos e banco local ignorados. Primeiro setup exige senha >=12 em produção. Não foram lidos valores reais nem verificado histórico Git inteiro em busca de credenciais |
| Dependências | package-lock e npm audit executado | Zero alertas nesta consulta. Manter monitoramento; não equivale a ausência de vulnerabilidades desconhecidas |

## Achados priorizados

| ID | Prioridade | Descrição, impacto e evidência | Recomendação |
| --- | --- | --- | --- |
| S01 | Alta | `lib/cart.ts:32` persiste customerDraft com CPF/endereço/telefone. `cart.tsx:175` guarda payload em sessionStorage. Navegador compartilhado ou script com acesso à origem pode ler o rascunho | Reduzir PII no storage; expiração, limpeza de tentativas e identificação explícita do dispositivo. Logout atual reduz retenção, mas depende de ser executado |
| S02 | Alta | `Admin` não tem papel/ativo e requireAdmin concede acesso uniforme. Isso é limitação para os funcionários planejados, sem evidência de quebra do modelo atual | Reutilizar Admin/Session com papéis, permissões e enabled. Validar autorização no servidor a cada ação e minimizar dados por papel |
| S03 | Média | `Order.token` não expira nem pode ser revogado separadamente; trackedOrder retorna snapshot completo | Estabelecer retenção, projeção mínima, revogação e prazo por política comercial. Preservar acesso da conta a seu próprio histórico |
| S04 | Média | `clientAddress` e `requestProtocol` confiam no último valor de cabeçalhos encaminhados | Confirmar que o proxy sobrescreve ou acrescenta endereço/protocolo corretos e que a porta Node não está exposta diretamente. A configuração real não foi auditada |
| S05 | Média | Regiões duplicadas e JSONs sem validação de leitura permitem configuração ambígua e falha de consistência | Unicidade de bairro/cidade, revisão de configuração, schemas persistidos e migração validada |
| S06 | Média | `SystemLog`, `RateLimit` e sessões sem limpeza periódica encontrada; PII persistida em pedidos sem política registrada no código | Definir retenção por finalidade, rotinas e backup/restauração. Não emitir conclusão jurídica sem política fornecida pelo responsável |
| S07 | Alta | Futuras automações e impressão ainda não têm fronteira de confiança, fila ou credencial própria | Projetar agente com segredo individual em digest, escopo por impressora, heartbeat, TLS, rotação e revogação; não usar cookie de Admin na máquina de impressão |

S07 descreve requisito preventivo da evolução, não vulnerabilidade existente num agente já instalado. Não foram encontrados endpoints de agente na base atual.

## Confiabilidade a preservar

O pedido é salvo antes do WhatsApp e continua existindo se a mensagem não for enviada. A API retorna a mesma compra para a mesma tentativa; o número é global crescente. O painel mantém status esperado e o banco executa atualização condicional. Os dados de compra não mudam após editar o produto.

A eventual reabertura de tela ou clique em Concluir pode preservar requestKey enquanto o payload e a conta forem iguais. `sessionStorage.setItem` está dentro do try geral, porém não possui fallback local como a leitura; se o armazenamento estiver bloqueado, o pedido não é submetido e a tela mostra erro. Isso merece cenário dedicado quando o navegador estiver autorizado.

Logs de negócio fazem parte de transações importantes: falha de gravação do log pode impedir uma criação ou mudança de status, preservando atomicidade. Logs de diagnóstico usam safeRecordLog. Definir explicitamente quais eventos precisam impedir a operação e monitorar armazenamento de logs.

Impressão física não oferece garantia absoluta de exatamente uma via. Um agente pode imprimir e cair antes de confirmar ao servidor; lease expirado e retry podem duplicar papel. A proposta deve registrar resultado incerto e exigir conferência/reimpressão controlada conforme política, em vez de prometer garantia impossível.

## Validação ainda necessária

Confirmar proxy e TLS de produção, backups e restauração, permissões do banco, retenção e acesso ao painel; executar integração de sessões/IDOR/concorrência em banco descartável autorizado; validar headers e CSP no navegador local; testar que novos papéis não obtêm dados pessoais de outros fluxos. Nenhum teste deve usar o banco do restaurante como ambiente descartável.
