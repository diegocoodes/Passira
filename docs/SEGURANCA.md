# Segurança

Auditoria realizada em 11/12/2026 no código, dependências, APIs e configuração publicada de `restaurantepassira.com.br`. As verificações de requisições inválidas e de autenticação são executadas em banco isolado nos testes. Em produção, a inspeção usa consultas de diagnóstico e acesso sem autenticação, sem criar pedidos ou alterar cadastros.

## Dependências

A auditoria inicial do npm identificou cinco pacotes com alertas: um crítico e quatro altos. As correções preservam as versões principais do Prisma e do Next.js.

| Dependência | Versão anterior | Versão corrigida | Problema |
| --- | --- | --- | --- |
| cross-spawn | 7.0.6 | 7.1.2 | Injeção de comandos e argumentos no Windows |
| effect | 3.20.0 | 3.22.6 | Negação de serviço por expressão regular |
| ws | 8.22.2 | 8.23.2 | Esgotamento de memória por respostas pong |

Os alertas de `prisma` e `@prisma/config` eram derivados de `effect`. O override em `package.json` mantém uma versão corrigida da série 3, sem impor uma migração incompatível para a série 4.

Referências: [cross-spawn](https://github.com/advisories/GHSA-w3gc-668g-rf8f), [effect](https://github.com/advisories/GHSA-7589-6fvf-x4pw) e [ws](https://github.com/advisories/GHSA-37g9-w4hg-h9qr).

## Proteções da aplicação

* A política CSP usa um nonce aleatório por requisição, aplicado pelo Proxy e reconhecido pelo Next.js durante a renderização. Scripts sem autorização e manipuladores de eventos HTML são bloqueados. Não há `unsafe-eval` em produção. Estilos inline continuam permitidos para os componentes React e a impressão de comandas.
* CSP e `X-Frame-Options` bloqueiam a inclusão das páginas em frames. HSTS exige HTTPS após o primeiro acesso seguro, sem afetar outros subdomínios. A atualização de recursos para HTTPS só é ativada em requisições HTTPS, preservando o desenvolvimento e os testes locais.
* `nosniff`, `Referrer-Policy`, `Permissions-Policy` e isolamento entre origens reduzem exposição de dados e recursos do navegador. APIs privadas continuam com `Cache-Control: no-store`.
* Operações de alteração verificam o esquema, host e porta da origem, inclusive atrás do proxy HTTPS, e recusam requisições declaradas como `cross-site`.
* O limite de requisições usa o endereço final informado pelo proxy, sem incorporar prefixos manipuláveis da cadeia `X-Forwarded-For`. Endereços inválidos usam um identificador comum. Na hospedagem, o proxy deve sobrescrever esse cabeçalho ou acrescentar o endereço observado ao final; não exponha o processo Next.js diretamente à internet confiando em cabeçalhos arbitrários.
* Login por endereço é limitado antes de registrar a tentativa por email. Cadastro, acompanhamento e consulta de CEP também possuem limites persistidos no banco. Os valores brutos dos endereços não são armazenados nos registros.
* Senhas administrativas e de clientes usam scrypt assíncrono, salt individual e comparação em tempo constante. O formato dos hashes existentes foi mantido. Uma nova entrada no painel revoga a sessão anterior daquele navegador e remove sessões expiradas da conta.
* Leitura de JSON exige o tipo de conteúdo correto, limita o corpo a 100.000 bytes e encerra leituras após dez segundos ou cancelamento. Falhas do transporte retornam uma mensagem genérica.
* Imagens de produtos seguem a mesma validação dos textos da loja: apenas HTTPS sem credenciais ou caminhos dentro de `/images/`, sem navegação para pastas superiores.

## Verificações de produção

Antes da publicação das correções, o diagnóstico retornou `status: ok` e `database: connected`. Os endpoints administrativos e de pedidos de clientes recusaram consultas sem sessão. A hospedagem bloqueou acesso a `.env` e `.git/config`; o caminho público do banco SQLite retornou 404. A consulta da Hostinger não encontrou permissões de conexão remota ao MySQL para o domínio.

O rastreio público por número retorna somente o andamento do pedido. O link com token e os endpoints de conta possuem finalidades distintas: o primeiro é um link privado compartilhável, e os últimos verificam a titularidade da conta. Custos, senhas e dados pessoais não são acrescentados à consulta por número.

## Validação e manutenção

Resultado local: zero alertas no `npm audit`, 56 testes automatizados aprovados, compilação de produção concluída e 31 cenários de navegador verificados. O teste de injeção altera o HTML recebido pelo navegador para comprovar que um script sem nonce é bloqueado enquanto o login legítimo continua funcionando.

```sh
npm audit --audit-level=low
npm test
npm run build
npm run test:e2e
```

Os testes de segurança cobrem compatibilidade dos hashes existentes, entradas corrompidas, cabeçalhos de proxy manipulados, origem completa, JSON excessivo e interrompido, imagens inseguras, CSP aplicada no navegador, rotação e revogação de sessões e recusa de alterações vindas de outra origem.

Auditorias de dependências refletem os avisos conhecidos na data da consulta. Esta revisão não substitui monitoramento, backups, atualização da hospedagem nem um teste de intrusão independente. Credenciais e permissões da conta Hostinger precisam continuar sob controle do responsável pela operação. Senhas, tokens e cookies não devem ser incluídos no Git.
