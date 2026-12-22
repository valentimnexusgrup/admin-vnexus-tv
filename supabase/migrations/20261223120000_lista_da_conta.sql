-- Prompt 17, parte 2 — lista da conta (PAI-08) e etapa A do PAI-10.
-- Nada é apagado nem renomeado. A 1.0.10 continua lendo as colunas abertas
-- (select * where usuario_id = eu and ativo) e ignora linha sem url_servidor.

-- 1. Colunas da forma cifrada (AES-256-GCM feita no servidor do painel; o banco só guarda o texto).
alter table public.listas
  add column if not exists credenciais_cifradas text,
  add column if not exists cifra_versao int;

-- 2. url_servidor: obrigatória para a lista ativa do admin; a lista do cliente
--    nunca tem texto aberto (a 1.0.10 descarta linha com url_servidor nula).
alter table public.listas alter column url_servidor drop not null;
alter table public.listas
  add constraint listas_url_admin_check
    check (origem <> 'admin' or not ativo or coalesce(url_servidor, '') <> ''),
  add constraint listas_usuario_sem_texto_check
    check (origem <> 'usuario' or (url_servidor is null and login is null and senha is null and epg_url is null)),
  add constraint listas_cifra_check
    check ((credenciais_cifradas is null) = (cifra_versao is null));

-- 3. Uma linha por conta, id fixo (hoje: 3 linhas, nenhuma conta com mais de uma).
create unique index if not exists listas_usuario_unico on public.listas (usuario_id);

-- 4. atualizado_em: o script único que cifra as listas existentes liga esta marca
--    só na própria transação, para não mudar a data (a 1.0.10 relê a lista quando a data muda).
create or replace function public.listas_tocar_atualizado_em()
returns trigger
language plpgsql
set search_path to 'public'
as $$
begin
  if coalesce(current_setting('vnexus.manter_atualizado_em', true), '') = '1' then
    new.atualizado_em := old.atualizado_em;
  else
    new.atualizado_em := now();
  end if;
  return new;
end;
$$;
drop trigger if exists listas_atualizado_em on public.listas;
create trigger listas_atualizado_em before update on public.listas
  for each row execute function public.listas_tocar_atualizado_em();

-- 5. Pedidos de remoção (o cliente pede, o admin remove). Um aberto por conta.
create table if not exists public.pedidos_remocao_lista (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references public.perfis(id) on delete cascade,
  lista_id uuid not null references public.listas(id) on delete cascade,
  plataforma text check (plataforma is null or length(plataforma) <= 30),
  versao_app text check (versao_app is null or length(versao_app) <= 30),
  criado_em timestamptz not null default now(),
  resolvido_em timestamptz,
  resolvido_por uuid references public.perfis(id) on delete set null
);
create unique index if not exists pedidos_remocao_um_aberto
  on public.pedidos_remocao_lista (usuario_id) where resolvido_em is null;
alter table public.pedidos_remocao_lista enable row level security;
revoke all on public.pedidos_remocao_lista from anon, authenticated;
grant select on public.pedidos_remocao_lista to authenticated;
create policy pedidos_remocao_admin_ler on public.pedidos_remocao_lista
  for select to authenticated using (public.is_admin());

-- 6. Gravações (só conta, ação e hora; nenhum dado da lista) para os limites.
create table if not exists public.listas_gravacoes (
  id bigint generated always as identity primary key,
  usuario_id uuid not null references public.perfis(id) on delete cascade,
  acao text not null check (acao in ('gravar', 'apagar', 'pedido_remocao')),
  criado_em timestamptz not null default now()
);
create index if not exists listas_gravacoes_conta_idx on public.listas_gravacoes (usuario_id, criado_em desc);
alter table public.listas_gravacoes enable row level security;
revoke all on public.listas_gravacoes from anon, authenticated;

select cron.schedule('limpar-listas-gravacoes', '0 6 * * *',
  $$delete from public.listas_gravacoes where criado_em < now() - interval '30 days'$$);

-- 7. Admin: enviar lista grava as duas formas na linha da conta (mesmo id).
--    Se a conta tinha lista do cliente, a do admin toma o lugar (origem volta a 'admin').
drop function if exists public.admin_definir_lista(uuid, text, text, text, text, text, text);
create or replace function public.admin_definir_lista(
  p_usuario_id uuid, p_nome text, p_tipo text, p_url_servidor text,
  p_login text default null, p_senha text default null, p_epg_url text default null,
  p_credenciais_cifradas text default null, p_cifra_versao int default null)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_id uuid;
begin
  perform public.exigir_admin();
  if p_tipo not in ('xtream', 'm3u', 'mac') then
    raise exception 'Tipo de lista inválido (use xtream, m3u ou mac).' using errcode = '22023';
  end if;
  if coalesce(trim(p_url_servidor), '') = '' then
    raise exception 'Informe o servidor/URL da lista.' using errcode = '22023';
  end if;
  if p_tipo = 'xtream' and (coalesce(p_login, '') = '' or coalesce(p_senha, '') = '') then
    raise exception 'Lista Xtream precisa de login e senha.' using errcode = '22023';
  end if;
  if not exists (select 1 from public.perfis where id = p_usuario_id) then
    raise exception 'Usuário não encontrado.' using errcode = 'P0002';
  end if;
  insert into public.listas (usuario_id, nome, tipo, url_servidor, login, senha, epg_url, origem, ativo,
                             credenciais_cifradas, cifra_versao)
  values (p_usuario_id, coalesce(nullif(trim(p_nome), ''), 'Minha lista'), p_tipo, trim(p_url_servidor),
          nullif(p_login, ''), nullif(p_senha, ''), nullif(trim(p_epg_url), ''), 'admin', true,
          p_credenciais_cifradas, case when p_credenciais_cifradas is null then null else p_cifra_versao end)
  on conflict (usuario_id) do update
     set nome = excluded.nome, tipo = excluded.tipo, url_servidor = excluded.url_servidor,
         login = excluded.login, senha = excluded.senha, epg_url = excluded.epg_url,
         origem = 'admin', ativo = true,
         credenciais_cifradas = excluded.credenciais_cifradas, cifra_versao = excluded.cifra_versao
  returning id into v_id;
  return jsonb_build_object('lista_id', v_id, 'usuario_id', p_usuario_id);
end;
$function$;
revoke all on function public.admin_definir_lista(uuid, text, text, text, text, text, text, text, int) from public, anon;
grant execute on function public.admin_definir_lista(uuid, text, text, text, text, text, text, text, int) to authenticated;

-- Remover a lista do admin: mantém a linha (mesmo id), limpa os dois textos e fecha o pedido aberto.
create or replace function public.admin_remover_lista(p_usuario_id uuid)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  n int;
begin
  perform public.exigir_admin();
  update public.listas
     set ativo = false, url_servidor = null, login = null, senha = null, epg_url = null,
         credenciais_cifradas = null, cifra_versao = null
   where usuario_id = p_usuario_id and origem = 'admin' and ativo;
  get diagnostics n = row_count;
  update public.pedidos_remocao_lista
     set resolvido_em = now(), resolvido_por = auth.uid()
   where usuario_id = p_usuario_id and resolvido_em is null;
  return jsonb_build_object('usuario_id', p_usuario_id, 'listas_desativadas', n);
end;
$function$;

-- 8. Funções das rotas do app. Só o servidor do painel (service_role) chama, depois de
--    conferir o token e o verificar_acesso do próprio usuário. Respostas só com códigos.
create or replace function public.app_lista_gravar(
  p_usuario_id uuid, p_nome text, p_tipo text, p_cifrado text, p_cifra_versao int,
  p_se_atualizado_em timestamptz default null)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_l public.listas%rowtype;
  v_n int;
begin
  if p_tipo not in ('xtream', 'm3u', 'mac') or coalesce(p_cifrado, '') = '' or p_cifra_versao is null
     or length(coalesce(trim(p_nome), '')) not between 1 and 60 then
    return jsonb_build_object('erro', 'dados_invalidos');
  end if;
  select * into v_l from public.listas where usuario_id = p_usuario_id for update;
  if found and v_l.ativo and v_l.origem = 'admin' then
    return jsonb_build_object('erro', 'lista_do_admin');
  end if;
  if p_se_atualizado_em is not null and (not found or not v_l.ativo or v_l.atualizado_em <> p_se_atualizado_em) then
    return jsonb_build_object('erro', 'conflito');
  end if;
  select count(*) into v_n from public.listas_gravacoes
   where usuario_id = p_usuario_id and acao in ('gravar', 'apagar') and criado_em > now() - interval '1 hour';
  if v_n >= 30 then
    return jsonb_build_object('erro', 'muitas_gravacoes');
  end if;
  insert into public.listas (usuario_id, nome, tipo, url_servidor, login, senha, epg_url, origem, ativo,
                             credenciais_cifradas, cifra_versao)
  values (p_usuario_id, trim(p_nome), p_tipo, null, null, null, null, 'usuario', true, p_cifrado, p_cifra_versao)
  on conflict (usuario_id) do update
     set nome = excluded.nome, tipo = excluded.tipo, url_servidor = null, login = null, senha = null,
         epg_url = null, origem = 'usuario', ativo = true,
         credenciais_cifradas = excluded.credenciais_cifradas, cifra_versao = excluded.cifra_versao
  returning * into v_l;
  insert into public.listas_gravacoes (usuario_id, acao) values (p_usuario_id, 'gravar');
  return jsonb_build_object('id', v_l.id, 'atualizado_em', v_l.atualizado_em);
end;
$function$;

create or replace function public.app_lista_apagar(p_usuario_id uuid)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_l public.listas%rowtype;
  v_n int;
begin
  select * into v_l from public.listas where usuario_id = p_usuario_id for update;
  if not found or not v_l.ativo then
    return jsonb_build_object('erro', 'sem_lista');
  end if;
  if v_l.origem = 'admin' then
    return jsonb_build_object('erro', 'lista_do_admin');
  end if;
  select count(*) into v_n from public.listas_gravacoes
   where usuario_id = p_usuario_id and acao in ('gravar', 'apagar') and criado_em > now() - interval '1 hour';
  if v_n >= 30 then
    return jsonb_build_object('erro', 'muitas_gravacoes');
  end if;
  update public.listas set ativo = false, credenciais_cifradas = null, cifra_versao = null where id = v_l.id;
  insert into public.listas_gravacoes (usuario_id, acao) values (p_usuario_id, 'apagar');
  return jsonb_build_object('ok', true);
end;
$function$;

create or replace function public.app_lista_pedir_remocao(p_usuario_id uuid, p_plataforma text, p_versao_app text)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_l public.listas%rowtype;
  v_n int;
begin
  select * into v_l from public.listas where usuario_id = p_usuario_id;
  if not found or not v_l.ativo then
    return jsonb_build_object('erro', 'sem_lista');
  end if;
  if v_l.origem <> 'admin' then
    return jsonb_build_object('erro', 'nao_e_do_admin');
  end if;
  if exists (select 1 from public.pedidos_remocao_lista where usuario_id = p_usuario_id and resolvido_em is null) then
    return jsonb_build_object('ok', true, 'pedido', 'ja_existia');
  end if;
  select count(*) into v_n from public.listas_gravacoes
   where usuario_id = p_usuario_id and acao = 'pedido_remocao' and criado_em > now() - interval '1 day';
  if v_n >= 5 then
    return jsonb_build_object('erro', 'muitos_pedidos');
  end if;
  insert into public.pedidos_remocao_lista (usuario_id, lista_id, plataforma, versao_app)
  values (p_usuario_id, v_l.id, left(nullif(trim(p_plataforma), ''), 30), left(nullif(trim(p_versao_app), ''), 30));
  insert into public.listas_gravacoes (usuario_id, acao) values (p_usuario_id, 'pedido_remocao');
  return jsonb_build_object('ok', true, 'pedido', 'novo');
end;
$function$;

-- Script único: grava a forma cifrada de uma lista do admin já existente, sem mudar id nem atualizado_em.
create or replace function public.admin_cifrar_lista_existente(p_id uuid, p_cifrado text, p_cifra_versao int)
returns boolean
language plpgsql
security definer
set search_path to 'public'
as $function$
begin
  perform set_config('vnexus.manter_atualizado_em', '1', true);
  update public.listas set credenciais_cifradas = p_cifrado, cifra_versao = p_cifra_versao
   where id = p_id and origem = 'admin' and ativo and credenciais_cifradas is null;
  perform set_config('vnexus.manter_atualizado_em', '', true);
  return found;
end;
$function$;

revoke all on function public.app_lista_gravar(uuid, text, text, text, int, timestamptz) from public, anon, authenticated;
revoke all on function public.app_lista_apagar(uuid) from public, anon, authenticated;
revoke all on function public.app_lista_pedir_remocao(uuid, text, text) from public, anon, authenticated;
revoke all on function public.admin_cifrar_lista_existente(uuid, text, int) from public, anon, authenticated;
grant execute on function public.app_lista_gravar(uuid, text, text, text, int, timestamptz) to service_role;
grant execute on function public.app_lista_apagar(uuid) to service_role;
grant execute on function public.app_lista_pedir_remocao(uuid, text, text) to service_role;
grant execute on function public.admin_cifrar_lista_existente(uuid, text, int) to service_role;

-- 9. Aba Versões: aparelhos ativos nos últimos 30 dias por plataforma e versão (só contagens).
create or replace function public.admin_aparelhos_por_versao()
returns table (plataforma text, versao_app text, aparelhos bigint)
language plpgsql
stable
security definer
set search_path to 'public'
as $function$
begin
  perform public.exigir_admin();
  return query
    select a.plataforma::text, coalesce(nullif(a.versao_app, ''), '—')::text, count(*)
      from public.aparelhos a
     where a.ativo and a.ultimo_acesso >= now() - interval '30 days'
     group by 1, 2
     order by 1, 2 desc;
end;
$function$;
revoke all on function public.admin_aparelhos_por_versao() from public, anon;
grant execute on function public.admin_aparelhos_por_versao() to authenticated;
