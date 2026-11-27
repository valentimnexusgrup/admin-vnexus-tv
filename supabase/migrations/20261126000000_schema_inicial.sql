-- =====================================================================
-- VNEXUS TV — Esquema do banco (Supabase / PostgreSQL)
-- Rode este arquivo inteiro no SQL Editor do Supabase (ou via Supabase CLI).
-- Pode ser executado mais de uma vez: usa "if not exists" / "or replace".
--
-- O app controla o ACESSO ao aplicativo, não o conteúdo. Nenhum vídeo
-- passa pelo Supabase.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- Utilitários de data (fuso de Belém/Brasília, UTC-3)
-- ---------------------------------------------------------------------
create or replace function public.hoje_br()
returns date
language sql
stable
as $$
  select (now() at time zone 'America/Sao_Paulo')::date;
$$;

-- =====================================================================
-- TABELAS
-- =====================================================================

-- Perfis (1:1 com auth.users) ------------------------------------------
create table if not exists public.perfis (
  id               uuid primary key references auth.users (id) on delete cascade,
  usuario          text not null,
  nome             text not null default '',
  whatsapp         text not null default '',
  status           text not null default 'pendente'
                     check (status in ('pendente', 'ativo', 'bloqueado')),
  motivo_bloqueio  text,
  papel            text not null default 'usuario'
                     check (papel in ('usuario', 'admin')),
  aprovado_em      timestamptz,
  aprovado_por     uuid references public.perfis (id) on delete set null,
  observacoes      text,
  criado_em        timestamptz not null default now(),
  constraint perfis_usuario_formato check (usuario ~ '^[a-z0-9._]{3,24}$')
);
create unique index if not exists perfis_usuario_unico on public.perfis (lower(usuario));
create index if not exists perfis_status_idx on public.perfis (status);

-- Planos ---------------------------------------------------------------
create table if not exists public.planos (
  id                 uuid primary key default gen_random_uuid(),
  nome               text not null,
  preco              numeric(10, 2) not null default 0,
  dias               int not null default 30 check (dias > 0),
  telas_simultaneas  int not null default 1 check (telas_simultaneas > 0),
  ativo              boolean not null default true,
  criado_em          timestamptz not null default now()
);

-- Mensalidades (uma por usuário) ---------------------------------------
create table if not exists public.mensalidades (
  usuario_id       uuid primary key references public.perfis (id) on delete cascade,
  plano_id         uuid references public.planos (id) on delete set null,
  vencimento       date not null default public.hoje_br(),
  tolerancia_dias  int not null default 0 check (tolerancia_dias >= 0),
  atualizado_em    timestamptz not null default now()
);

-- Pagamentos -----------------------------------------------------------
create table if not exists public.pagamentos (
  id              uuid primary key default gen_random_uuid(),
  usuario_id      uuid not null references public.perfis (id) on delete cascade,
  valor           numeric(10, 2) not null default 0,
  pago_em         timestamptz not null default now(),
  forma           text not null default 'pix'
                    check (forma in ('pix', 'dinheiro', 'cartao')),
  periodo_ate     date,
  registrado_por  uuid references public.perfis (id) on delete set null,
  observacoes     text
);
create index if not exists pagamentos_usuario_idx on public.pagamentos (usuario_id, pago_em desc);

-- Listas enviadas pelo administrador ----------------------------------
create table if not exists public.listas (
  id             uuid primary key default gen_random_uuid(),
  usuario_id     uuid not null references public.perfis (id) on delete cascade,
  nome           text not null,
  tipo           text not null check (tipo in ('xtream', 'm3u', 'mac')),
  url_servidor   text not null,
  login          text,
  senha          text,
  epg_url        text,
  origem         text not null default 'admin' check (origem in ('admin', 'usuario')),
  ativo          boolean not null default true,
  atualizado_em  timestamptz not null default now()
);
create index if not exists listas_usuario_idx on public.listas (usuario_id);

-- Aparelhos ------------------------------------------------------------
create table if not exists public.aparelhos (
  id             uuid primary key default gen_random_uuid(),
  usuario_id     uuid not null references public.perfis (id) on delete cascade,
  device_id      text not null,
  nome           text not null default 'Aparelho',
  plataforma     text not null default 'celular'
                   check (plataforma in ('android_tv', 'celular', 'tv_box', 'fire_tv', 'windows', 'ios')),
  modelo         text,
  versao_app     text,
  ultimo_acesso  timestamptz not null default now(),
  ativo          boolean not null default true,
  criado_em      timestamptz not null default now(),
  unique (usuario_id, device_id)
);

-- Avisos ---------------------------------------------------------------
create table if not exists public.avisos (
  id          uuid primary key default gen_random_uuid(),
  titulo      text not null,
  mensagem    text not null,
  tipo        text not null default 'info' check (tipo in ('info', 'urgente')),
  publico     text not null default 'todos' check (publico in ('todos', 'usuario')),
  usuario_id  uuid references public.perfis (id) on delete cascade,
  inicio      timestamptz not null default now(),
  fim         timestamptz,
  criado_em   timestamptz not null default now(),
  constraint avisos_destino check (publico = 'todos' or usuario_id is not null)
);

-- Configuração geral (chave → valor) -----------------------------------
create table if not exists public.config_app (
  chave          text primary key,
  valor          text not null default '',
  atualizado_em  timestamptz not null default now()
);

insert into public.config_app (chave, valor) values
  ('manutencao', 'false'),
  ('mensagem_manutencao', 'Estamos melhorando o VNEXUS TV. Volte em alguns minutos.'),
  ('versao_minima', '1.0.0'),
  ('whatsapp_suporte', '5591986161990'),
  ('dias_aviso_vencimento', '3'),
  ('horas_offline', '48')
on conflict (chave) do nothing;

-- Progresso e favoritos (Fase 2: sincronização entre aparelhos) -------
create table if not exists public.progresso (
  usuario_id     uuid not null references public.perfis (id) on delete cascade,
  lista_id       text not null,
  conteudo       text not null,            -- ex.: "filme:123", "episodio:456"
  posicao_ms     bigint not null default 0,
  duracao_ms     bigint not null default 0,
  concluido      boolean not null default false,
  atualizado_em  timestamptz not null default now(),
  primary key (usuario_id, lista_id, conteudo)
);

create table if not exists public.favoritos (
  usuario_id  uuid not null references public.perfis (id) on delete cascade,
  lista_id    text not null,
  tipo        text not null check (tipo in ('canal', 'filme', 'serie')),
  conteudo    text not null,
  criado_em   timestamptz not null default now(),
  primary key (usuario_id, lista_id, tipo, conteudo)
);

-- =====================================================================
-- FUNÇÕES DE APOIO
-- =====================================================================

-- É administrador? (security definer evita recursão nas políticas RLS)
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.perfis where id = auth.uid() and papel = 'admin'
  );
$$;

-- Status da mensalidade calculado pelo SERVIDOR (não depende do relógio do aparelho).
create or replace function public.calcular_status_mensalidade(
  p_vencimento date,
  p_tolerancia int,
  p_dias_aviso int
)
returns text
language sql
stable
as $$
  select case
    when p_vencimento is null then 'vencida'
    when public.hoje_br() > p_vencimento + coalesce(p_tolerancia, 0) then 'vencida'
    when public.hoje_br() > p_vencimento then 'vencendo'                  -- em tolerância
    when public.hoje_br() >= p_vencimento - coalesce(p_dias_aviso, 3) then 'vencendo'
    else 'em_dia'
  end;
$$;

-- Nome de usuário disponível? (funciona sem login, para a tela de cadastro)
create or replace function public.usuario_disponivel(p_usuario text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select lower(trim(p_usuario)) ~ '^[a-z0-9._]{3,24}$'
     and not exists (
       select 1 from public.perfis where lower(usuario) = lower(trim(p_usuario))
     );
$$;

-- =====================================================================
-- VIEW: mensalidades com status calculado
-- =====================================================================
create or replace view public.mensalidades_status
with (security_invoker = true)
as
select
  m.usuario_id,
  m.plano_id,
  p.nome as plano_nome,
  p.telas_simultaneas,
  m.vencimento,
  m.tolerancia_dias,
  public.calcular_status_mensalidade(
    m.vencimento,
    m.tolerancia_dias,
    coalesce((select valor::int from public.config_app where chave = 'dias_aviso_vencimento'), 3)
  ) as status,
  (m.vencimento - public.hoje_br()) as dias_restantes
from public.mensalidades m
left join public.planos p on p.id = m.plano_id;

-- =====================================================================
-- TRIGGERS
-- =====================================================================

-- Cria o perfil (pendente) ao cadastrar no Auth -------------------------
create or replace function public.criar_perfil_novo_usuario()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_usuario text;
begin
  v_usuario := lower(trim(coalesce(
    new.raw_user_meta_data ->> 'usuario',
    split_part(new.email, '@', 1)
  )));

  insert into public.perfis (id, usuario, nome, whatsapp, status, papel)
  values (
    new.id,
    v_usuario,
    coalesce(new.raw_user_meta_data ->> 'nome', ''),
    coalesce(new.raw_user_meta_data ->> 'whatsapp', ''),
    'pendente',
    'usuario'
  );
  return new;
end;
$$;

drop trigger if exists ao_criar_usuario on auth.users;
create trigger ao_criar_usuario
  after insert on auth.users
  for each row execute function public.criar_perfil_novo_usuario();

-- Protege campos do perfil que só o admin pode mudar ------------------
-- (auth.uid() nulo = SQL Editor / service role: liberado)
create or replace function public.proteger_perfil()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    if new.id is distinct from old.id
       or new.usuario is distinct from old.usuario
       or new.status is distinct from old.status
       or new.motivo_bloqueio is distinct from old.motivo_bloqueio
       or new.papel is distinct from old.papel
       or new.aprovado_em is distinct from old.aprovado_em
       or new.aprovado_por is distinct from old.aprovado_por
       or new.observacoes is distinct from old.observacoes
       or new.criado_em is distinct from old.criado_em then
      raise exception 'Sem permissão para alterar estes dados do perfil.';
    end if;
  end if;

  -- Registra a aprovação automaticamente
  if new.status = 'ativo' and old.status is distinct from 'ativo' then
    new.aprovado_em := coalesce(new.aprovado_em, now());
    new.aprovado_por := coalesce(new.aprovado_por, auth.uid());
  end if;
  return new;
end;
$$;

drop trigger if exists proteger_perfil on public.perfis;
create trigger proteger_perfil
  before update on public.perfis
  for each row execute function public.proteger_perfil();

-- Aparelhos: o usuário só altera nome, ultimo_acesso e versao_app ------
create or replace function public.proteger_aparelho()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    if new.id is distinct from old.id
       or new.usuario_id is distinct from old.usuario_id
       or new.device_id is distinct from old.device_id
       or new.plataforma is distinct from old.plataforma
       or new.modelo is distinct from old.modelo
       or new.ativo is distinct from old.ativo
       or new.criado_em is distinct from old.criado_em then
      raise exception 'Sem permissão para alterar estes dados do aparelho.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists proteger_aparelho on public.aparelhos;
create trigger proteger_aparelho
  before update on public.aparelhos
  for each row execute function public.proteger_aparelho();

-- Pagamento registrado → renova a mensalidade automaticamente ---------
create or replace function public.pagamento_antes_inserir()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_venc  date;
  v_dias  int;
begin
  new.registrado_por := coalesce(new.registrado_por, auth.uid());
  if new.periodo_ate is null then
    select m.vencimento, coalesce(p.dias, 30)
      into v_venc, v_dias
      from public.mensalidades m
      left join public.planos p on p.id = m.plano_id
     where m.usuario_id = new.usuario_id;
    v_dias := coalesce(v_dias, 30);
    new.periodo_ate := greatest(coalesce(v_venc, public.hoje_br()), public.hoje_br()) + v_dias;
  end if;
  return new;
end;
$$;

create or replace function public.pagamento_depois_inserir()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.mensalidades (usuario_id, vencimento, atualizado_em)
  values (new.usuario_id, new.periodo_ate, now())
  on conflict (usuario_id) do update
    set vencimento = greatest(public.mensalidades.vencimento, excluded.vencimento),
        atualizado_em = now();
  return new;
end;
$$;

drop trigger if exists pagamento_antes_inserir on public.pagamentos;
create trigger pagamento_antes_inserir
  before insert on public.pagamentos
  for each row execute function public.pagamento_antes_inserir();

drop trigger if exists pagamento_depois_inserir on public.pagamentos;
create trigger pagamento_depois_inserir
  after insert on public.pagamentos
  for each row execute function public.pagamento_depois_inserir();

-- Atualiza "atualizado_em" ---------------------------------------------
create or replace function public.tocar_atualizado_em()
returns trigger
language plpgsql
as $$
begin
  new.atualizado_em := now();
  return new;
end;
$$;

drop trigger if exists listas_atualizado_em on public.listas;
create trigger listas_atualizado_em before update on public.listas
  for each row execute function public.tocar_atualizado_em();
drop trigger if exists mensalidades_atualizado_em on public.mensalidades;
create trigger mensalidades_atualizado_em before update on public.mensalidades
  for each row execute function public.tocar_atualizado_em();
drop trigger if exists config_atualizado_em on public.config_app;
create trigger config_atualizado_em before update on public.config_app
  for each row execute function public.tocar_atualizado_em();

-- =====================================================================
-- RPC: verificar_acesso — tudo que o app precisa numa chamada só
-- =====================================================================
create or replace function public.verificar_acesso(p_device_id text default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_uid        uuid := auth.uid();
  v_cfg        jsonb;
  v_perfil     public.perfis%rowtype;
  v_mens       record;
  v_tem_mens   boolean := false;
  v_telas      int := 1;
  v_dias_aviso int;
  v_ap         public.aparelhos%rowtype;
  v_tem_ap     boolean := false;
  v_ativos     int := 0;
  v_posicao    int;
  v_permitido  boolean := false;
  v_status_m   text;
  v_lista      jsonb;
begin
  select coalesce(jsonb_object_agg(chave, valor), '{}'::jsonb) into v_cfg from public.config_app;
  v_dias_aviso := coalesce(nullif(v_cfg ->> 'dias_aviso_vencimento', '')::int, 3);

  if v_uid is null then
    return jsonb_build_object(
      'autenticado', false,
      'servidor_agora', now(),
      'config', v_cfg
    );
  end if;

  select * into v_perfil from public.perfis where id = v_uid;
  if not found then
    return jsonb_build_object(
      'autenticado', true,
      'perfil_encontrado', false,
      'servidor_agora', now(),
      'config', v_cfg
    );
  end if;

  select m.vencimento, m.tolerancia_dias, p.nome as plano_nome, p.telas_simultaneas
    into v_mens
    from public.mensalidades m
    left join public.planos p on p.id = m.plano_id
   where m.usuario_id = v_uid;
  v_tem_mens := found;
  if v_tem_mens then
    v_telas := coalesce(v_mens.telas_simultaneas, 1);
    v_status_m := public.calcular_status_mensalidade(v_mens.vencimento, v_mens.tolerancia_dias, v_dias_aviso);
  else
    v_status_m := 'vencida';
  end if;

  if p_device_id is not null then
    select * into v_ap from public.aparelhos where usuario_id = v_uid and device_id = p_device_id;
    v_tem_ap := found;
  end if;

  select count(*) into v_ativos from public.aparelhos where usuario_id = v_uid and ativo;

  -- Os aparelhos ativos mais antigos ocupam as telas permitidas.
  select t.posicao into v_posicao
    from (
      select device_id, row_number() over (order by criado_em, id) as posicao
        from public.aparelhos
       where usuario_id = v_uid and ativo
    ) t
   where t.device_id = p_device_id;

  v_permitido := v_tem_ap and v_ap.ativo and coalesce(v_posicao, 2147483647) <= v_telas;

  select coalesce(jsonb_agg(jsonb_build_object(
           'nome', a.nome,
           'plataforma', a.plataforma,
           'modelo', a.modelo,
           'ultimo_acesso', a.ultimo_acesso,
           'ativo', a.ativo,
           'atual', a.device_id = p_device_id
         ) order by a.criado_em), '[]'::jsonb)
    into v_lista
    from public.aparelhos a
   where a.usuario_id = v_uid;

  return jsonb_build_object(
    'autenticado', true,
    'perfil_encontrado', true,
    'servidor_agora', now(),
    'hoje', public.hoje_br(),
    'usuario', v_perfil.usuario,
    'nome', v_perfil.nome,
    'status_perfil', v_perfil.status,
    'motivo_bloqueio', v_perfil.motivo_bloqueio,
    'papel', v_perfil.papel,
    'tem_mensalidade', v_tem_mens,
    'plano_nome', case when v_tem_mens then v_mens.plano_nome end,
    'vencimento', case when v_tem_mens then v_mens.vencimento end,
    'tolerancia_dias', case when v_tem_mens then v_mens.tolerancia_dias else 0 end,
    'status_mensalidade', v_status_m,
    'telas_permitidas', v_telas,
    'aparelhos_ativos', v_ativos,
    'aparelho_registrado', v_tem_ap,
    'aparelho_ativo', coalesce(v_ap.ativo, false),
    'aparelho_permitido', v_permitido,
    'aparelhos', v_lista,
    'pode_usar', (v_perfil.papel = 'admin')
                 or (v_perfil.status = 'ativo' and v_status_m <> 'vencida' and v_permitido),
    'config', v_cfg
  );
end;
$$;

-- =====================================================================
-- RLS — SEGURANÇA POR LINHA
-- =====================================================================
alter table public.perfis       enable row level security;
alter table public.planos       enable row level security;
alter table public.mensalidades enable row level security;
alter table public.pagamentos   enable row level security;
alter table public.listas       enable row level security;
alter table public.aparelhos    enable row level security;
alter table public.avisos       enable row level security;
alter table public.config_app   enable row level security;
alter table public.progresso    enable row level security;
alter table public.favoritos    enable row level security;

-- Remove políticas antigas (permite rodar o arquivo de novo)
do $$
declare r record;
begin
  for r in
    select policyname, tablename from pg_policies
     where schemaname = 'public'
       and tablename in ('perfis','planos','mensalidades','pagamentos','listas',
                         'aparelhos','avisos','config_app','progresso','favoritos')
  loop
    execute format('drop policy if exists %I on public.%I', r.policyname, r.tablename);
  end loop;
end $$;

-- Admin pode tudo em todas as tabelas
create policy admin_tudo on public.perfis       for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy admin_tudo on public.planos       for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy admin_tudo on public.mensalidades for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy admin_tudo on public.pagamentos   for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy admin_tudo on public.listas       for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy admin_tudo on public.aparelhos    for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy admin_tudo on public.avisos       for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy admin_tudo on public.config_app   for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy admin_tudo on public.progresso    for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy admin_tudo on public.favoritos    for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Perfil: lê e edita o próprio (o trigger bloqueia campos restritos)
create policy perfil_ler_proprio on public.perfis
  for select to authenticated using (id = auth.uid());
create policy perfil_editar_proprio on public.perfis
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- Planos ativos: qualquer usuário logado
create policy planos_ler_ativos on public.planos
  for select to authenticated using (ativo);

-- Mensalidade, pagamentos e listas: só leitura do próprio
create policy mensalidade_ler_propria on public.mensalidades
  for select to authenticated using (usuario_id = auth.uid());
create policy pagamentos_ler_proprios on public.pagamentos
  for select to authenticated using (usuario_id = auth.uid());
create policy listas_ler_proprias on public.listas
  for select to authenticated using (usuario_id = auth.uid());

-- Aparelhos: lê, cadastra (ativo) e atualiza os próprios
create policy aparelhos_ler_proprios on public.aparelhos
  for select to authenticated using (usuario_id = auth.uid());
create policy aparelhos_inserir_proprio on public.aparelhos
  for insert to authenticated with check (usuario_id = auth.uid() and ativo = true);
create policy aparelhos_atualizar_proprio on public.aparelhos
  for update to authenticated using (usuario_id = auth.uid()) with check (usuario_id = auth.uid());

-- Avisos: para todos ou para o próprio usuário
create policy avisos_ler on public.avisos
  for select to authenticated
  using (publico = 'todos' or usuario_id = auth.uid());

-- Config: leitura pública (o splash precisa ver a manutenção sem login)
create policy config_ler_publico on public.config_app
  for select to anon, authenticated using (true);

-- Progresso e favoritos: o usuário gerencia os próprios (Fase 2)
create policy progresso_proprio on public.progresso
  for all to authenticated using (usuario_id = auth.uid()) with check (usuario_id = auth.uid());
create policy favoritos_proprios on public.favoritos
  for all to authenticated using (usuario_id = auth.uid()) with check (usuario_id = auth.uid());

-- Permissões das funções
revoke all on function public.verificar_acesso(text) from public;
grant execute on function public.verificar_acesso(text) to anon, authenticated;
grant execute on function public.usuario_disponivel(text) to anon, authenticated;
grant execute on function public.is_admin() to authenticated;
grant select on public.mensalidades_status to authenticated;

-- =====================================================================
-- TEMPO REAL
-- =====================================================================
do $$
declare t text;
begin
  foreach t in array array['perfis','mensalidades','listas','aparelhos','avisos','config_app']
  loop
    begin
      execute format('alter publication supabase_realtime add table public.%I', t);
    exception when duplicate_object then
      null; -- já estava na publicação
    end;
  end loop;
end $$;

-- =====================================================================
-- Plano inicial de exemplo (edite no painel depois)
-- =====================================================================
insert into public.planos (nome, preco, dias, telas_simultaneas)
select 'Mensal', 0, 30, 1
where not exists (select 1 from public.planos);

-- =====================================================================
-- Para se tornar administrador (depois de criar sua conta no app):
--   update public.perfis set papel = 'admin', status = 'ativo' where usuario = 'seu_usuario';
-- =====================================================================
