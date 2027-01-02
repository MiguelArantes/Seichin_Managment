// Canonical Google Sheets schema.
// Keep workbook creation and synchronization on this single source of truth.
// Add every new persisted field here; the generator and sync migration consume it.
export const BASE_HEADERS={
 Alunos:["id","nome","nascimento","estado","telefone1","telefone2","email1","email2","mensalidade","anuidade","notas","criado_em","atualizado_em","modalidades","numero_associado","numero_federacao_karate","numero_federacao_jiu_jitsu","data_inscricao","numero_associado_karate","numero_associado_jiu_jitsu","turmas_ids"],
 Modalidades:["id","nome"],
 AlunoModalidade:["id","aluno_id","modalidade_id"],
 InscricoesAlunos:["id","aluno_id","tipo_evento","data_evento","data_efetiva","ano_inscricao","notas"],
 TiposAula:["id","designacao"],
 Presencas:["id","aluno_id","modalidade_id","tipo_aula_id","data","horario_id"],
 Eventos:["id","nome","tipo","modalidade_id","data","local","notas"],
 Inscricoes:["id","evento_id","aluno_id","presente","peso_kg"],
 Graduacoes:["id","aluno_id","modalidade_id","catalogo_graduacao_id","graduacao_texto","data","notas","tipo_graduacao","valor_graduacao","cor_cinto"],
 CatalogoGraduacoes:["id","modalidade_id","designacao","cor_base","meio_cinto","numero_tiras","ordem"],
 Dividas:["id","aluno_id","tipo","periodo","valor","pago","estado","criado_em"],
 Pagamentos:["id","aluno_id","tipo","periodo","valor","nota","data","metodo","fatura_emitida","numero_fatura"],
 Horarios:["id","dia","hora","modalidade_id","tipo_aula_id","nome_turma","instrutor_texto"],
 Configuracoes:["id","valor"],
 Metadados:["id","valor"]
};
export const SHEET_HEADER_ADDITIONS={Graduacoes:["tipo_graduacao","valor_graduacao","cor_cinto"]};
export const SHEET_HEADERS=Object.fromEntries(Object.entries(BASE_HEADERS).map(([name,headers])=>[name,[...headers,"apagado","sync_atualizado_em"]]));
