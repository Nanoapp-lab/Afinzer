-- Afinzer: ao passar novamente por um perfil, reiniciar as 24 horas no servidor.
-- Não apaga curtidas, descartes, perfis nem outros dados existentes.
-- O cliente não controla o instante da passagem, inclusive no UPSERT.

CREATE OR REPLACE FUNCTION private.deck_marcar_passagem_agora()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.created_at := now();
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.deck_marcar_passagem_agora() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS deck_marcar_passagem_agora ON public.descartes_deck;
CREATE TRIGGER deck_marcar_passagem_agora
BEFORE INSERT OR UPDATE ON public.descartes_deck
FOR EACH ROW
EXECUTE FUNCTION private.deck_marcar_passagem_agora();
