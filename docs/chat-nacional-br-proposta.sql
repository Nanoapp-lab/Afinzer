-- PROPOSTA PARA REVISAO E TESTE ISOLADO. NAO EXECUTAR AUTOMATICAMENTE EM PRODUCAO.
-- NacionalBR e Global usam a mesma RPC existente e o mesmo saldo. Nenhuma sala temporaria criada.
BEGIN;
ALTER POLICY afinzer_chat_ocultar_bloqueados ON public.mensagens USING (((NOT ((sala_id IN ('Global'::text, 'NacionalBR'::text)) OR starts_with(sala_id, 'public:assunto_'::text) OR starts_with(sala_id, 'public:cidade_'::text))) OR (NOT (EXISTS ( SELECT 1
   FROM bloqueios_usuario b
  WHERE ((b.bloqueador_id = ( SELECT auth.uid() AS uid)) AND (b.bloqueado_id = mensagens.id_remetente)))))));
ALTER POLICY mensagens_legado_cidades_insert ON public.mensagens WITH CHECK (((id_remetente = auth.uid()) AND (sala_id = ANY (ARRAY['Global'::text, 'NacionalBR'::text, 'Sorocaba - SP'::text, 'Sorocaba - São Paulo'::text, 'Cesário Lange - SP'::text]))));
ALTER POLICY mensagens_legado_cidades_select ON public.mensagens USING ((sala_id = ANY (ARRAY['Global'::text, 'NacionalBR'::text, 'Sorocaba - SP'::text, 'Sorocaba - São Paulo'::text, 'Cesário Lange - SP'::text])));
ALTER POLICY mensagens_limite_global_premium_insert ON public.mensagens WITH CHECK ((((id_remetente = auth.uid()) AND
CASE
    WHEN (sala_id IN ('Global'::text, 'NacionalBR'::text)) THEN pode_usar_chat_global()
    WHEN (sala_id = ANY (ARRAY['Sorocaba - SP'::text, 'Sorocaba - São Paulo'::text, 'Cesário Lange - SP'::text])) THEN meu_premium_ativo()
    WHEN ((sala_id ~~ 'public:%'::text) AND (sala_id !~~ 'public:privada_%'::text)) THEN (meu_premium_ativo() AND (EXISTS ( SELECT 1
       FROM salas
      WHERE (salas.id = mensagens.sala_id))))
    ELSE true
END) OR ((id_remetente = auth.uid()) AND assunto_usa_saldo_diario(sala_id))));
ALTER POLICY mensagens_limite_global_premium_select ON public.mensagens USING ((
CASE
    WHEN (sala_id IN ('Global'::text, 'NacionalBR'::text)) THEN pode_usar_chat_global()
    WHEN (sala_id = ANY (ARRAY['Sorocaba - SP'::text, 'Sorocaba - São Paulo'::text, 'Cesário Lange - SP'::text])) THEN meu_premium_ativo()
    WHEN ((sala_id ~~ 'public:%'::text) AND (sala_id !~~ 'public:privada_%'::text)) THEN (meu_premium_ativo() AND (EXISTS ( SELECT 1
       FROM salas
      WHERE (salas.id = mensagens.sala_id))))
    ELSE true
END OR assunto_usa_saldo_diario(sala_id)));
ALTER POLICY mensagens_somente_premium_fora_global_insert ON public.mensagens WITH CHECK ((((id_remetente = ( SELECT auth.uid() AS uid)) AND ((sala_id IN ('Global'::text, 'NacionalBR'::text)) OR ( SELECT meu_premium_ativo() AS meu_premium_ativo))) OR ((id_remetente = auth.uid()) AND assunto_usa_saldo_diario(sala_id))));
ALTER POLICY mensagens_somente_premium_fora_global_select ON public.mensagens USING (((sala_id IN ('Global'::text, 'NacionalBR'::text)) OR ( SELECT meu_premium_ativo() AS meu_premium_ativo) OR assunto_usa_saldo_diario(sala_id)));

CREATE OR REPLACE FUNCTION public.afinzer_presenca_sala(p_sala_id text, p_visita uuid, p_acao text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  uid uuid := auth.uid();
  sid uuid := nullif(auth.jwt()->>'session_id','')::uuid;
  resultado jsonb;
BEGIN
  IF uid IS NULL OR sid IS NULL OR p_visita IS NULL OR p_acao IS NULL OR p_acao NOT IN ('ping','sair')
     OR NOT EXISTS (SELECT 1 FROM auth.sessions s WHERE s.id=sid AND s.user_id=uid AND (s.not_after IS NULL OR s.not_after>now()))
  THEN RAISE EXCEPTION 'Sessão inválida' USING ERRCODE='28000'; END IF;
  IF p_acao='sair' THEN
    DELETE FROM private.afinzer_presenca_sala WHERE sessao=sid AND visita=p_visita AND usuario=uid;
    RETURN '[]'::jsonb;
  END IF;
  IF private.moderacao_conta_restrita(uid) OR p_sala_id IS NULL OR NOT (
    (p_sala_id IN ('Global','NacionalBR') AND public.pode_usar_chat_global())
    OR (starts_with(p_sala_id,'public:assunto_') AND public.assunto_usa_saldo_diario(p_sala_id))
    OR (starts_with(p_sala_id,'public:cidade_') AND public.pode_usar_sala_assunto(p_sala_id))
  ) OR (p_sala_id NOT IN ('Global','NacionalBR') AND NOT EXISTS (SELECT 1 FROM public.salas s WHERE s.id=p_sala_id AND s.expira_em>now()))
  THEN RAISE EXCEPTION 'Sala indisponível' USING ERRCODE='42501'; END IF;
  DELETE FROM private.afinzer_presenca_sala WHERE ultimo_sinal < now()-interval '2 minutes';
  INSERT INTO private.afinzer_presenca_sala(sessao,visita,usuario,sala_id,ultimo_sinal)
    VALUES(sid,p_visita,uid,p_sala_id,now())
    ON CONFLICT(sessao,visita) DO UPDATE SET sala_id=excluded.sala_id,ultimo_sinal=excluded.ultimo_sinal
    WHERE private.afinzer_presenca_sala.usuario=uid;
  SELECT coalesce(jsonb_agg(jsonb_build_object('id',q.id,'nome',q.nome,'cor_nome',q.cor_nome,'estado',q.estado) ORDER BY lower(q.nome),q.id),'[]'::jsonb) INTO resultado
  FROM (
    SELECT DISTINCT u.id,coalesce(nullif(btrim(u.nome),''),'Pessoa no Afinzer') nome,
      CASE WHEN u.cor_nome ~ '^#[0-9a-fA-F]{6}$' THEN u.cor_nome ELSE NULL END cor_nome,
      CASE WHEN u.disponibilidade_publica IN ('Ocupado','Ausente','Não perturbe') THEN u.disponibilidade_publica ELSE 'Online' END estado
    FROM private.afinzer_presenca_sala r
    JOIN auth.sessions a ON a.id=r.sessao AND a.user_id=r.usuario AND (a.not_after IS NULL OR a.not_after>now())
    JOIN public.usuarios u ON u.id=r.usuario
    WHERE r.sala_id=p_sala_id AND r.ultimo_sinal>now()-interval '45 seconds'
      AND NOT private.moderacao_conta_restrita(u.id)
      AND NOT EXISTS (SELECT 1 FROM public.bloqueios_usuario b WHERE (b.bloqueador_id=uid AND b.bloqueado_id=u.id) OR (b.bloqueador_id=u.id AND b.bloqueado_id=uid))
      AND NOT EXISTS (SELECT 1 FROM vibeorbit_private.presenca_sessao_app x WHERE x.usuario=u.id AND x.estado='Offline' AND x.sinal>now()-interval '2 minutes')
      AND coalesce(u.disponibilidade_publica,'') NOT ILIKE 'Oculto%'
      AND coalesce(u.status,'') NOT ILIKE 'Oculto%'
    ORDER BY u.id
    LIMIT 100
  ) q;
  RETURN resultado;
END;
$function$;
COMMIT;
