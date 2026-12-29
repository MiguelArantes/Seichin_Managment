# Seichin Dojo — Modelo operacional relacional

**Estado:** modelo operacional alvo parcialmente implementado. O sincronizador Google Sheets já usa folhas por entidade e IDs/FKs explícitos, mas o IndexedDB ainda mantém alguns campos legados como arrays/rótulos (por exemplo, `students.modalities`). A normalização integral depende da migração faseada descrita no final deste documento.  
**Regra:** todas as relações usam IDs estáveis. Nomes e rótulos são atributos mutáveis e nunca são chaves. IDs eliminados não são reutilizados.

Este modelo operacional normalizado é a fonte transacional. O [Star Schema](./STAR_SCHEMA.md) é uma camada analítica separada, alimentada a partir destas entidades.

## Convenções

- Todas as entidades têm `id` único e permanente.
- Todas as FKs apontam para um `id` existente; validar antes de gravar.
- Manter os IDs atuais durante a migração.
- Campos de texto históricos são preservados. Só converter para referências de catálogo quando a correspondência for inequívoca.
- Datas de negócio em ISO `YYYY-MM-DD`; timestamps técnicos em ISO 8601.
- Não eliminar fisicamente entidades com histórico associado sem regra de retenção aprovada.

## Entidades e relações

### Catálogos

| Tabela | Campos principais | Relações / regras |
|---|---|---|
| `modalities` | `id`, `name` | Catálogo: Karate, Jiu-Jitsu, Defesa Pessoal. |
| `class_types` | `id`, `label` | Catálogo: 3–5, 6–8, 9–12, 13–17, 18+, 13+, Todos. `Todos` é uma opção funcional explícita. |
| `graduation_catalog` | `id`, `modality_id`, `label`, `belt_base`, `is_half_belt`, `stripe_count`, `sequence_order` | Apenas para modalidades com graduação formal confirmada. Campos específicos são opcionais conforme a modalidade; não assumir sequências. |
| `settings` | `id`, `value` | Mantém configurações atuais, incluindo valores não normalizados que não tenham catálogo próprio. |
| `meta` | `id`, campos técnicos atuais | Ligação Google, versão de schema e configuração de backup. |

Modalidades e graduação:
- **Karate:** catálogo próprio, com suporte a meios-cintos (ex.: branco-amarelo).
- **Jiu-Jitsu:** catálogo próprio, com cor/base do cinto e número de tiras/graus. Não fixar a nomenclatura nem a sequência sem validação do dojo.
- **Defesa Pessoal:** sem cintos e sem catálogo de graduação formal. Não criar cores, graus ou níveis fictícios.
- Os registos históricos de graduação em texto livre são preservados, mesmo quando não correspondem a um catálogo atual.

### Alunos e modalidades

| Tabela | Campos principais | Relações / regras |
|---|---|---|
| `students` | `id`, `name`, `birthDate`, `status`, `phone1`, `phone2`, `email1`, `email2`, `monthlyFee`, `annualFee`, `notes`, `createdAt`, `updatedAt` | Entidade aluno. |
| `student_modalities` | `id`, `student_id`, `modality_id` | Associação N:N. Unicidade lógica em `(student_id, modality_id)`. Substitui o array `students.modalities` depois de migração validada. |

Não foram adicionadas datas de início/fim à associação, porque não existem nos dados atuais.

### Inscrição e renovação no dojo

| Tabela | Campos principais | Relações / regras |
|---|---|---|
| `studentEnrollments` (folha `InscricoesAlunos`) | `id`, `studentId`, `eventType`, `eventDate`, `effectiveDate`, `enrollmentYear`, `notes` | Histórico de acontecimentos: `initial_enrollment`, `renewal` e `cancellation`. Cada renovação cria um novo registo. O cancelamento regista a data efetiva de fim do período ativo. O aluno mantém-se em `students`; não é apagado. |

Regras:
- `student_id` é FK para `students.id`.
- `event_date` é a data do acontecimento; `effective_start_date`/`effective_end_date` determinam o período de inscrição a que se aplica.
- Inscrição inicial e renovação iniciam um período de inscrição; cancelamento termina-o. Não alterar nem apagar acontecimentos anteriores: corrigir através de um novo registo auditável, se necessário.
- O estado atual do aluno é um resumo operacional; o histórico de inscrição é a fonte para determinar em que períodos deve haver cobrança.
- A renovação anual é um acontecimento explícito, não uma simples alteração do estado `active`. A cobrança da anuidade é criada quando se regista a inscrição inicial ou renovação para o ano indicado.
- As mensalidades são cobradas no início de cada mês: só é criada dívida se a inscrição estiver ativa no primeiro dia desse mês. Uma inscrição iniciada depois do primeiro dia só começa a gerar mensalidades no mês seguinte. Um cancelamento durante o mês não apaga automaticamente a cobrança já criada no início desse mês; o Sensei pode anulá-la ou apagá-la. Não gerar dívidas nos meses em que o aluno esteve inativo nem cobrar retroativamente esses intervalos quando regressa.
- A regra de cobrança quando a inscrição/cancelamento ocorre a meio do mês (mês completo ou proporcional) permanece por definir; não assumir prorrata.

### Aulas e presenças

| Tabela | Campos principais | Relações / regras |
|---|---|---|
| `schedules` | `id`, `day`, `time`, `modality_id`, `class_type_id`, `name`, `teacher` | Horário recorrente. `teacher` mantém-se texto livre; não existe entidade de instrutor aprovada. |
| `attendance` | `id`, `date`, `student_id`, `modality_id`, `class_type_id` | Cada presença aponta para aluno, modalidade e tipo de aula por ID. O modelo atual não associa presença a um horário específico; não inferir essa ligação. |

### Eventos e inscrições

| Tabela | Campos principais | Relações / regras |
|---|---|---|
| `events` | `id`, `name`, `type`, `modality_id`, `date`, `location`, `notes` | Tipos atuais: Estágio e Competição. |
| `registrations` | `id`, `event_id`, `student_id`, `present` | Associação aluno-evento. A existência do registo representa inscrição; `present` regista presença no evento. |

### Graduações históricas

| Tabela | Campos principais | Relações / regras |
|---|---|---|
| `graduations` | `id`, `student_id`, `modality_id`, `graduation_catalog_id` (nullable), `belt_text`, `date`, `notes` | Mantém o texto histórico original. A FK de catálogo só é preenchida quando existir uma correspondência validada para a modalidade. Não criar graduações de Defesa Pessoal por inferência. |

### Financeiro

| Tabela | Campos principais | Relações / regras |
|---|---|---|
| `debts` | `id`, `student_id`, `kind`, `period`, `amount`, `paid`, `status`, `createdAt` | `kind`: mensal ou anual. Preservar os estados atuais. |
| `payments` | `id`, `student_id`, `kind`, `period`, `amount`, `note`, `date` | `kind` atual inclui mensal, anual e crédito/adiantamento. |
| Crédito | atualmente em `settings` | Chave histórica `credit:<studentId>`; migração futura deve criar registos com FK para aluno sem perder saldo. |

A aplicação atual não guarda alocação individual de cada pagamento a cada dívida. Não criar essa relação retroativamente. O campo `debts.paid` continua a representar o acumulado registado.

## Integridade referencial

Antes de aceitar uma escrita:
1. Confirmar que cada FK existe.
2. Confirmar que a modalidade associada ao aluno é coerente com presenças, horários, eventos ou graduações quando essa regra estiver efetivamente definida.
3. Impedir duplicados nas associações aluno-modalidade.
4. Preservar o ID do registo em atualizações.
5. Em eliminações, aplicar a política de retenção aprovada e não deixar FKs órfãs.

## Migração e sincronização

A migração deve ser versionada, idempotente e executada por fases:
1. Fazer cópia de segurança local e exportação JSON antes de alterar dados.
2. Criar os catálogos com IDs estáveis e guardar um mapa explícito entre rótulos antigos e IDs novos.
3. Migrar `students.modalities[]` para `student_modalities`, mantendo o campo antigo até à reconciliação.
4. Migrar modalidade e tipo de aula em presenças/horários para FKs, preservando o valor original em caso de correspondência desconhecida.
5. Migrar modalidade em eventos e graduações para FK.
6. Ligar graduações ao catálogo apenas quando validadas; manter sempre `belt_text`.
7. Migrar crédito sem alterar o saldo.
8. Validar contagens, IDs duplicados, FKs órfãs, somas financeiras e igualdade dos dados antes/depois.
9. Só depois mudar os formulários e a sincronização para escrever o modelo normalizado.

O Google Sheets deve espelhar as tabelas operacionais, com uma folha por tabela e IDs/FKs explícitos. A implementação atual escreve diretamente nas folhas de cada entidade, usando colunas técnicas de eliminação lógica e timestamp. A folha antiga `Registos`, quando existe, é mantida apenas como fonte de migração histórica; não é o mecanismo ativo de sincronização. A sincronização deve transportar IDs e validar a estrutura das folhas; não reconstruir relações por nomes.

## Fora do âmbito desta implementação sem decisão explícita

Não adicionar instrutores como entidade, aulas ligadas às presenças, durações de aulas, faltas justificadas, métodos de pagamento, alocação pagamento-dívida, datas de associação modalidade-aluno ou novos estados financeiros. O histórico de cancelamento referido neste modelo é exclusivamente o cancelamento da inscrição no dojo.
