# Checklist de publicação futura

Este documento prepara uma publicação posterior; não autoriza deploy.

- [ ] Aprovação explícita de ambiente, domínio, janela e responsável.
- [ ] Backup restaurável e teste de restauração em banco descartável.
- [ ] Confirmar versões PostgreSQL/MySQL/SQLite e executar migrations aditivas no ambiente de homologação.
- [ ] Confirmar 41 modelos e defaults seguros, dados legados sem backfill inventado.
- [ ] Revisar APP_PUBLIC_URL, Redirect URI exata, TLS e proxy. Manter login com barra final.
- [ ] Configurar segredos no gerenciador; validar expiração/rotação/revogação.
- [ ] Manter flags CW false e política pausada durante publicação.
- [ ] Executar CI, typecheck, testes, build e navegador. Não usar build:hostinger contra banco sem autorização: inclui migrations/setup.
- [ ] Executar checklist [HOMOLOGATION](../integrations/cardapio-web/HOMOLOGATION.md) somente com autorização e credenciais Sandbox.
- [ ] Definir scheduler autenticado, limites de duração da hospedagem, alertas e retenção aprovada.
- [ ] Validar catálogo, coordenadas, pagamento, cancelamento e composições com o restaurante.
- [ ] Aprovar ativação por canal separadamente. Registrar momento de ativação e contingência.
- [ ] Avaliar rollback de aplicação sem remover tabelas ou apagar dados. Suspender envios antes de reverter.
- [ ] Confirmar que comunicação CW/3LM e impressão física não são presumidas.
