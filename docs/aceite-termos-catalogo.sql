DO $guard$
DECLARE f record; b text;
BEGIN
 SELECT p.oid,p.prosrc INTO STRICT f FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='vibeorbit_private' AND p.proname='perfis_para_app' AND p.pronargs=0;
 b:=replace(f.prosrc,'WHERE v.usuario_id IS NOT NULL','WHERE v.usuario_id IS NOT NULL AND public.afinzer_acesso_social_liberado()');
 IF b=f.prosrc THEN RAISE EXCEPTION 'Revisar catálogo de perfis'; END IF;
 EXECUTE replace(pg_get_functiondef(f.oid),f.prosrc,b);
END $guard$;
NOTIFY pgrst,'reload schema';