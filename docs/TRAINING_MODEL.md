# Modelo de modalidades, grupos e graduações

**Estado:** proposta estrutural inicial, em implementação na branch `refactoring/modalities-graduations-groups`.

## Separações obrigatórias

- **Modalidade:** prática principal do aluno (Karate, Jiu-Jitsu ou MMA).
- **Grupo de treino:** agrupamento operacional associado a uma modalidade. Os escalões etários são grupos; Kata e Kumite são grupos/disciplinas exclusivos de Karate.
- **Turma/horário:** ocorrência recorrente com dia, hora, modalidade e grupo.
- **Presença:** ocorrência de um aluno numa data, modalidade, grupo e, opcionalmente, horário.
- **Graduação:** progressão técnica independente do conceito de grupo ou turma.

Um aluno continua a ser uma única entidade e pode ter várias modalidades e várias associações a grupos/turmas.

## Graduações

### Karate
Guardar a graduação como estrutura:
- `rankType`: `Kyu` ou `Dan`;
- `rankNumber`: número da graduação;
- `displayLabel`: designação apresentada;
- `beltColour`: cor derivada do catálogo validado;
- `catalogueGraduationId`: referência ao catálogo.

O Kyu/Dan é o valor técnico. A cor do cinto é uma representação visual obtida a partir do catálogo do dojo. Não inferir a cor nem a sequência sem validar o catálogo real.

### Jiu-Jitsu
Manter o sistema de cintos, incluindo cor/base e tiras/graus quando aplicável. Não impor a sequência nem a nomenclatura sem validação.

### MMA
Não assumir que existe graduação por cinto. A modalidade não recebe um sistema de graduação por defeito.

## Compatibilidade e migração

- Preservar todos os valores históricos de modalidade e graduação.
- A designação antiga `Defesa Pessoal` é reconhecida como legado e pode ser apresentada como MMA após confirmação da correspondência. Não reescrever registos históricos automaticamente nesta fase.
- Manter o campo histórico `belt`/texto de graduação durante a migração.
- Adicionar os novos campos ao esquema canónico Google Sheets e ao codec, com migração versionada e testes round-trip, antes de os formulários começarem a gravá-los.
- Não converter automaticamente escalões, presenças ou turmas antigas em Kata/Kumite.

## Alterações de estrutura previstas

1. `src/domain/training-catalog.js`: catálogo de modalidades, grupos e sistemas de graduação.
2. `src/domain/dojo-constants.js`: compatibilidade temporária e separação dos catálogos legados/ativos.
3. `src/domain/training-service.js`: validação de graduações por modalidade e validação de grupos por modalidade.
4. `src/integrations/google/schema.js` e `record-codec.js`: novos campos e serialização compatível.
5. `src/app/views/students.js`, `student-profile.js`: edição e apresentação de modalidade/grupos/graduações.
6. `src/app/views/schedules.js`, `attendance.js` e respetivos binders: grupos filtrados pela modalidade.
7. Dashboard, alertas, PDFs e testes: contabilização por modalidade e grupo, sem duplicar alunos.

## Regra de segurança

Não eliminar nem substituir dados existentes por inferência. A migração deve produzir backup, manter IDs e texto histórico, ser idempotente e validar contagens e relações antes de ativar a nova estrutura.
