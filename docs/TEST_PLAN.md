# Seichin Dojo — Plano de testes funcionais

## Ambiente seguro

1. Abrir a branch de teste numa origem de preview ou servidor local com `?demo=1` no URL. Este parâmetro selecciona uma base IndexedDB separada (`seichin-dojo-demo`).
2. Usar um perfil Chrome separado.
3. Em Gestão → Dados de demonstração, carregar o dataset fictício.
4. Criar uma Google Sheet vazia e exclusiva para testes, na conta do proprietário.
5. Ligar a conta do proprietário e associar essa folha de teste.
6. Confirmar que os dados são fictícios (endereços `example.test`) e que a folha associada é a de teste.

**Nunca importar este fixture para a folha de produção.** O modo `?demo=1` isola a IndexedDB local, mas sincroniza com a folha Google que estiver associada. A importação substitui atomicamente os dados locais e prepara os registos para sincronização; não é uma mesclagem.

## Cobertura do cenário

| Área | Dados |
|---|---:|
| Alunos | 20 |
| Modalidades | Karate, Jiu-Jitsu, Defesa Pessoal |
| Horários | 8 |
| Presenças | 120 |
| Estágios e competições | 5 eventos / 30 inscrições |
| Graduações | 12 |
| Dívidas | 40 |
| Pagamentos | 14 |
| Inscrições | 20 iniciais + 2 cancelamentos |

O fixture inclui alunos com múltiplas modalidades, contactos secundários, diferentes mensalidades, graduações, pagamentos parciais, dívidas pagas/em aberto e alunos cancelados.

## Testes manuais

### Alunos e inscrições
- [ ] Pesquisar aluno por nome.
- [ ] Filtrar alunos por modalidade e combinar o filtro com a pesquisa.
- [ ] Abrir ficha e confirmar dados pessoais, modalidades, contactos e números federativos.
- [ ] Confirmar histórico de presenças, graduações, eventos, inscrições e financeiro.
- [ ] Editar e guardar um aluno; confirmar que o ID se mantém.
- [ ] Tentar apagar aluno com histórico; a operação deve ser recusada e orientar para cancelamento.
- [ ] Registar cancelamento com data futura; o aluno deve permanecer ativo até à data efectiva.
- [ ] Confirmar que um cancelamento passado deixa o aluno inactivo.

### Presenças e horários
- [ ] Registar presenças de vários alunos na mesma data/modalidade/turma.
- [ ] Repetir o registo; não devem ser criadas presenças duplicadas.
- [ ] Alterar modalidade e confirmar que a lista de alunos é actualizada.
- [ ] Escolher uma data e confirmar que o seletor de horário mostra as turmas desse dia.
- [ ] Selecionar um horário e confirmar que modalidade e escalão são preenchidos automaticamente.
- [ ] Criar, editar e eliminar um horário.
- [ ] Confirmar que presenças continuam associadas a aluno, data, modalidade e escalão; não existe ligação persistida a uma sessão específica.

### Financeiro
- [ ] Confirmar recebimentos do mês e saldo por regularizar.
- [ ] Filtrar dívidas por mensalidade/anuidade e estado.
- [ ] Registar pagamento parcial e confirmar saldo.
- [ ] Registar pagamento integral e confirmar estado pago.
- [ ] Registar adiantamento e confirmar saldo de crédito.
- [ ] Gerar dívidas mensais duas vezes; a segunda execução não deve duplicar.
- [ ] Anular uma dívida e confirmar que deixa de integrar o saldo em aberto.
- [ ] Confirmar que o histórico de pagamentos mantém os registos.

### Eventos e graduações
- [ ] Criar estágio e competição.
- [ ] Inscrever aluno e impedir inscrição duplicada.
- [ ] Marcar/desmarcar presença em evento.
- [ ] Gerar lista de participantes.
- [ ] Filtrar graduações por aluno e modalidade.
- [ ] Confirmar alertas para mais de nove meses sem graduação.

### Google e permissões
- [ ] Criar um workbook novo e confirmar que todas as folhas e colunas definidas em `src/integrations/google/schema.js` são geradas, incluindo `InscricoesAlunos` e `data_inscricao`.
- [ ] Num workbook de teste já existente, acrescentar temporariamente um campo de teste ao schema e confirmar que a sincronização insere a coluna antes de `apagado` e `sync_atualizado_em`, sem perder dados; depois remover o campo de teste do código.
- [ ] Proprietário cria workbook de teste e confirmar os cabeçalhos, incluindo `data_inscricao`.
- [ ] Proprietário cria/edita/elimina registos e confirma sincronização.
- [ ] Utilizador não proprietário com permissão Google de editor abre a app: deve ficar em modo de consulta e não enviar alterações.
- [ ] Utilizador leitor abre a app: consulta sem escrita.
- [ ] Confirmar que a sincronização de consulta não cria folhas nem altera cabeçalhos.
- [ ] Testar dois dispositivos com o proprietário.
- [ ] Desligar a rede, criar alterações, voltar a ligar e confirmar esvaziamento da fila.
- [ ] Exportar backup, importar numa base local vazia e verificar contagens.

## Critérios de aprovação

- Nenhuma FK órfã nem ID duplicado.
- Nenhuma duplicação de dívida ou presença após repetir operações.
- O estado do aluno respeita a data efectiva de inscrição/cancelamento.
- Só o proprietário sincroniza escritas para a folha Google.
- A importação de backup valida toda a estrutura antes de alterar dados e substitui os dados locais numa transacção única.
- Todos os cenários críticos são executados com sucesso antes de usar dados reais.

## Limites conhecidos

- A presença continua ligada a aluno, data, modalidade e escalão, não a um horário recorrente específico; esta relação foi explicitamente deixada fora do modelo aprovado.
- A aplicação não guarda alocação individual de cada pagamento a cada dívida.
- A integração Google deve ser testada com contas reais de teste e permissões efectivas; a validação automatizada do fixture não substitui esses testes.
\nSee [the full v16 prototype parity audit](./PROTOTYPE_PARITY_AUDIT.md) for the feature-by-feature comparison and the two remaining model decisions.\n
## Turmas habituais e presenças ligadas ao horário

- [ ] Editar um aluno e associar duas turmas habituais de horários diferentes; guardar, reabrir a ficha e confirmar as duas associações.
- [ ] Remover uma associação habitual e confirmar que o horário continua disponível para outros alunos.
- [ ] Registar presença escolhendo um horário concreto; confirmar que a lista de alunos habituais prioriza os alunos associados a esse horário e mantém os restantes disponíveis como outros alunos.
- [ ] Guardar presenças e confirmar que cada registo contém o horário seleccionado, incluindo quando se registam vários alunos de uma vez.
- [ ] Reabrir o histórico do aluno e confirmar que as presenças e associações continuam correctas.
- [ ] Editar o horário e confirmar que as referências das presenças continuam válidas.
- [ ] Tentar eliminar um horário já usado em presenças; a aplicação deve impedir a eliminação para proteger o histórico.
- [ ] Confirmar sincronização Google Sheets das colunas `turmas_ids` e `horario_id`, tanto em workbook novo como numa migração aditiva de workbook existente.
- [ ] Confirmar que Defesa Pessoal não apresenta nem permite registar graduações.
