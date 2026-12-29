# Seichin Dojo — Star Schema (proposta inicial auditada)

**Estado:** atualizado e alinhado com o histórico operacional de inscrições implementado.  
**Fonte:** auditoria do código atual da branch main (formulários, operações, regras de domínio e repositório IndexedDB).  
**Princípio obrigatório:** todas as relações são feitas por IDs. Nomes, emails, datas apresentadas e descrições nunca são chaves de relacionamento.

## 1. Âmbito e decisões

O modelo é uma **constelação de estrelas** (*fact constellation*): várias tabelas de factos partilham dimensões conformadas. Não é uma única tabela gigante.

O Star Schema destina-se a relatórios e análise. A aplicação continuará a precisar de um modelo operacional normalizado para criar e atualizar registos. O modelo dimensional será alimentado a partir desse modelo operacional; não deve ser usado como substituto direto do mecanismo transacional.

### Regras de identificação

- Cada entidade tem uma chave primária estável, por exemplo aluno_id, evento_id, aula_id.
- Todas as chaves estrangeiras apontam para essas chaves primárias.
- Os IDs atuais do IndexedDB devem ser preservados durante a migração, sempre que existam.
- As dimensões recebem chaves próprias estáveis; guardam também o ID operacional de origem (source_id) para rastreabilidade.
- Uma alteração de nome não altera o ID.
- Não se criam relações por comparação de nomes.
- Não se reutilizam IDs eliminados.
- Datas e atributos derivados (dia da semana, mês, idade) são calculados a partir da data de referência; não são duplicados sem necessidade.

## 2. Dimensões conformadas

As dimensões abaixo são partilhadas pelas várias estrelas.

### DimAluno

**Grão:** uma linha por aluno.

| Campo | Origem/observação |
|---|---|
| aluno_key | Chave substituta da dimensão |
| aluno_id | ID operacional atual do aluno; único |
| nome | Nome completo |
| data_nascimento | Data de nascimento |
| estado | Estado atual: ativo/inativo |
| telefone_1, telefone_2 | Contactos atuais |
| email_1, email_2 | Emails atuais |
| notas | Notas do aluno |
| mensalidade, anuidade | Valores configurados no registo do aluno |
| criado_em | Data de criação, quando disponível |
| atualizado_em | Última atualização técnica |

Os valores de mensalidade/anuidade são atributos atuais do aluno; os valores efetivamente cobrados ficam nos factos financeiros. Se for necessário histórico de alterações destes valores, isso terá de ser definido separadamente, não presumido.

### DimData

**Grão:** uma linha por dia de calendário.

| Campo | Descrição |
|---|---|
| data_key | Inteiro YYYYMMDD |
| data | Data ISO |
| dia, dia_semana_num, dia_semana_nome | Atributos do dia |
| semana, mes, nome_mes, trimestre, ano | Atributos de calendário |

O dia da semana de uma presença é derivado da data da aula. Não é uma identidade separada nem uma relação por texto.

### DimModalidade

**Grão:** uma linha por modalidade.

| Campo | Descrição |
|---|---|
| modalidade_key | Chave substituta |
| modalidade_id | ID estável da modalidade |
| nome | Designação apresentada |

A aplicação atual define **Karate, Jiu-Jitsu e Defesa Pessoal**. Os nomes são atributos, não chaves.

### DimTipoAula

**Grão:** uma linha por tipo de aula configurado.

| Campo | Descrição |
|---|---|
| tipo_aula_key | Chave substituta |
| tipo_aula_id | ID estável |
| designacao | Designação. Valores oficiais: **3–5**, **6–8**, **9–12**, **13–17**, **18+**, **13+** e **Todos**. Os escalões 13–17 e 18+ são opções específicas; 13+ é uma opção adicional que agrega alunos a partir dos 13 anos. **Todos** representa uma aula sem restrição de escalão etário. |

### DimTipoEventoInscricao

**Grão:** um tipo de acontecimento no ciclo de vida da inscrição do aluno.

| Campo | Descrição |
|---|---|
| tipo_evento_inscricao_key | Chave substituta |
| tipo_evento | Inscrição inicial, renovação ou cancelamento |

Os tipos descrevem acontecimentos, não o estado atual do aluno. Uma renovação inicia um novo período de inscrição; um cancelamento termina o período ativo na data efetiva registada.

### DimEvento

**Grão:** uma linha por evento.

| Campo | Descrição |
|---|---|
| evento_key | Chave substituta |
| evento_id | ID operacional do evento |
| nome | Nome do evento |
| tipo_evento | Tipo atual (Estágio ou Competição) |
| data_evento_key | FK para DimData |
| local | Local |
| modalidade_key | FK para DimModalidade |
| notas | Notas |

### Dimensões/atributos ainda não confirmados

- **Instrutor:** o horário atual guarda teacher como texto livre. Não existe entidade Instrutor nem ID no formulário atual. Não se pode criar uma relação segura por nome. Para ligar instrutores por ID, é necessária uma entidade e um fluxo de gestão aprovados.
- **Graduações por modalidade:** Karate tem meios-cintos (por exemplo, branco-amarelo). Jiu-Jitsu deve suportar a cor do cinto e as tiras/graus no cinto (por exemplo, branco com 1 tira, branco com 2 tiras). Defesa Pessoal não usa cintos nem terá um catálogo de graduações formais nesta implementação. Não assumir uma sequência universal. A estrutura de catálogo só se aplica às modalidades com graduação formal confirmada. O código atual guarda `belt` como texto livre; a migração deve preservar todos os valores históricos, sem converter automaticamente registos de Defesa Pessoal em graduações inventadas.
- **Turma:** o horário tem nome livre e as presenças guardam um tipo de aula, mas o registo de presença não tem schedule_id/turma_id. Não ligar presenças a horários por comparação de nomes ou por inferência.

## 3. Tabelas de factos

### FactPresenca

**Grão:** um registo de presença de um aluno numa data, modalidade e tipo de aula, conforme o formulário atual.

| Campo | Tipo |
|---|---|
| presenca_id | PK; ID do registo atual |
| aluno_key | FK DimAluno |
| data_key | FK DimData |
| modalidade_key | FK DimModalidade |
| tipo_aula_key | FK DimTipoAula |
| quantidade_presencas | Medida, valor 1 |

**Origem atual:** attendance: id, studentId, date, modality, group. A modalidade identifica Karate, Jiu-Jitsu ou Defesa Pessoal; o tipo de aula identifica o escalão etário ou Todos.

**Nota:** a opção **Todos** é um valor funcional explícito (a aula destina-se a todos os escalões), não deve ser confundida com um valor em falta/desconhecido. **Limite identificado:** o formulário atual não guarda um ID de aula, instrutor ou horário específico. A data permite derivar o dia da semana. Não criar estes relacionamentos artificialmente.

### FactInscricaoAluno

**Grão:** um acontecimento do ciclo de vida da inscrição de um aluno no dojo (inscrição inicial, renovação ou cancelamento).

| Campo | Tipo |
|---|---|
| evento_inscricao_id | PK; ID operacional do acontecimento |
| aluno_key | FK DimAluno |
| data_evento_key | FK DimData; data em que o acontecimento foi registado/produziu efeito |
| tipo_evento_inscricao_key | FK DimTipoEventoInscricao |
| ano_inscricao | Ano de inscrição/renovação a que o acontecimento se refere |
| data_inicio_efetiva | Início do período de inscrição, quando aplicável |
| data_fim_efetiva | Fim do período de inscrição, quando aplicável |
| quantidade_eventos | Medida, valor 1 |

**Origem operacional:** `studentEnrollments` (folha Google Sheets `InscricoesAlunos`). Cada renovação é um novo acontecimento, nunca uma sobrescrita da inscrição anterior. O cancelamento fica registado como acontecimento separado, com a data efetiva do fim. Os períodos ativos podem ser reconstruídos pela sequência de acontecimentos; não se inferem meses de atividade apenas a partir do estado atual do aluno.

**Utilização analítica:** contar novas inscrições, renovações e cancelamentos; analisar retenção e duração dos períodos de inscrição; cruzar com FactDivida e FactPagamento. A dimensão aluno mantém o estado atual, mas não substitui este histórico.

### FactInscricaoEvento

**Grão:** uma inscrição de um aluno num evento.

| Campo | Tipo |
|---|---|
| inscricao_id | PK; ID do registo atual |
| aluno_key | FK DimAluno |
| evento_key | FK DimEvento |
| inscrito | Indicador de inscrição, conforme registo |
| presente | Indicador atual present |
| quantidade_inscricoes | Medida, valor 1 |

**Origem atual:** registrations: id, eventId, studentId, present.

A data e modalidade do evento são obtidas pela FK de evento, sem duplicar o nome do evento no facto.

### FactGraduacao

**Grão:** um registo de graduação de um aluno numa modalidade numa data.

| Campo | Tipo |
|---|---|
| graduacao_id | PK; ID do registo atual |
| aluno_key | FK DimAluno |
| modalidade_key | FK DimModalidade |
| data_key | FK DimData |
| graduacao_key | FK para catálogo de graduações específico da modalidade, quando o catálogo estiver validado; até lá preservar belt como texto original |
| graduacao | Designação apresentada da graduação |
| notas | Notas |
| quantidade_graduacoes | Medida, valor 1 |

**Origem atual:** graduations: id, studentId, modality, belt, date, notes.

O catálogo de graduações tem de ser específico por modalidade: Karate suporta meios-cintos; Jiu-Jitsu suporta cor do cinto e tiras/graus; Defesa Pessoal não tem catálogo de cintos nem graduação formal. Os registos históricos existentes são preservados tal como estão. Não assumir que Karate e Jiu-Jitsu têm a mesma estrutura. O instrutor responsável não é recolhido no formulário atual; não o adicionar ao modelo como se já existisse.

### FactDivida

**Grão:** uma obrigação financeira de um aluno, por tipo e período.

| Campo | Tipo |
|---|---|
| divida_id | PK; ID do registo atual |
| aluno_key | FK DimAluno |
| data_criacao_key | FK DimData, quando disponível |
| tipo_divida | Mensal ou anual (kind) |
| periodo | Período da obrigação |\n| evento_inscricao_id | FK opcional para o acontecimento de inscrição que fundamenta a cobrança, quando identificável |
| valor_devido | Medida monetária |
| valor_pago_acumulado | Medida monetária atual |
| estado | Estado financeiro atual |
| saldo_em_divida | Medida derivada: valor devido menos valor pago |

**Origem atual:** debts: id, studentId, kind, period, amount, paid, status, createdAt. O estado `annulled` exclui a cobrança dos saldos em aberto, mas preserva o registo para auditoria.

### FactPagamento

**Grão:** uma transação de pagamento registada.

| Campo | Tipo |
|---|---|
| pagamento_id | PK; ID do registo atual |
| aluno_key | FK DimAluno |
| data_pagamento_key | FK DimData |
| tipo_pagamento | Mensal, anual ou crédito (kind) |
| periodo | Período indicado, quando aplicável |
| valor | Medida monetária |
| notas | Notas |

**Origem atual:** payments: id, studentId, kind, period, amount, note, date.

**Limite identificado:** a aplicação atual atualiza o campo acumulado debts.paid, mas não regista uma tabela de alocação entre cada pagamento e cada dívida. Não inventar essa alocação retrospectivamente. Se for necessária rastreabilidade exata de pagamentos parciais por dívida, será uma alteração funcional a especificar.

### FactHorario

**Grão:** um horário recorrente configurado.

| Campo | Tipo |
|---|---|
| horario_id | PK; ID do registo atual |
| modalidade_key | FK DimModalidade |
| tipo_aula_key | FK DimTipoAula |
| dia_semana_num | Dia da semana |
| hora | Hora configurada |
| nome_turma | Nome livre atual |
| instrutor_texto | Valor atual de teacher, sem relação por nome |
| quantidade_horarios | Medida, valor 1 |

**Origem atual:** schedules: id, day, time, modality, group, name, teacher. A modalidade e o tipo de aula são dimensões distintas; o tipo de aula pode ser um escalão etário ou Todos.

Não existe uma relação atual entre este horário e os registos de presença.

## 4. Relações do modelo

~~~mermaid
erDiagram
  DIM_ALUNO ||--o{ FACT_PRESENCA : aluno_key
  DIM_DATA ||--o{ FACT_PRESENCA : data_key
  DIM_MODALIDADE ||--o{ FACT_PRESENCA : modalidade_key
  DIM_GRUPO_ETARIO ||--o{ FACT_PRESENCA : tipo_aula_key

  DIM_ALUNO ||--o{ FACT_INSCRICAO_ALUNO : aluno_key
  DIM_DATA ||--o{ FACT_INSCRICAO_ALUNO : data_evento_key
  DIM_TIPO_EVENTO_INSCRICAO ||--o{ FACT_INSCRICAO_ALUNO : tipo_evento_inscricao_key

  DIM_ALUNO ||--o{ FACT_INSCRICAO_EVENTO : aluno_key
  DIM_EVENTO ||--o{ FACT_INSCRICAO_EVENTO : evento_key
  DIM_DATA ||--o{ DIM_EVENTO : data_evento_key
  DIM_MODALIDADE ||--o{ DIM_EVENTO : modalidade_key

  DIM_ALUNO ||--o{ FACT_GRADUACAO : aluno_key
  DIM_MODALIDADE ||--o{ FACT_GRADUACAO : modalidade_key
  DIM_DATA ||--o{ FACT_GRADUACAO : data_key

  DIM_ALUNO ||--o{ FACT_DIVIDA : aluno_key
  DIM_DATA ||--o{ FACT_DIVIDA : data_criacao_key
  DIM_ALUNO ||--o{ FACT_PAGAMENTO : aluno_key
  DIM_DATA ||--o{ FACT_PAGAMENTO : data_pagamento_key

  DIM_MODALIDADE ||--o{ FACT_HORARIO : modalidade_key
  DIM_GRUPO_ETARIO ||--o{ FACT_HORARIO : tipo_aula_key
~~~

## 5. Dados operacionais que também existem na aplicação

Estes dados têm de continuar guardados, mesmo que não sejam factos analíticos:

| Entidade operacional | Conteúdo atual |
|---|---|
| students | Dados pessoais, contactos, modalidades, estado atual, mensalidade, anuidade e notas |\n| student_enrollment_events | Histórico de inscrição inicial, renovação e cancelamento, com datas efetivas e ano de inscrição (tabela operacional proposta) |
| attendance | Presença por aluno, data, modalidade e grupo |
| events | Nome, tipo, modalidade, data, local e notas |
| registrations | Relação aluno-evento e indicador de presença |
| graduations | Histórico de graduações |
| debts | Obrigações e montantes pagos acumulados |
| payments | Transações registadas |
| schedules | Horários recorrentes |
| settings | Configurações e crédito atual por aluno |
| meta | Ligação Google e configuração do backup |
| syncQueue | Alterações locais ainda não sincronizadas |
| backups | Cópias locais da base de dados |

As modalidades de cada aluno estão atualmente guardadas num array no registo do aluno. No modelo operacional relacional, isso deverá ser uma tabela de associação AlunoModalidade, com IDs nas duas pontas. A aplicação não guarda atualmente datas de início/fim dessa associação; não as inventar.

## 6. Lacunas reais identificadas no código atual

Estas são diferenças entre o que existe hoje no código e um modelo com relações explícitas:

1. **Presenças:** não têm aula_id, horario_id, tipo de aula ou instrutor. Guardam data, modalidade, tipo de aula e aluno.
2. **Horários:** têm dia da semana, hora, modalidade, tipo de aula, nome livre e instrutor em texto; não têm ID de instrutor nem duração/hora de fim.
3. **Eventos:** têm data única, não intervalo de datas.
4. **Pagamentos:** não têm método de pagamento nem alocação individual do montante às dívidas.
5. **Crédito:** o saldo é guardado em settings com uma chave textual credit:<studentId>; não existe livro de movimentos de crédito.
6. **Modalidades do aluno:** guardadas como array, sem tabela de associação nem histórico temporal.
7. **Tipos de aula:** existem no fluxo de presenças e horários como escalões etários, incluindo a opção Todos (sem escalão específico). O código atual tem uma lista desatualizada/incompatível com a definição funcional do dojo; deve ser corrigida para os escalões oficiais e incluir Todos. Não tratar isto como uma funcionalidade em falta.
8. **Cópias automáticas:** os backups estão em IndexedDB local, não numa tabela Google Sheets.
9. **Inscrições no dojo:** o código atual não tem histórico operacional de inscrição inicial, renovação anual e cancelamento. O estado ativo/inativo do aluno não permite reconstruir períodos anteriores. É necessária a entidade `student_enrollment_events`.\n10. **Schema Google atual:** a função de criação inicial de workbook tem cabeçalhos antigos e não corresponde integralmente aos campos atualmente usados pelo IndexedDB. A sincronização ativa usa folhas por tabela; `Registos` é apenas fonte de migração histórica.

As lacunas não são automaticamente novas funcionalidades. São pontos para decidir se devem continuar como estão ou se queres alterar a aplicação.

## 7. Regras de implementação Google Sheets

- Uma folha por tabela operacional/dimensão/facto, com cabeçalhos explícitos e estáveis.
- Uma coluna de ID primário em cada folha; FKs guardam IDs, nunca nomes.
- Valores monetários em formato numérico consistente, datas em ISO (YYYY-MM-DD) e timestamps em ISO 8601.
- Não guardar arrays JSON como substituto de relações; usar tabelas de associação.
- Validar FKs antes de inserir ou atualizar.
- Não eliminar fisicamente registos que já tenham factos associados sem uma regra de retenção aprovada.
- Manter o log técnico de sincronização separado das tabelas de negócio.
- Versão de schema explícita e migrações idempotentes.
- Migração inicial com contagem por tabela, verificação de IDs órfãos, duplicados e reconciliação de totais antes de ativar escrita.
- Não substituir a estratégia de sincronização append-only sem desenhar e testar resolução de conflitos e concorrência.

## 8. Sequência de trabalho

1. Validar as regras de negócio de inscrição, renovação anual, cancelamento e cobrança em períodos parciais.
2. Fechar o modelo operacional relacional (tabelas, colunas, tipos, PK/FK e regras).
3. Fechar o Star Schema (grão e medidas de cada facto).
4. Implementar o schema versionado no Google Sheets.
5. Migrar os registos atuais preservando os IDs.
6. Testar sincronização concorrente, leitura, escrita e modo offline com dados de teste.
7. Só depois ativar o novo modelo para dados reais.

**Estado:** decisões funcionais registadas; implementação e migração ainda não executadas. Nenhum dado operacional foi alterado por esta atualização documental.
