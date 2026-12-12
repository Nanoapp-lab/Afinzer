-- Spotify identificado separadamente, sem relaxar o vínculo, validade e aceite.
ALTER TABLE afinzer_music_private.live DROP CONSTRAINT live_source_check;
ALTER TABLE afinzer_music_private.live ADD CONSTRAINT live_source_check CHECK(source IN ('vlc','windows','youtube','spotify'));
DO $guard$
DECLARE f record; b text; n int:=0;
BEGIN
 FOR f IN SELECT p.oid,p.prosrc FROM pg_proc p JOIN pg_namespace ns ON ns.oid=p.pronamespace WHERE ns.nspname='afinzer_music_private' AND p.proname IN ('pair','push')
 LOOP
  b:=replace(f.prosrc,'(''vlc'',''windows'',''youtube'')','(''vlc'',''windows'',''youtube'',''spotify'')');
  IF b=f.prosrc THEN RAISE EXCEPTION 'Revisar validação de origem'; END IF;
  EXECUTE replace(pg_get_functiondef(f.oid),f.prosrc,b);
  n:=n+1;
 END LOOP;
 IF n<>2 THEN RAISE EXCEPTION 'Funções de música divergentes'; END IF;
END $guard$;
NOTIFY pgrst,'reload schema';
