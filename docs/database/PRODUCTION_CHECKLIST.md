# Preparação para implantação do banco

Este documento não autoriza executar migrations, seeds ou deploy em produção.

- [ ] Confirmar banco, versão, charset/collation, permissões e topologia de produção.
- [ ] Homologar as novas migrations no mesmo conector e versão em banco descartável.
- [ ] Confirmar que CHECKs são suportados e aplicados pelo servidor MySQL, quando utilizado.
- [ ] Medir tamanho das tabelas e duração/locks de índices com volume representativo.
- [ ] Produzir backup e ensaiar restauração em instância separada.
- [ ] Conferir hashes das migrations já aplicadas; não reescrever os arquivos antigos.
- [ ] Revisar a atribuição inicial dos Admins legados ao perfil ADMIN; novas contas sem classificação não recebem acesso automático.
- [ ] Conferir source/paymentStatus UNKNOWN e timestamps históricos null, sem backfill inventado.
- [ ] Confirmar automação e impressão desativadas, capacidade sem valor e ausência de pausas criadas pela migração.
- [ ] Revisar importação de bairros/cidade/UF com relatório de simulação, sem ativar regiões incompletas.
- [ ] Confirmar que configurações de catálogo/editoriais e snapshots permanecem intactos.
- [ ] Executar smoke tests isolados de login, catálogo, criação idempotente, sequência e rastreio.
- [ ] Definir plano de rollback compatível com RBAC/pausas antes de publicar etapas seguintes.
- [ ] Obter autorização operacional própria para implantação. Nenhuma execução em produção ocorreu nesta sessão.

Pendências comerciais continuam em docs/analysis/TECHNICAL_PENDING.md, principalmente separador, horários especiais, capacidade, confirmação de pagamento e hardware. Nenhuma impressora física foi homologada.
