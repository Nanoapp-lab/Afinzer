-- Restrição complementar ao aceite; configuração permanece desligada até o portal com aceite estar publicado.
-- Política restritiva: nunca amplia as permissões existentes.
CREATE FUNCTION public.afinzer_acesso_social_liberado() RETURNS boolean
LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$
 SELECT auth.uid() IS NOT NULL AND (NOT COALESCE((SELECT ativo FROM afinzer_legal_private.config WHERE versao='beta-2026-12-10-v1'),true)
 OR EXISTS(SELECT 1 FROM afinzer_legal_private.aceites WHERE usuario_id=auth.uid() AND versao='beta-2026-12-10-v1'));
$$;
REVOKE ALL ON FUNCTION public.afinzer_acesso_social_liberado() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.afinzer_acesso_social_liberado() TO authenticated;

-- Dados sociais acessíveis diretamente e por Realtime.
DO $$
DECLARE t text;
BEGIN
 FOREACH t IN ARRAY ARRAY['mensagens','sintonias','salas','posts','comentarios_posts','curtidas_posts','comunidade_perguntas','comunidade_respostas','descartes_deck','radar_preferencias','cores_texto_chat','mensagens_diretas','conversas_diretas_estado','cegas_conversas','cegas_mensagens','cegas_deck_perfis','cegas_deck_convites','cegas_fila','dispositivos_musica','consentimentos_musica','planos_usuario','uso_chat_global','uso_salas_assunto'] LOOP
  EXECUTE format('CREATE POLICY afinzer_termos_obrigatorios ON public.%I AS RESTRICTIVE FOR ALL TO authenticated USING ((SELECT public.afinzer_acesso_social_liberado())) WITH CHECK ((SELECT public.afinzer_acesso_social_liberado()))',t);
 END LOOP;
END $$;
-- Perfil próprio permanece acessível para concluir cadastro, mas não o de terceiros.
CREATE POLICY afinzer_termos_perfil_leitura ON public.usuarios AS RESTRICTIVE FOR SELECT TO authenticated USING (id=(SELECT auth.uid()) OR (SELECT public.afinzer_acesso_social_liberado()));
CREATE POLICY afinzer_termos_perfil_edicao ON public.usuarios AS RESTRICTIVE FOR UPDATE TO authenticated USING ((SELECT public.afinzer_acesso_social_liberado())) WITH CHECK ((SELECT public.afinzer_acesso_social_liberado()));
CREATE POLICY afinzer_termos_sem_anon_chat ON public.mensagens AS RESTRICTIVE FOR ALL TO anon USING (false) WITH CHECK (false);
CREATE POLICY afinzer_termos_sem_anon_perfil ON public.usuarios AS RESTRICTIVE FOR ALL TO anon USING (false) WITH CHECK (false);

-- Upload e alteração de mídias exigem aceite. Exclusão permanece sujeita à política própria.
CREATE POLICY afinzer_termos_upload ON storage.objects AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK ((SELECT public.afinzer_acesso_social_liberado()));
CREATE POLICY afinzer_termos_edicao_midia ON storage.objects AS RESTRICTIVE FOR UPDATE TO authenticated USING ((SELECT public.afinzer_acesso_social_liberado())) WITH CHECK ((SELECT public.afinzer_acesso_social_liberado()));

-- Hook global requer permissão administrativa indisponível. RPCs SECURITY DEFINER necessitam proteção própria antes da ativação.
