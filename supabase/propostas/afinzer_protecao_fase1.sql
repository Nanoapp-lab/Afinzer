begin;
-- Isolated foundation; no biometric collection or active social restrictions.
create table public.afinzer_identidade (
 usuario_id uuid primary key references auth.users(id) on delete cascade,
 estado text not null default 'nao_verificado' check (estado in ('nao_verificado','pendente','verificado','revogado')),
 maioridade_confirmada boolean not null default false,
 verificado_em timestamptz,
 referencia_privada text unique,
 check (estado <> 'verificado' or (maioridade_confirmada and verificado_em is not null and referencia_privada is not null))
);
alter table public.afinzer_identidade enable row level security;
revoke all on public.afinzer_identidade from public, anon, authenticated;
grant select, insert, update, delete on public.afinzer_identidade to service_role;
-- Only a trusted server may write identity results. Never use profile metadata.
grant select (usuario_id, estado, maioridade_confirmada, verificado_em) on public.afinzer_identidade to authenticated;
create policy identidade_propria on public.afinzer_identidade for select to authenticated using ((select auth.uid())=usuario_id);
create table public.afinzer_protecao_preferencias (
 usuario_id uuid primary key references auth.users(id) on delete cascade,
 deck_verificados boolean not null default false,
 mensagens_verificados boolean not null default true,
 autorizar_conversas boolean not null default true,
 salas_verificadas boolean not null default false,
 cegas_verificados boolean not null default false
);
alter table public.afinzer_protecao_preferencias enable row level security;
revoke all on public.afinzer_protecao_preferencias from public, anon, authenticated;
grant select, insert, update on public.afinzer_protecao_preferencias to authenticated;
create policy preferencias_leitura on public.afinzer_protecao_preferencias for select to authenticated using ((select auth.uid())=usuario_id);
create policy preferencias_criacao on public.afinzer_protecao_preferencias for insert to authenticated with check ((select auth.uid())=usuario_id);
create policy preferencias_edicao on public.afinzer_protecao_preferencias for update to authenticated using ((select auth.uid())=usuario_id) with check ((select auth.uid())=usuario_id);
-- No verification endpoint, no public badge, no enforcement until approved.
commit;
