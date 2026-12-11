ALTER TABLE public.uso_chat_global ADD COLUMN fracao_segundo numeric NOT NULL DEFAULT 0 CHECK (fracao_segundo >= 0 AND fracao_segundo < 1);
CREATE OR REPLACE FUNCTION public.tempo_chat_global(p_acao text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_usuario uuid := auth.uid();
  v_dia date := (now() AT TIME ZONE 'America/Sao_Paulo')::date;
  v_uso public.uso_chat_global%ROWTYPE;
  v_premium boolean;
  v_delta numeric := 0;
  v_agora timestamptz;
  v_total numeric;
  v_permitido boolean;
BEGIN
  IF (p_acao IS DISTINCT FROM 'sair') AND auth.uid() IS NOT NULL THEN PERFORM public.afinzer_exigir_aceite(); END IF;
  IF v_usuario IS NULL THEN RAISE EXCEPTION 'Autenticacao necessaria'; END IF;
  IF p_acao IS NULL OR p_acao NOT IN ('entrar', 'ping', 'sair') THEN
    RAISE EXCEPTION 'Acao invalida';
  END IF;
  v_premium := public.meu_premium_ativo();

  INSERT INTO public.uso_chat_global(usuario_id, dia)
  VALUES (v_usuario, v_dia) ON CONFLICT DO NOTHING;
  SELECT * INTO STRICT v_uso FROM public.uso_chat_global
  WHERE usuario_id = v_usuario AND dia = v_dia FOR UPDATE;

  v_agora := clock_timestamp();
  IF (v_agora AT TIME ZONE 'America/Sao_Paulo')::date <> v_dia THEN RAISE EXCEPTION 'Novo dia: entre novamente'; END IF;

  -- Um ping não pode reativar uma sessão fechada ou sem heartbeat.
  IF p_acao = 'ping' AND (
    NOT v_uso.ativo OR v_uso.ultimo_ping IS NULL
    OR v_uso.ultimo_ping < v_agora - interval '45 seconds'
  ) THEN
    RAISE EXCEPTION 'Sessao encerrada: entre novamente';
  END IF;

  IF v_uso.ativo AND v_uso.ultimo_ping IS NOT NULL THEN
    v_delta := LEAST(45, GREATEST(0,
      EXTRACT(EPOCH FROM (v_agora - v_uso.ultimo_ping))));
  END IF;
  v_total := LEAST(1800, v_uso.segundos + v_uso.fracao_segundo + CASE WHEN v_premium THEN 0 ELSE v_delta END);
  v_permitido := v_premium OR v_total < 1800;

  UPDATE public.uso_chat_global
  SET segundos = floor(v_total)::integer,
      fracao_segundo = v_total - floor(v_total),
      ativo = (p_acao <> 'sair' AND v_permitido),
      ultimo_ping = CASE WHEN p_acao <> 'sair' AND v_permitido THEN v_agora ELSE NULL END
  WHERE usuario_id = v_usuario AND dia = v_dia;

  RETURN jsonb_build_object(
    'permitido', v_permitido,
    'premium', v_premium,
    'segundos_restantes', CASE WHEN v_premium THEN 86400 ELSE CEIL(GREATEST(0, 1800 - v_total))::integer END
  );
END;
$function$;
CREATE OR REPLACE FUNCTION public.pode_usar_chat_global()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT auth.uid() IS NOT NULL AND (
    public.meu_premium_ativo()
    OR EXISTS (
      SELECT 1 FROM public.uso_chat_global u
      WHERE u.usuario_id = auth.uid()
        AND u.dia = (now() AT TIME ZONE 'America/Sao_Paulo')::date
        AND u.ativo
        AND u.ultimo_ping >= now() - interval '45 seconds'
        AND u.segundos + u.fracao_segundo + GREATEST(0, EXTRACT(EPOCH FROM (now() - u.ultimo_ping))) < 1800
    )
  );
$function$;
