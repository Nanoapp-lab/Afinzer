-- Exclusão de conteúdo próprio no site Afinzer.
-- Revisar e aplicar separadamente; não remove dados durante a instalação.
-- Não altera as regras de criação de salas nem o plano Free/Premium.
BEGIN;

ALTER TABLE public.mensagens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.comunidade_perguntas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.comunidade_respostas ENABLE ROW LEVEL SECURITY;

-- Somente o autor pode apagar sua mensagem em salas / Chat Global.
-- A política de SELECT já existente continua controlando quais salas podem ser lidas.
GRANT DELETE ON public.mensagens TO authenticated;
REVOKE DELETE ON public.mensagens FROM anon;
DO $policy$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public'
    AND tablename = 'mensagens' AND policyname = 'afinzer_mensagens_delete_own') THEN
    CREATE POLICY afinzer_mensagens_delete_own ON public.mensagens
      FOR DELETE TO authenticated USING (id_remetente = (SELECT auth.uid()));
  END IF;
END;
$policy$;

-- Responde: apagar a própria pergunta apaga suas respostas vinculadas por FK CASCADE;
-- apagar uma resposta reconhecida desfaz o reconhecimento por FK SET NULL.
GRANT DELETE ON public.comunidade_perguntas TO authenticated;
GRANT DELETE ON public.comunidade_respostas TO authenticated;
DO $policy$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public'
    AND tablename = 'comunidade_perguntas' AND policyname = 'afinzer_perguntas_delete_own') THEN
    CREATE POLICY afinzer_perguntas_delete_own ON public.comunidade_perguntas
      FOR DELETE TO authenticated USING (autor_id = (SELECT auth.uid()));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public'
    AND tablename = 'comunidade_respostas' AND policyname = 'afinzer_respostas_delete_own') THEN
    CREATE POLICY afinzer_respostas_delete_own ON public.comunidade_respostas
      FOR DELETE TO authenticated USING (autor_id = (SELECT auth.uid()));
  END IF;
END;
$policy$;

-- Uma sala não pode ser prolongada: o trigger de validade preexistente
-- garante que expira_em só diminua. Encerrar mantém o histórico e as relações.
CREATE OR REPLACE FUNCTION public.encerrar_minha_sala(p_sala_id text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_usuario uuid := (SELECT auth.uid());
  v_id text;
BEGIN
  IF v_usuario IS NULL THEN
    RAISE EXCEPTION 'Autenticação obrigatória' USING ERRCODE = '28000';
  END IF;
  IF p_sala_id IS NULL OR length(p_sala_id) > 200 THEN
    RETURN false;
  END IF;
  UPDATE public.salas
     SET expira_em = now()
   WHERE id = p_sala_id
     AND criador_id = v_usuario
     AND expira_em > now()
   RETURNING id INTO v_id;
  RETURN v_id IS NOT NULL;
END;
$function$;
REVOKE ALL ON FUNCTION public.encerrar_minha_sala(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.encerrar_minha_sala(text) TO authenticated;

-- Mensagem privada: exclui apenas a mensagem enviada pelo próprio usuário.
-- Esta exclusão é para todos os participantes. Mantém a proteção da tabela:
-- não libera DELETE direto nem SELECT indiscriminado via PostgREST.
CREATE OR REPLACE FUNCTION public.apagar_minha_mensagem_direta(p_mensagem_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_usuario uuid := (SELECT auth.uid());
  v_id uuid;
BEGIN
  IF v_usuario IS NULL THEN
    RAISE EXCEPTION 'Autenticação obrigatória' USING ERRCODE = '28000';
  END IF;
  IF p_mensagem_id IS NULL THEN
    RETURN false;
  END IF;
  DELETE FROM public.mensagens_diretas
   WHERE id = p_mensagem_id AND remetente_id = v_usuario
   RETURNING id INTO v_id;
  RETURN v_id IS NOT NULL;
END;
$function$;
REVOKE ALL ON FUNCTION public.apagar_minha_mensagem_direta(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.apagar_minha_mensagem_direta(uuid) TO authenticated;

-- A lista anônima existente não enviava IDs; acrescenta somente este campo,
-- sem mudar os campos já consumidos pelo app Android.
CREATE OR REPLACE FUNCTION public.cegas_listar_mensagens(p_conversa uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_me uuid := (SELECT auth.uid());
  v_resposta jsonb;
BEGIN
  IF v_me IS NULL THEN RAISE EXCEPTION 'Faça login'; END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.cegas_conversas
     WHERE id = p_conversa AND (usuario_a = v_me OR usuario_b = v_me)
  ) THEN
    RAISE EXCEPTION 'Conversa não autorizada';
  END IF;
  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'id', m.id, 'texto', m.conteudo, 'minha', m.autor_id = v_me,
    'horario', m.criado_em) ORDER BY m.criado_em), '[]'::jsonb)
    INTO v_resposta
    FROM (SELECT id, autor_id, conteudo, criado_em FROM public.cegas_mensagens
       WHERE conversa_id = p_conversa ORDER BY criado_em DESC LIMIT 100) m;
  RETURN v_resposta;
END;
$function$;

CREATE OR REPLACE FUNCTION public.cegas_apagar_minha_mensagem(p_conversa uuid, p_mensagem uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_me uuid := (SELECT auth.uid());
  v_deleted uuid;
BEGIN
  IF v_me IS NULL THEN
    RAISE EXCEPTION 'Autenticação obrigatória' USING ERRCODE = '28000';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.cegas_conversas
     WHERE id = p_conversa AND (usuario_a = v_me OR usuario_b = v_me)) THEN
    RETURN false;
  END IF;
  DELETE FROM public.cegas_mensagens
   WHERE id = p_mensagem AND conversa_id = p_conversa AND autor_id = v_me
   RETURNING id INTO v_deleted;
  RETURN v_deleted IS NOT NULL;
END;
$function$;
REVOKE ALL ON FUNCTION public.cegas_apagar_minha_mensagem(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cegas_apagar_minha_mensagem(uuid, uuid) TO authenticated;

COMMIT;
