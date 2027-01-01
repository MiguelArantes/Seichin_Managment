# Seichin Dojo — Plano de validação antes da primeira utilização

## Pressuposto de dados

A aplicação ainda não está em produção. A primeira utilização será feita com uma Google Sheets nova, criada pela própria aplicação. Não é necessário suportar migrações de workbooks históricos nem preservar dados da base antiga.

A validação continua a proteger contra folhas incompletas, cabeçalhos fora de ordem ou estruturas inesperadas. Nesses casos, a aplicação deve parar e explicar o problema, sem tentar alterar silenciosamente a estrutura.

## Testes automatizados

- [x] Sintaxe de todos os módulos JavaScript (GitHub Actions).
- [x] Testes de domínio e regressões (GitHub Actions).
- [x] Grafo de imports e arranque/navegação no browser (GitHub Actions).
- [x] Integridade do dataset fictício (GitHub Actions).
- [x] Correspondência exata entre campos de domínio, ordem dos cabeçalhos e serialização (validação automatizada).
- [ ] Criação de todas as folhas e cabeçalhos numa Google Sheets nova.
- [ ] Inicialização de Modalidades, TiposAula e AlunoModalidade.
- [ ] Leitura e escrita de todos os tipos de registo.

## Testes funcionais com dados fictícios

Usar uma conta e uma pasta Google Drive exclusivas para testes. Nunca associar o dataset de demonstração a uma folha que contenha dados reais.

### Alunos e inscrições
- [ ] Criar, editar e consultar alunos com várias modalidades e várias turmas.
- [ ] Confirmar contactos, números de associado/federação, mensalidade, anuidade e data de inscrição.
- [ ] Confirmar inscrições, cancelamentos e respetivas datas efetivas.
- [ ] Confirmar que os históricos permanecem associados ao aluno.

### Presenças e horários
- [ ] Confirmar que o Risco de abandono considera também alunos sem qualquer presença, usando a data de inscrição como referência.
- [ ] Criar, editar e eliminar horários.
- [ ] Selecionar uma turma e confirmar que a lista apresenta apenas os alunos ativos associados a essa turma.
- [ ] Registar presenças individuais e em lote.
- [ ] Confirmar que cada presença guarda o horário selecionado.

### Financeiro
- [ ] Gerar mensalidades e anuidades sem duplicar dívidas.
- [ ] Registar pagamentos parciais e integrais.
- [ ] Criar e utilizar créditos/adiantamentos.
- [ ] Reduzir e aumentar pagamentos existentes e confirmar os saldos.
- [ ] Confirmar filtros, estados, métodos de pagamento e dados de fatura.

### Eventos e graduações
- [ ] Criar estágios e competições, inscrever alunos e marcar presenças.
- [ ] Confirmar filtros e histórico de graduações.
- [ ] Confirmar alertas de graduação há nove meses ou mais.
- [ ] Confirmar que Defesa Pessoal não permite graduações.

### Google, permissões e offline
- [ ] Criar workbook novo e verificar todas as folhas e cabeçalhos.
- [ ] Confirmar que os dados auxiliares são inicializados uma única vez e sem duplicações.
- [ ] Testar proprietário, utilizador autorizado com escrita e utilizador apenas de leitura.
- [ ] Testar dois utilizadores autorizados a escrever na mesma folha.
- [ ] Testar dois dispositivos, alterações concorrentes e sincronização.
- [ ] Desligar a rede, criar alterações e confirmar sincronização quando a ligação regressa.
- [ ] Exportar backup e restaurá-lo numa base local vazia.

## Critérios de aprovação

- Nenhum campo perdido ou escrito na coluna errada.
- Nenhum ID duplicado ou relação órfã.
- Nenhuma duplicação de dívida ou presença após repetir operações.
- Utilizadores autorizados conseguem escrever; leitores não conseguem alterar dados.
- Alterações offline não desaparecem antes de serem sincronizadas.
- Todos os cenários críticos passam antes da integração na main.

## Limites

Os testes automatizados e o browser smoke não substituem a validação real com uma Google Sheets de teste e contas com permissões distintas. A main e a publicação permanecem bloqueadas até essa validação estar concluída.
