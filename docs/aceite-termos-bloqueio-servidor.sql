-- Restrição complementar ao aceite; configuração permanece desligada até o portal com aceite estar publicado.
-- Política restritiva: nunca amplia as permissões existentes.
CREATE FUNCTION public.afinzer_acesso_social_liberado() RETURNS boolean
LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$
 SELECT auth.uid() IS NOT NULL AND (NOT COALESCE((SELECT ativo FROM afinzer_legal_private.config WHERE versao='beta-2026-12-10-v1'),true)
 OR EXISTS(SELECT 1 FROM afinzer_legal_private.aceites WHERE usuario_id=auth.uid() AND versao='beta-2026-12-10-v1'));
$$;
REVOKE ALL ON FUNCTION public.afinzer_acesso_social_liberado() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.afinzer_acesso_social_liberado() TO authenticated;

-- Data API: inclui RPCs SECURITY DEFINER que não passam por RLS do chamador.
-- Preserva login/perfil próprio para provisionamento, aceite e ações de proteção.
CREATE FUNCTION public.afinzer_verificar_aceite_api() RETURNS void
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE p text := trim(both '/' from coalesce(current_setting('request.path',true),'')); m text := current_setting('request.method',true);
BEGIN
 IF current_user <> 'authenticated' THEN RETURN; END IF;
 IF public.afinzer_acesso_social_liberado() THEN RETURN; END IF;
 IF p IN ('rpc/afinzer_termos_status','rpc/afinzer_termos_aceitar','rpc/afinzer_beta_status','rpc/afinzer_music_stop','rpc/afinzer_denunciar_mensagem','rpc/cegas_denunciar','rpc/cegas_bloquear','rpc/cegas_encerrar','rpc/cegas_cancelar','rpc/cegas_deck_pausar','rpc/moderacao_minha_restricao','rpc/moderacao_eh_admin') THEN RETURN; END IF;
 IF p='usuarios' AND m IN ('GET','HEAD','POST') THEN RETURN; END IF;
 IF p='bloqueios_usuario' OR (p='denuncias' AND m='POST') THEN RETURN; END IF;
 RAISE EXCEPTION 'Aceite os termos do Afinzer em https://afinzer.com.br/aceite.html antes de continuar.' USING ERRCODE='42501';
END;
$$;
REVOKE ALL ON FUNCTION public.afinzer_verificar_aceite_api() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.afinzer_verificar_aceite_api() TO anon, authenticated, service_role;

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

-- Não sobrescrever hook existente sem revisão.
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM pg_catalog.pg_roles WHERE rolname='authenticator' AND EXISTS(SELECT 1 FROM unnest(rolconfig) x WHERE x LIKE 'pgrst.db_pre_request=%')) THEN RAISE EXCEPTION 'Hook existente: revisar antes de aplicar'; END IF;
END $$;
ALTER ROLE authenticator SET pgrst.db_pre_request = 'public.afinzer_verificar_aceite_api';
NOTIFY pgrst,'reload config';
NOTIFY pgrst,'reload schema';
-- Ativar apenas após teste REST real e publicação da tela de aceite.
-- UPDATE afinzer_legal_private.config SET ativo=true WHERE versao='beta-2026-12-10-v1';
