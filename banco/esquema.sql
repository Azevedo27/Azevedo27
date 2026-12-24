-- Treino no condomínio: tabelas, permissões e convites.
-- Cole tudo no SQL Editor do Supabase e execute. Pode ser executado de novo sem perder dados.
-- Regra geral: nada é acessível por padrão; cada pessoa só alcança as próprias linhas.
begin;

create schema if not exists privado;
revoke all on schema privado from public;

create table if not exists public.perfis (
  id uuid primary key references auth.users on delete cascade,
  email text not null, nome text not null,
  papel text not null default 'usuario' check (papel in ('admin', 'usuario')),
  ativo boolean not null default true,
  termo text, consentiu_em timestamptz, criado_em timestamptz not null default now());

-- Guarda só o resumo (hash) do convite: quem ler a tabela não consegue usar o link.
create table if not exists public.convites (
  id uuid primary key default gen_random_uuid(), hash text not null unique,
  email text not null unique, nome text not null,
  papel text not null default 'usuario' check (papel in ('admin', 'usuario')),
  expira_em timestamptz not null default now() + interval '7 days');

create table if not exists public.academia (
  id int primary key default 1 check (id = 1),
  equip text[] not null check (cardinality(equip) <= 60));
insert into public.academia (equip) values ('{halteres,banco,polia,colchonete,esteira}') on conflict do nothing;

create table if not exists public.estado (
  user_id uuid primary key default auth.uid() references public.perfis on delete cascade,
  dados jsonb not null check (octet_length(dados::text) < 200000));

create table if not exists public.sessoes (
  user_id uuid not null default auth.uid() references public.perfis on delete cascade,
  id text not null check (id ~ '^s[0-9]{1,16}$'),
  dados jsonb not null check (octet_length(dados::text) < 50000),
  primary key (user_id, id));

---------- quem pode ----------
create or replace function privado.aal2() returns boolean language sql stable set search_path = '' as
$$ select coalesce(auth.jwt() ->> 'aal', '') = 'aal2' $$;

-- Administrador só vale com a verificação em duas etapas concluída nesta sessão.
create or replace function privado.eh_admin() returns boolean language sql stable security definer set search_path = '' as
$$ select privado.aal2() and exists (select 1 from public.perfis p where p.id = auth.uid() and p.ativo and p.papel = 'admin') $$;

-- Quem ativou as duas etapas precisa delas em toda sessão: só a senha não basta.
create or replace function privado.sessao_forte() returns boolean language sql stable security definer set search_path = '' as
$$ select privado.aal2() or not exists (select 1 from auth.mfa_factors f where f.user_id = auth.uid() and f.status = 'verified') $$;

create or replace function privado.liberado() returns boolean language sql stable security definer set search_path = '' as
$$ select privado.sessao_forte() and exists (select 1 from public.perfis p where p.id = auth.uid() and p.ativo and p.consentiu_em is not null and (p.papel <> 'admin' or privado.aal2())) $$;

-- Teto por pessoa, para uma conta não encher o banco de todos.
create or replace function privado.limitar_sessoes() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.sessoes s where s.user_id = new.user_id) >= 3000
    and not exists (select 1 from public.sessoes s where s.user_id = new.user_id and s.id = new.id) then raise exception 'Limite de treinos guardados atingido.'; end if;
  return new;
end $$;
drop trigger if exists limitar on public.sessoes;
create trigger limitar before insert on public.sessoes for each row execute function privado.limitar_sessoes();

create or replace function privado.exigir_admin() returns void language plpgsql stable set search_path = '' as
$$ begin if not coalesce(privado.eh_admin(), false) then raise exception 'Acesso só para o administrador.' using errcode = '42501'; end if; end $$;

create or replace function privado.resumo(t text) returns text language sql immutable set search_path = '' as
$$ select encode(sha256(convert_to(t, 'UTF8')), 'hex') $$;

---------- cadastro só com convite ----------
create or replace function privado.ao_criar_usuario() returns trigger language plpgsql security definer set search_path = '' as $$
declare c public.convites;
begin
  delete from public.convites where hash = privado.resumo(new.raw_user_meta_data ->> 'convite')
    and email = lower(new.email) and expira_em > now() returning * into c;
  if c.id is null then raise exception 'Convite inválido ou vencido.'; end if;
  insert into public.perfis (id, email, nome, papel) values (new.id, c.email, c.nome, c.papel);
  return new;
end $$;
drop trigger if exists exigir_convite on auth.users;
create trigger exigir_convite after insert on auth.users for each row execute function privado.ao_criar_usuario();

-- O e-mail é a identidade que o administrador convidou; não muda depois.
create or replace function privado.travar_email() returns trigger language plpgsql set search_path = '' as
$$ begin if new.email is distinct from old.email then raise exception 'O e-mail da conta não pode ser alterado.'; end if; return new; end $$;
drop trigger if exists travar_email on auth.users;
create trigger travar_email before update of email on auth.users for each row execute function privado.travar_email();

create or replace function privado.novo_convite(p_email text, p_nome text, p_papel text) returns text language plpgsql security definer set search_path = '' as $$
declare t text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''); e text := lower(trim(p_email)); n text := trim(p_nome);
begin
  if e is null or length(e) > 200 or e !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then raise exception 'E-mail inválido.'; end if;
  if n is null or length(n) not between 1 and 80 then raise exception 'Informe o nome (até 80 letras).'; end if;
  if exists (select 1 from auth.users u where lower(u.email) = e) then raise exception 'Este e-mail já tem conta.'; end if;
  delete from public.convites where email = e;
  insert into public.convites (hash, email, nome, papel) values (privado.resumo(t), e, n, p_papel);
  return t;
end $$;

-- Primeiro acesso do administrador. Só funciona aqui no SQL Editor.
create or replace function privado.criar_admin(p_email text, p_nome text) returns text language sql set search_path = '' as
$$ select privado.novo_convite(p_email, p_nome, 'admin') $$;

---------- ações do app ----------
create or replace function public.convidar(p_email text, p_nome text) returns text language plpgsql security definer set search_path = '' as
$$ begin perform privado.exigir_admin(); return privado.novo_convite(p_email, p_nome, 'usuario'); end $$;

create or replace function public.ver_convite(p_convite text) returns table (email text, nome text) language sql stable security definer set search_path = '' as
$$ select c.email, c.nome from public.convites c where c.hash = privado.resumo(p_convite) and c.expira_em > now() $$;

create or replace function public.aceitar_termo(p_termo text) returns void language sql security definer set search_path = '' as
$$ update public.perfis set termo = left(p_termo, 20), consentiu_em = now() where id = auth.uid() and ativo and privado.sessao_forte() $$;

create or replace function public.definir_ativo(p_id uuid, p_ativo boolean) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform privado.exigir_admin();
  if p_id = auth.uid() then raise exception 'Você não pode bloquear a si mesmo.'; end if;
  update public.perfis set ativo = p_ativo where id = p_id;
end $$;

create or replace function public.remover_usuario(p_id uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform privado.exigir_admin();
  if p_id = auth.uid() then raise exception 'Você não pode remover a si mesmo.'; end if;
  delete from auth.users where id = p_id;
end $$;

-- Vale também para quem está bloqueado: a pessoa sempre pode apagar os próprios dados.
create or replace function public.excluir_minha_conta() returns void language plpgsql security definer set search_path = '' as $$
begin
  if not coalesce(privado.sessao_forte(), false) then raise exception 'Confirme a verificação em duas etapas.' using errcode = '42501'; end if;
  if exists (select 1 from public.perfis where id = auth.uid() and papel = 'admin') then raise exception 'A conta do administrador não pode ser excluída pelo app.'; end if;
  delete from auth.users where id = auth.uid();
end $$;

---------- permissões ----------
alter table public.perfis enable row level security;
alter table public.convites enable row level security;
alter table public.academia enable row level security;
alter table public.estado enable row level security;
alter table public.sessoes enable row level security;

revoke all on public.perfis, public.convites, public.academia, public.estado, public.sessoes from public, anon, authenticated;
grant select on public.perfis, public.academia to authenticated;
grant select (id, email, nome, expira_em), delete on public.convites to authenticated;
grant update (equip) on public.academia to authenticated;
grant select, insert, update, delete on public.estado, public.sessoes to authenticated;

drop policy if exists ver on public.perfis;
create policy ver on public.perfis for select to authenticated using (id = (select auth.uid()) or (select privado.eh_admin()));
drop policy if exists admin on public.convites;
create policy admin on public.convites for all to authenticated using ((select privado.eh_admin()));
drop policy if exists ver on public.academia;
create policy ver on public.academia for select to authenticated using ((select privado.liberado()));
drop policy if exists mudar on public.academia;
create policy mudar on public.academia for update to authenticated using ((select privado.eh_admin()));
drop policy if exists dono on public.estado;
create policy dono on public.estado for all to authenticated using (user_id = (select auth.uid()) and (select privado.liberado())) with check (user_id = (select auth.uid()) and (select privado.liberado()));
drop policy if exists dono on public.sessoes;
create policy dono on public.sessoes for all to authenticated using (user_id = (select auth.uid()) and (select privado.liberado())) with check (user_id = (select auth.uid()) and (select privado.liberado()));

revoke all on all functions in schema privado from public, anon, authenticated;
grant usage on schema privado to authenticated;
grant execute on function privado.aal2(), privado.eh_admin(), privado.liberado() to authenticated;
revoke all on function public.convidar(text, text), public.ver_convite(text), public.aceitar_termo(text), public.definir_ativo(uuid, boolean), public.remover_usuario(uuid), public.excluir_minha_conta() from public, anon, authenticated;
grant execute on function public.convidar(text, text), public.aceitar_termo(text), public.definir_ativo(uuid, boolean), public.remover_usuario(uuid), public.excluir_minha_conta() to authenticated;
grant execute on function public.ver_convite(text) to anon, authenticated;

commit;
notify pgrst, 'reload schema';
