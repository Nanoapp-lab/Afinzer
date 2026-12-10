CREATE FUNCTION public.afinzer_exigir_aceite() RETURNS void LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path='' AS $$
BEGIN
 IF NOT public.afinzer_acesso_social_liberado() THEN RAISE EXCEPTION 'Aceite os termos do Afinzer em https://afinzer.com.br/aceite.html.' USING ERRCODE='42501'; END IF;
END $$;
REVOKE ALL ON FUNCTION public.afinzer_exigir_aceite() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.afinzer_exigir_aceite() TO authenticated;
-- Proteção das RPCs sociais que executam com privilégios do proprietário e podem ignorar RLS.
-- Não modifica regras de planos; não impede revogação musical, denúncias, bloqueio ou saída.
DO $guard$
DECLARE f record; olddef text; newdef text; condition text; names text[] := ARRAY[
 'cegas_deck_aceitar','cegas_deck_convidar','cegas_deck_proximo','cegas_deck_publicar','cegas_deck_status',
 'cegas_entrar','cegas_enviar','cegas_estado','cegas_listar_mensagens','cegas_revelar','cegas_status',
 'criar_sala_premium','criar_sala_premium_com_duracao','curtir_usuario','minhas_curtidas_recebidas',
 'listar_curtidas_recebidas','enviar_mensagem_direta','minha_caixa_entrada','minhas_mensagens_diretas',
 'objetivos_conexao_deck','afinzer_presenca_sala','sinal_presenca_app','publicar_estado_musica',
 'definir_consentimento_musica','tempo_chat_global','tempo_sala_assunto','tempo_assunto_compartilhado','definir_plano_teste'
]; n integer := 0;
BEGIN
 FOR f IN SELECT p.oid,p.proname,l.lanname,p.prosrc FROM pg_proc p JOIN pg_namespace ns ON ns.oid=p.pronamespace JOIN pg_language l ON l.oid=p.prolang
  WHERE ns.nspname='public' AND p.proname=ANY(names)
 LOOP
  IF f.lanname <> 'plpgsql' OR f.prosrc !~* '(^|[[:space:]])begin[[:space:]]' OR f.prosrc LIKE '%afinzer_exigir_aceite%' THEN RAISE EXCEPTION 'Revisão manual necessária: %', f.proname; END IF;
  condition := CASE
   WHEN f.proname IN ('afinzer_presenca_sala','tempo_chat_global','tempo_sala_assunto','tempo_assunto_compartilhado') THEN 'p_acao IS DISTINCT FROM ''sair'''
   WHEN f.proname IN ('sinal_presenca_app','definir_consentimento_musica') THEN 'p_ativo IS DISTINCT FROM false'
   WHEN f.proname='publicar_estado_musica' THEN 'p_estado IS DISTINCT FROM ''stopped'' AND p_consentimento_dispositivo IS DISTINCT FROM false'
   WHEN f.proname='definir_plano_teste' THEN 'p_modo IS DISTINCT FROM ''real'''
   ELSE 'true' END;
  olddef := pg_get_functiondef(f.oid);
  newdef := replace(olddef,f.prosrc,regexp_replace(f.prosrc,'(^|[[:space:]])(begin)([[:space:]])',E'\\1\\2\\3  IF ('||condition||') AND auth.uid() IS NOT NULL THEN PERFORM public.afinzer_exigir_aceite(); END IF;'||chr(10),'i'));
  IF newdef=olddef THEN RAISE EXCEPTION 'Não foi possível inserir guarda: %', f.proname; END IF;
  EXECUTE newdef; n := n+1;
 END LOOP;
 IF n<>cardinality(names) THEN RAISE EXCEPTION 'Lista de RPCs mudou: % de %',n,cardinality(names); END IF;
END
$guard$;
-- RPCs SQL: preservar linguagem, tipo de retorno e demais propriedades.
DO $guard$
DECLARE f record; b text; d text; n integer:=0;
BEGIN
 FOR f IN SELECT p.oid,p.proname,p.prosrc FROM pg_proc p JOIN pg_namespace ns ON ns.oid=p.pronamespace
  WHERE ns.nspname='public' AND p.proname IN ('buscar_afinidades','presenca_conexoes_enviadas','disponibilidade_do_perfil','moderacao_meus_contatos_restritos','afinzer_music_pair','afinzer_music_renew','afinzer_music_visible')
 LOOP
  b:=CASE f.proname
   WHEN 'buscar_afinidades' THEN replace(f.prosrc,'where u.id = (select auth.uid())','where u.id = (select auth.uid()) AND public.afinzer_acesso_social_liberado()')
   WHEN 'presenca_conexoes_enviadas' THEN replace(f.prosrc,'WHERE s.remetente_id=auth.uid()','WHERE s.remetente_id=auth.uid() AND public.afinzer_acesso_social_liberado()')
   WHEN 'disponibilidade_do_perfil' THEN replace(f.prosrc,'AND auth.uid() IS NOT NULL','AND auth.uid() IS NOT NULL AND public.afinzer_acesso_social_liberado()')
   WHEN 'moderacao_meus_contatos_restritos' THEN replace(f.prosrc,'where (select auth.uid()) is not null','where (select auth.uid()) is not null AND public.afinzer_acesso_social_liberado()')
   WHEN 'afinzer_music_pair' THEN 'SELECT CASE WHEN public.afinzer_acesso_social_liberado() THEN afinzer_music_private.pair(p_hash,p_source) ELSE false END'
   WHEN 'afinzer_music_renew' THEN 'SELECT CASE WHEN public.afinzer_acesso_social_liberado() THEN afinzer_music_private.renew(p_hash) ELSE false END'
   WHEN 'afinzer_music_visible' THEN 'SELECT CASE WHEN public.afinzer_acesso_social_liberado() THEN afinzer_music_private.visible(p_ids) ELSE ''[]''::jsonb END' END;
  IF b=f.prosrc OR b IS NULL THEN RAISE EXCEPTION 'Revisão SQL necessária: %',f.proname; END IF;
  d:=replace(pg_get_functiondef(f.oid),f.prosrc,b); EXECUTE d; n:=n+1;
 END LOOP;
 IF n<>7 THEN RAISE EXCEPTION 'Lista SQL mudou'; END IF;
END $guard$;
-- Publicação anônima via chave de música: não publica para contas sem aceite; limpeza permanece possível.
DO $guard$
DECLARE f record; b text;
BEGIN
 SELECT p.oid,p.prosrc INTO STRICT f FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='afinzer_music_private' AND p.proname='push';
 b:=replace(f.prosrc,'and afinzer_music_private.session_ok(l.uid,l.sid)','and afinzer_music_private.session_ok(l.uid,l.sid) AND (t='''' OR NOT COALESCE((SELECT ativo FROM afinzer_legal_private.config WHERE versao=''beta-2026-12-10-v1''),true) OR EXISTS(SELECT 1 FROM afinzer_legal_private.aceites a WHERE a.usuario_id=l.uid AND a.versao=''beta-2026-12-10-v1''))');
 IF b=f.prosrc THEN RAISE EXCEPTION 'Revisão musical necessária'; END IF;
 EXECUTE replace(pg_get_functiondef(f.oid),f.prosrc,b);
END $guard$;
NOTIFY pgrst,'reload schema';
