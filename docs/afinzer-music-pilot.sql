-- Isolated, temporary media publication. No Spotify, no permanent history.
create schema afinzer_music_private;
revoke all on schema afinzer_music_private from public;
grant usage on schema afinzer_music_private to authenticated, anon;
create table afinzer_music_private.live (
 uid uuid primary key references auth.users(id) on delete cascade,
 sid uuid not null references auth.sessions(id) on delete cascade,
 key_hash text not null unique check(key_hash ~ '^[a-f0-9]{64}$'),
 source text not null check(source in ('vlc','windows','youtube')),
 lease_until timestamptz not null,
 pair_until timestamptz not null,
 updated_at timestamptz,
 track_until timestamptz,
 title text, artist text, kind text
);
alter table afinzer_music_private.live enable row level security;
revoke all on afinzer_music_private.live from public, anon, authenticated;
create index afinzer_music_live_lease on afinzer_music_private.live(lease_until);

create function afinzer_music_private.session_ok(u uuid,s uuid) returns boolean language sql stable security invoker set search_path='' as $$
 select u is not null and s is not null and exists(select 1 from auth.sessions a where a.id=s and a.user_id=u and (a.not_after is null or a.not_after>now()))
 and exists(select 1 from public.usuarios p where p.id=u and p.data_nascimento <= (current_date-interval '18 years')::date)
 and not coalesce(private.moderacao_conta_restrita(u),true)
$$;
revoke all on function afinzer_music_private.session_ok(uuid,uuid) from public,anon,authenticated;

create function afinzer_music_private.pair(p_hash text,p_source text) returns boolean language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); s uuid:=nullif(auth.jwt()->>'session_id','')::uuid;
begin
 if not coalesce(afinzer_music_private.session_ok(u,s),false) or p_hash is null or p_hash !~ '^[a-f0-9]{64}$' or p_source is null or p_source not in ('vlc','windows','youtube') then return false; end if;
 delete from afinzer_music_private.live where lease_until<=now() or pair_until<=now();
 insert into afinzer_music_private.live(uid,sid,key_hash,source,lease_until,pair_until)
 values(u,s,p_hash,p_source,now()+interval '90 seconds',now()+interval '2 hours')
 on conflict(uid) do update set sid=excluded.sid,key_hash=excluded.key_hash,source=excluded.source,lease_until=excluded.lease_until,pair_until=excluded.pair_until,updated_at=null,track_until=null,title=null,artist=null,kind=null;
 return true;
end $$;
create function afinzer_music_private.renew(p_hash text) returns boolean language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); s uuid:=nullif(auth.jwt()->>'session_id','')::uuid;
begin
 if not coalesce(afinzer_music_private.session_ok(u,s),false) then return false; end if;
 update afinzer_music_private.live set lease_until=least(pair_until,now()+interval '90 seconds'),
 title=case when track_until>now() then title end,artist=case when track_until>now() then artist end,kind=case when track_until>now() then kind end
 where uid=u and sid=s and key_hash=p_hash and lease_until>now() and pair_until>now();
 return found;
end $$;
create function afinzer_music_private.stop() returns boolean language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null then return false; end if;
 delete from afinzer_music_private.live where uid=auth.uid() and sid=nullif(auth.jwt()->>'session_id','')::uuid;
 return true;
end $$;
-- Anonymous only for a 256-bit user-authorized scoped publishing capability, never read or account access.
create function afinzer_music_private.push(p_key text,p_source text,p_title text,p_artist text,p_kind text) returns boolean language plpgsql security definer set search_path='' as $$
declare h text; t text:=btrim(coalesce(p_title,'')); a text:=btrim(coalesce(p_artist,''));
begin
 if p_key is null or p_key !~ '^[a-f0-9]{64}$' or p_source is null or p_source not in ('vlc','windows','youtube') then return false; end if;
 if char_length(t)>160 or char_length(a)>160 or t ~ '[[:cntrl:]]' or a ~ '[[:cntrl:]]' or t like '%://%' or a like '%://%' or p_kind is null or p_kind not in ('music','video','media') then return false; end if;
 h:=encode(sha256(convert_to(p_key,'UTF8')),'hex');
 update afinzer_music_private.live l set title=nullif(t,''),artist=case when t<>'' then nullif(a,'') end,kind=case when t<>'' then p_kind end,
 track_until=case when t<>'' then now()+interval '40 seconds' end,updated_at=now()
 where l.key_hash=h and l.source=p_source and l.lease_until>now() and l.pair_until>now()
 and afinzer_music_private.session_ok(l.uid,l.sid)
 and (t='' or l.updated_at is null or l.updated_at<=now()-interval '2 seconds');
 return found;
end $$;
create function afinzer_music_private.visible(p_ids uuid[]) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare u uuid:=auth.uid(); s uuid:=nullif(auth.jwt()->>'session_id','')::uuid;
begin
 if not coalesce(afinzer_music_private.session_ok(u,s),false) or p_ids is null or cardinality(p_ids)>100 then return '[]'::jsonb; end if;
 return (select coalesce(jsonb_agg(jsonb_build_object('usuario_id',l.uid,'source',l.source,'title',l.title,'artist',l.artist,'kind',l.kind,'expires_at',least(l.track_until,l.lease_until,l.pair_until))),'[]'::jsonb)
 from afinzer_music_private.live l join public.usuarios p on p.id=l.uid
 where l.uid=any(p_ids) and l.title is not null and l.track_until>now() and l.lease_until>now() and l.pair_until>now()
 and afinzer_music_private.session_ok(l.uid,l.sid)
 and (l.uid=u or (coalesce(p.disponibilidade_publica,'') not ilike 'Oculto%' and coalesce(p.status,'') not ilike 'Oculto%'
 and not exists(select 1 from public.bloqueios_usuario b where (b.bloqueador_id=u and b.bloqueado_id=l.uid) or (b.bloqueador_id=l.uid and b.bloqueado_id=u)))));
end $$;
revoke all on all functions in schema afinzer_music_private from public,anon,authenticated;
grant execute on function afinzer_music_private.pair(text,text),afinzer_music_private.renew(text),afinzer_music_private.stop(),afinzer_music_private.visible(uuid[]) to authenticated;
grant execute on function afinzer_music_private.push(text,text,text,text,text) to anon;

create function public.afinzer_music_pair(p_hash text,p_source text) returns boolean language sql security invoker set search_path='' as $$ select afinzer_music_private.pair(p_hash,p_source) $$;
create function public.afinzer_music_renew(p_hash text) returns boolean language sql security invoker set search_path='' as $$ select afinzer_music_private.renew(p_hash) $$;
create function public.afinzer_music_stop() returns boolean language sql security invoker set search_path='' as $$ select afinzer_music_private.stop() $$;
create function public.afinzer_music_visible(p_ids uuid[]) returns jsonb language sql stable security invoker set search_path='' as $$ select afinzer_music_private.visible(p_ids) $$;
create function public.afinzer_music_push(p_key text,p_source text,p_title text,p_artist text,p_kind text) returns boolean language sql security invoker set search_path='' as $$ select afinzer_music_private.push(p_key,p_source,p_title,p_artist,p_kind) $$;
revoke all on function public.afinzer_music_pair(text,text),public.afinzer_music_renew(text),public.afinzer_music_stop(),public.afinzer_music_visible(uuid[]),public.afinzer_music_push(text,text,text,text,text) from public,anon,authenticated;
grant execute on function public.afinzer_music_pair(text,text),public.afinzer_music_renew(text),public.afinzer_music_stop(),public.afinzer_music_visible(uuid[]) to authenticated;
grant execute on function public.afinzer_music_push(text,text,text,text,text) to anon;
