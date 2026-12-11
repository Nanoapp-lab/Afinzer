-- Global continua o Brasil. Mundial usa um identificador distinto e o mesmo saldo diário.
-- Não altera o histórico, políticas de aceite nem regras de moderação.
ALTER POLICY afinzer_chat_ocultar_bloqueados ON public.mensagens USING (((NOT ((sala_id IN ('Global'::text, 'Mundial'::text)) OR starts_with(sala_id, 'public:assunto_'::text) OR starts_with(sala_id, 'public:cidade_'::text))) OR (NOT (EXISTS ( SELECT 1
   FROM bloqueios_usuario b
  WHERE ((b.bloqueador_id = ( SELECT auth.uid() AS uid)) AND (b.bloqueado_id = mensagens.id_remetente)))))));
ALTER POLICY mensagens_legado_cidades_insert ON public.mensagens WITH CHECK (((id_remetente = auth.uid()) AND (sala_id = ANY (ARRAY['Global'::text, 'Mundial'::text, 'Sorocaba - SP'::text, 'Sorocaba - São Paulo'::text, 'Cesário Lange - SP'::text]))));
ALTER POLICY mensagens_legado_cidades_select ON public.mensagens USING ((sala_id = ANY (ARRAY['Global'::text, 'Mundial'::text, 'Sorocaba - SP'::text, 'Sorocaba - São Paulo'::text, 'Cesário Lange - SP'::text])));
ALTER POLICY mensagens_limite_global_premium_insert ON public.mensagens WITH CHECK ((((id_remetente = auth.uid()) AND
CASE
    WHEN (sala_id IN ('Global'::text, 'Mundial'::text)) THEN pode_usar_chat_global()
    WHEN (sala_id = ANY (ARRAY['Sorocaba - SP'::text, 'Sorocaba - São Paulo'::text, 'Cesário Lange - SP'::text])) THEN meu_premium_ativo()
    WHEN ((sala_id ~~ 'public:%'::text) AND (sala_id !~~ 'public:privada_%'::text)) THEN (meu_premium_ativo() AND (EXISTS ( SELECT 1
       FROM salas
      WHERE (salas.id = mensagens.sala_id))))
    ELSE true
END) OR ((id_remetente = auth.uid()) AND assunto_usa_saldo_diario(sala_id))));
ALTER POLICY mensagens_limite_global_premium_select ON public.mensagens USING ((
CASE
    WHEN (sala_id IN ('Global'::text, 'Mundial'::text)) THEN pode_usar_chat_global()
    WHEN (sala_id = ANY (ARRAY['Sorocaba - SP'::text, 'Sorocaba - São Paulo'::text, 'Cesário Lange - SP'::text])) THEN meu_premium_ativo()
    WHEN ((sala_id ~~ 'public:%'::text) AND (sala_id !~~ 'public:privada_%'::text)) THEN (meu_premium_ativo() AND (EXISTS ( SELECT 1
       FROM salas
      WHERE (salas.id = mensagens.sala_id))))
    ELSE true
END OR assunto_usa_saldo_diario(sala_id)));
ALTER POLICY mensagens_somente_premium_fora_global_insert ON public.mensagens WITH CHECK ((((id_remetente = ( SELECT auth.uid() AS uid)) AND ((sala_id IN ('Global'::text, 'Mundial'::text)) OR ( SELECT meu_premium_ativo() AS meu_premium_ativo))) OR ((id_remetente = auth.uid()) AND assunto_usa_saldo_diario(sala_id))));
ALTER POLICY mensagens_somente_premium_fora_global_select ON public.mensagens USING (((sala_id IN ('Global'::text, 'Mundial'::text)) OR ( SELECT meu_premium_ativo() AS meu_premium_ativo) OR assunto_usa_saldo_diario(sala_id)));


DO $guard$
DECLARE f record; b text;
BEGIN
 SELECT p.oid,p.prosrc INTO STRICT f FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='afinzer_presenca_sala';
 IF f.prosrc NOT LIKE '%afinzer_exigir_aceite%' THEN RAISE EXCEPTION 'Guarda de aceite ausente'; END IF;
 b:=replace(replace(f.prosrc,'p_sala_id=''Global''','p_sala_id IN (''Global'',''Mundial'')'),'p_sala_id<>''Global''','p_sala_id NOT IN (''Global'',''Mundial'')');
 IF b=f.prosrc OR b NOT LIKE '%NOT IN (''Global'',''Mundial'')%' THEN RAISE EXCEPTION 'Revisar presença'; END IF;
 EXECUTE replace(pg_get_functiondef(f.oid),f.prosrc,b);
 SELECT p.oid,p.prosrc INTO STRICT f FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='afinzer_denunciar_mensagem';
 b:=replace(f.prosrc,'msg.sala_id=''Global''','msg.sala_id IN (''Global'',''Mundial'')');
 IF b=f.prosrc THEN RAISE EXCEPTION 'Revisar denúncia'; END IF;
 EXECUTE replace(pg_get_functiondef(f.oid),f.prosrc,b);
END $guard$;
NOTIFY pgrst,'reload schema';
