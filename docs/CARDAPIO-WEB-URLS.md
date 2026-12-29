# Cadastro no CW Devs

Esta entrega prepara as URLs de cadastro. Não ativa OAuth, armazenamento de tokens, pedidos, sincronização ou comunicação com 3LM. O escopo CW-01, CW-02 e CW-03 do documento de referência continua sendo trabalho futuro, exceto pela configuração de URLs e pela página administrativa entregue aqui.

## Configuração

Definir `APP_PUBLIC_URL` no servidor com a origem pública exata da aplicação, incluindo protocolo e porta quando aplicável. Não incluir caminho, credenciais, query ou fragmento. A aplicação continua iniciando sem essa variável; a página da integração informa a configuração pendente. Não há domínio Passira fixado no código nem dependência dos cabeçalhos Host ou X-Forwarded-Host para gerar as URLs de cadastro.

`CARDAPIO_WEB_REDIRECT_URI` é opcional. Quando vazia, utiliza a origem pública seguida de `/api/integrations/cardapio-web/oauth/callback`, sem barra final. Se preenchida, deve conter esse mesmo protocolo, domínio, porta e caminho, com ou sem barra final, exatamente conforme o portal. Valores incompatíveis são recusados. O gerador de autorização envia esse valor integral em `redirect_uri`, sem normalizar a barra final. A futura troca de token deve reutilizar a URI persistida na transação OAuth.

No quadro abaixo, `{APP_PUBLIC_URL}` representa a origem pública configurada, sem barra final. Não copiar as chaves para o portal. As URLs completas aparecem na página administrativa assim que a configuração estiver válida.

| Campo CW Devs | URL | Arquivo responsável | Situação |
| --- | --- | --- | --- |
| Redirect URI | `{APP_PUBLIC_URL}/api/integrations/cardapio-web/oauth/callback` ou valor exato de `CARDAPIO_WEB_REDIRECT_URI` | `src/app/api/integrations/cardapio-web/oauth/callback/route.ts` | Rota criada; HTTP 503 até CW-02 |
| URL de instalação | `{APP_PUBLIC_URL}/admin/integracoes/cardapio-web` | `src/app/admin/integracoes/cardapio-web/page.tsx` | Página implementada e protegida |
| URL de login existente | `{APP_PUBLIC_URL}/admin/entrar/` | `src/app/admin/entrar/page.tsx` | Login existente preservado |
| Futura URL de webhook | `{APP_PUBLIC_URL}/api/webhooks/cardapio-web` | Este documento e `src/lib/cardapio-web-paths.ts` | Reservada para CW-06; HTTP 404, sem receptor |

`next.config.mjs` desativa o redirecionamento automático de barra final. `src/proxy.ts` mantém a política anterior para as demais rotas e preserva ambas as formas dos caminhos de callback, instalação e futuro webhook. Parâmetros do retorno OAuth não passam por redirecionamento de canonicalização.

## Segurança e comportamento atual

A instalação exige sessão administrativa existente, papel `ADMIN` e permissão `settings.manage`, também validados no servidor. Usuários sem sessão seguem para `/admin/entrar/`; outros perfis seguem para `/admin/`. O menu utiliza a permissão administrativa já existente. Nenhuma conta ou permissão de banco é criada.

O callback público retorna indisponibilidade real, com `Cache-Control: no-store`, sem refletir `code`, `state`, tokens ou parâmetros de erro. Não há estado de sucesso, troca de token ou ação de conectar nesta entrega. Mesmo com `CARDAPIO_WEB_ENABLED=true`, OAuth permanece indisponível até CW-02. O padrão no `.env.example` é `false`, ambiente `sandbox` e credenciais vazias.

O gerador de URL de autorização está preparado com os hosts oficiais de sandbox e produção e os cinco parâmetros documentados. Não é exposto como ação ao navegador: CW-02 deverá primeiro gerar PKCE e persistir uma transação segura, de uso único, vinculada à sessão. Também será necessário tratar o retorno entre domínios considerando o cookie administrativo atual `SameSite=Strict`, sem enfraquecer o login existente nesta etapa.

Em CW-06, implementar o receptor de webhook com verificação de autenticidade conforme a documentação vigente, idempotência e tratamento dos eventos reais. Até então, a rota não recebe nem confirma eventos.

Contrato consultado: [OAuth oficial do Cardápio Web](https://docs.cardapioweb.com/autenticacao/oauth). A documentação exige `redirect_uri` idêntica à cadastrada e não permite escolher escopos na URL de autorização.

## Validação

`tests/cardapio-web-urls.test.ts` cobre origem configurada, porta, barras finais, URLs oficiais de autorização, rejeição de callbacks divergentes, ausência de credenciais, preservação das rotas e resposta indisponível. `tests/security.test.ts` verifica regressões do login, hashing e proteção de origem.

`tests/browser/cardapio-web.spec.ts` verifica o callback sem redirecionamento, ausência de dados OAuth na resposta, webhook 404, redirecionamento ao login existente, login administrativo real, recusa de acesso da cozinha e página responsiva. O Playwright utiliza SQLite descartável em `test-results`, sem acesso ao banco operacional. Não há homologação remota sem credenciais e cadastro finalizado.

Resultado local: 11 testes de URLs e segurança aprovados; TypeScript e build aprovados; 3 testes Playwright aprovados sem credenciais CW; mais uma execução aprovada com `APP_PUBLIC_URL` preenchida e conferência das quatro URLs no painel em 375, 768 e 1366 pixels. Os testes de navegador de segurança também confirmaram CSP, nonces, rotação de sessões e recusa de alterações entre origens.
