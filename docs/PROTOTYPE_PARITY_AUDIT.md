# Auditoria de paridade — protótipo Seichin Dojo v16

**Fonte de referência:** `seichin_dojo_gestao_v16_total_completo.html` (artefacto HTML guardado na Library).  
**Código comparado:** branch `feature/complete-prototype-parity`.  
**Objectivo:** distinguir paridade funcional, melhorias posteriores e diferenças deliberadas do modelo de dados. A auditoria não considera suficiente a existência de um ecrã com o mesmo nome: verifica também campos, regras e operações.

## Matriz de paridade

| Área do protótipo | Estado no Git | Observações |
|---|---|---|
| Resumo do dojo e KPIs por modalidade | Implementado | Contagens de inscritos e alunos activos com presença recente. |
| Alunos: pesquisa e filtro por modalidade | Implementado | Pesquisa e filtro combináveis. |
| Ficha do aluno: nascimento, contactos, modalidades, mensalidade e anuidade | Implementado | Data de nascimento agora obrigatória. |
| Identificadores de associação e federação por modalidade | Implementado nesta branch | Inclui os dois números de associado por modalidade e os números federativos existentes. |
| Turmas habituais associadas ao aluno | Diferença deliberada / por decidir | O protótipo guarda `classIds`; o modelo aprovado actual não tem associação aluno-horário. |
| Ficha do aluno com histórico de presenças, eventos, graduações e financeiro | Implementado | A ficha Git também inclui histórico de inscrições. |
| Aniversários: semana, próximos e idade | Implementado nesta branch | A semana é agora a semana de calendário (segunda a domingo), com idade no aniversário. |
| Presenças por data e modalidade | Implementado | Git suporta selecção em lote e lista de alunos de outras modalidades. |
| Presença associada ao horário/turma concreta | Diferença deliberada / por decidir | O protótipo guarda `scheduleId`; o modelo aprovado actual exclui FK de horário na presença. O Git usa o horário para pré-preencher modalidade/escalão, sem persistir a ligação. |
| Horários: dia, hora, modalidade e escalão | Implementado | Git acrescenta nome da turma e instrutor. |
| Estágios e competições | Implementado | O Git usa um ecrã com filtro por tipo, em vez de dois separadores separados. |
| Inscrever participantes, marcar presença e remover inscrição | Implementado nesta branch | Remoção de inscrição adicionada. |
| Lista imprimível de participantes | Melhoria no Git | Gera lista de participantes com idade e graduação. |
| Financeiro: mensalidades e anuidades por período | Implementado | Mensalidade usa AAAA-MM; anuidade usa AAAA. |
| Geração automática de dívidas mensais e anuais | Implementado nesta branch | Geração mensal e recuperação anual por ano, com prevenção de duplicados e sem dívidas de valor zero. |
| Pagamentos: valor, data e método | Implementado nesta branch | Métodos: Dinheiro, Transferência, MB Way e Outro. |
| Pagamento parcial/integral ligado ao período | Implementado | Se ainda não existir dívida do período, cria-a a partir do valor configurado antes de aplicar o pagamento. |
| Crédito/adiantamento e aplicação a dívidas vencidas | Implementado nesta branch | Crédito disponível é aplicado por ordem de período apenas a dívidas já vencidas. |
| Histórico de pagamentos, saldos positivos, dívidas pagas/em aberto/anuladas | Implementado nesta branch | Inclui saldo de crédito por aluno, filtros de estado completos e preenchimento do pagamento a partir de uma dívida concreta. |
| Graduações e filtros por aluno/modalidade | Implementado | Histórico em texto livre por Karate/Jiu-Jitsu. |
| Alertas de graduação há mais de nove meses | Implementado nesta branch | Visíveis no ecrã Graduações e no Resumo. |
| Backups, sincronização Google, permissões e modo offline | Melhorias no Git | Não faziam parte do protótipo local; são funcionalidades adicionais. |

## Diferenças que exigem decisão explícita

Há duas funções no protótipo que não foram transportadas para o modelo aprovado:

1. **Turmas habituais por aluno (`classIds`)** — permite assinalar as turmas recorrentes em que cada aluno está inscrito e destacar esses alunos ao registar presenças.
2. **Presença ligada a um horário (`scheduleId`)** — cada registo de presença identifica a sessão/turma específica, em vez de apenas data, modalidade e escalão.

Estas relações foram anteriormente excluídas do modelo relacional aprovado. Não foram reintroduzidas silenciosamente nesta auditoria. Para obter paridade literal com o protótipo, é necessário aprovar a sua inclusão e definir a migração de dados e as colunas/FKs correspondentes.\n\n3. **Graduação de Defesa Pessoal:** o protótipo permite guardar um texto livre de graduação para esta modalidade. O modelo aprovado no Git não permite graduações de Defesa Pessoal, porque a modalidade não tem um sistema formal de cintos/graduação. Esta diferença também precisa de confirmação se se pretender paridade literal.

## Regra de Google Sheets

Todas as folhas e colunas são definidas em `src/integrations/google/schema.js`. O gerador de workbooks e o sincronizador importam a mesma definição. Os campos novos são acrescentados ao fim das colunas de negócio, antes de `apagado` e `sync_atualizado_em`, para permitir migrações aditivas sem deslocar nem perder dados existentes.

## Verificações antes de declarar paridade concluída

- [ ] Decidir as duas relações aluno-horário e presença-horário acima.
- [ ] Executar testes manuais de pagamento parcial, integral, crédito, anuidade e cobrança mensal em ambiente dummy.\n- [ ] Confirmar os saldos positivos, os filtros de dívidas pagas/anuladas e o preenchimento do pagamento a partir de uma dívida.
- [ ] Criar workbook Google Sheets novo e verificar todas as folhas/cabeçalhos.
- [ ] Migrar workbook de teste com cabeçalhos antigos e verificar que os novos campos são inseridos sem perda de dados.
- [ ] Testar sincronização, offline e dois dispositivos.
- [ ] Confirmar que os dados da ficha, presenças, eventos, graduações e financeiro sobrevivem a exportação/restauro e sincronização.
