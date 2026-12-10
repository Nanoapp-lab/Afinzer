-- Infraestrutura preparatória: documentos candidatos, aceite desativado até aprovação.
-- Publicar e congelar os documentos versionados antes de ativar os clientes.
BEGIN;
CREATE SCHEMA IF NOT EXISTS afinzer_legal_private;
REVOKE ALL ON SCHEMA afinzer_legal_private FROM PUBLIC, anon;
GRANT USAGE ON SCHEMA afinzer_legal_private TO authenticated;
CREATE TABLE afinzer_legal_private.config (
 versao text PRIMARY KEY,
 ativo boolean NOT NULL DEFAULT false
);
ALTER TABLE afinzer_legal_private.config ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON afinzer_legal_private.config FROM PUBLIC, anon, authenticated;
GRANT SELECT ON afinzer_legal_private.config TO authenticated;
CREATE POLICY config_leitura ON afinzer_legal_private.config FOR SELECT TO authenticated USING (true);
INSERT INTO afinzer_legal_private.config(versao,ativo) VALUES('beta-2026-12-10-v1',false);
CREATE TABLE afinzer_legal_private.aceites (
 usuario_id uuid NOT NULL,
 versao text NOT NULL,
 plataforma text NOT NULL CHECK (plataforma IN ('web','windows','android')),
 aceito_em timestamptz NOT NULL DEFAULT statement_timestamp(),
 PRIMARY KEY(usuario_id, versao)
);
ALTER TABLE afinzer_legal_private.aceites ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON afinzer_legal_private.aceites FROM PUBLIC, anon, authenticated;
GRANT SELECT ON afinzer_legal_private.aceites TO authenticated;
GRANT INSERT (usuario_id, versao, plataforma) ON afinzer_legal_private.aceites TO authenticated;
CREATE POLICY aceite_proprio_leitura ON afinzer_legal_private.aceites FOR SELECT TO authenticated
 USING (usuario_id=(SELECT auth.uid()));
CREATE POLICY aceite_proprio_insercao ON afinzer_legal_private.aceites FOR INSERT TO authenticated
 WITH CHECK (usuario_id=(SELECT auth.uid()) AND versao='beta-2026-12-10-v1' AND EXISTS(SELECT 1 FROM afinzer_legal_private.config c WHERE c.versao=aceites.versao AND c.ativo));
CREATE FUNCTION public.afinzer_termos_status() RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$
 SELECT jsonb_build_object('versao','beta-2026-12-10-v1','ativo',COALESCE((SELECT ativo FROM afinzer_legal_private.config WHERE versao='beta-2026-12-10-v1'),false),'aceito',EXISTS(SELECT 1 FROM afinzer_legal_private.aceites WHERE usuario_id=auth.uid() AND versao='beta-2026-12-10-v1'));
$$;
CREATE FUNCTION public.afinzer_termos_aceitar(p_versao text,p_plataforma text) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM afinzer_legal_private.config WHERE versao=p_versao AND ativo) OR auth.uid() IS NULL OR p_versao IS DISTINCT FROM 'beta-2026-12-10-v1' OR p_plataforma IS NULL OR p_plataforma NOT IN ('web','windows','android') THEN
  RAISE EXCEPTION 'Aceite inválido' USING ERRCODE='42501';
 END IF;
 INSERT INTO afinzer_legal_private.aceites(usuario_id,versao,plataforma) VALUES(auth.uid(),p_versao,p_plataforma) ON CONFLICT(usuario_id,versao) DO NOTHING;
 RETURN public.afinzer_termos_status();
END;
$$;
REVOKE ALL ON FUNCTION public.afinzer_termos_status() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.afinzer_termos_aceitar(text,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.afinzer_termos_status() TO authenticated;
GRANT EXECUTE ON FUNCTION public.afinzer_termos_aceitar(text,text) TO authenticated;
COMMIT;
-- Pendente: definir retenção e exclusão dos registros, testar dois usuários e anon,
-- confirmar schema privado não exposto, aplicar gate no servidor às operações sociais
-- (inclusive RPCs), com exceções de atendimento, exclusão, revogação e logout.
-- Não aplicar bloqueio RLS geral sem inventário/testes dos clientes existentes.
