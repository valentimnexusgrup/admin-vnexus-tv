-- Falhas de reprodução por cliente, guardadas 15 dias (prompt 08, 11/12/2026).
-- Função nova pedida pelo Eliel em 10/12/2026 (pedido nº 3 do mapa); não existe no protótipo.
-- O app grava só pela RPC registrar_falha_reproducao; só o admin lê.

-- ---------------------------------------------------------------------
-- 1. Tabela
-- ---------------------------------------------------------------------
create table if not exists public.falhas_reproducao (
  id               uuid primary key default gen_random_uuid(),
  perfil_id        uuid not null references public.perfis (id) on delete cascade,
  aparelho_id      uuid references public.aparelhos (id) on delete set null,
  ocorrido_em      timestamptz not null,
  dia              date not null,
  categoria        text not null check (categoria in ('internet', 'servidor', 'app', 'indeterminado')),
  codigo           text not null check (codigo in (
                     'sem_rede', 'dns', 'tempo_esgotado',
                     'http_401', 'http_403', 'http_404', 'http_5xx',
                     'conexao_recusada', 'arquivo_vazio', 'limite_conexoes',
                     'codec_nao_suportado', 'decodificador', 'demuxer',
                     'erro_player', 'travou', 'desconhecido')),
  detalhe          text check (char_length(detalhe) <= 300),
  tipo_conteudo    text check (tipo_conteudo in ('filme', 'serie', 'canal')),
  titulo           text check (char_length(titulo) <= 200),
  conteudo_id      text check (char_length(conteudo_id) <= 100),
  extensao         text check (char_length(extensao) <= 10),
  codec_video      text check (char_length(codec_video) <= 40),
  codec_audio      text check (char_length(codec_audio) <= 40),
  tentativas       int check (tentativas between 0 and 99),
  repeticoes       int not null default 1,
  versao_app       text check (char_length(versao_app) <= 20),
  build_app        int,
  plataforma       text check (char_length(plataforma) <= 20),
  modelo_aparelho  text check (char_length(modelo_aparelho) <= 80),
  versao_android   text check (char_length(versao_android) <= 20),
  criado_em        timestamptz not null default now(),
  atualizado_em    timestamptz not null default now()
);

-- Junta repetições: mesmo perfil + conteúdo + código + dia.
create unique index if not exists falhas_reproducao_juntar
  on public.falhas_reproducao (perfil_id, coalesce(conteudo_id, ''), codigo, dia);
create index if not exists falhas_reproducao_ocorrido on public.falhas_reproducao (ocorrido_em);
create index if not exists falhas_reproducao_perfil on public.falhas_reproducao (perfil_id, ocorrido_em desc);
create index if not exists falhas_reproducao_aparelho_dia on public.falhas_reproducao (aparelho_id, dia);

-- Só o admin lê. Ninguém altera direto pela API (o app grava só pela RPC).
alter table public.falhas_reproducao enable row level security;
drop policy if exists falhas_admin_ler on public.falhas_reproducao;
create policy falhas_admin_ler on public.falhas_reproducao
  for select to authenticated using (public.is_admin());
revoke all on public.falhas_reproducao from anon;
revoke insert, update, delete, truncate on public.falhas_reproducao from authenticated;

-- ---------------------------------------------------------------------
-- 2. Ajudantes (texto limpo, número seguro)
-- ---------------------------------------------------------------------
-- Texto: tira espaços, corta no limite e vira nulo se parecer dado da lista
-- (URL, usuário:senha@, username=, password=, user=, pass=).
create or replace function public.falha_texto(p jsonb, p_limite int)
returns text
language sql
immutable
as $$
  select case
    when p is null or jsonb_typeof(p) not in ('string', 'number') then null
    when btrim(p #>> '{}') = '' then null
    when position('://' in p #>> '{}') > 0
      or (position('@' in p #>> '{}') > 0 and position(':' in p #>> '{}') > 0)
      or lower(p #>> '{}') ~ '(username=|password=|user=|pass=)' then null
    else left(btrim(p #>> '{}'), p_limite)
  end;
$$;

create or replace function public.falha_inteiro(p jsonb, p_min int, p_max int)
returns int
language sql
immutable
as $$
  select case
    when p is null or jsonb_typeof(p) <> 'number' then null
    else case
      when (p #>> '{}')::numeric = trunc((p #>> '{}')::numeric)
           and (p #>> '{}')::numeric between p_min and p_max
        then (p #>> '{}')::int
      else null
    end
  end;
$$;

-- ---------------------------------------------------------------------
-- 3. RPC do app
-- ---------------------------------------------------------------------
create or replace function public.registrar_falha_reproducao(dados jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid        uuid := auth.uid();
  v_itens      jsonb;
  v_item       jsonb;
  v_guardados  int := 0;
  v_juntados   int := 0;
  v_descart    int := 0;
  v_cat        text;
  v_cod        text;
  v_ocorrido   timestamptz;
  v_dia        date;
  v_aparelho   uuid;
  v_device     text;
  v_conteudo   text;
  v_tipo       text;
  v_existe     boolean;
  v_novos      int;
  v_inserido   boolean;
begin
  if v_uid is null then
    raise exception 'Faça login para registrar falhas.' using errcode = '28000';
  end if;
  if not exists (select 1 from public.perfis where id = v_uid) then
    return jsonb_build_object('ok', true, 'guardados', 0, 'juntados', 0, 'descartados', 0);
  end if;

  -- Limpeza de reserva: só os registros do próprio perfil.
  delete from public.falhas_reproducao
   where perfil_id = v_uid and ocorrido_em < now() - interval '15 days';

  v_itens := case jsonb_typeof(dados)
               when 'array' then dados
               when 'object' then jsonb_build_array(dados)
               else '[]'::jsonb
             end;

  for v_item in select e.value from jsonb_array_elements(v_itens) with ordinality as e(value, n) where e.n <= 50 order by e.n
  loop
    if jsonb_typeof(v_item) <> 'object' then
      v_descart := v_descart + 1;
      continue;
    end if;

    v_cat := v_item ->> 'categoria';
    v_cod := v_item ->> 'codigo';
    if v_cat is null or v_cat not in ('internet', 'servidor', 'app', 'indeterminado')
       or v_cod is null or v_cod not in (
         'sem_rede', 'dns', 'tempo_esgotado', 'http_401', 'http_403', 'http_404', 'http_5xx',
         'conexao_recusada', 'arquivo_vazio', 'limite_conexoes', 'codec_nao_suportado',
         'decodificador', 'demuxer', 'erro_player', 'travou', 'desconhecido') then
      v_descart := v_descart + 1;
      continue;
    end if;

    begin
      v_ocorrido := nullif(v_item ->> 'ocorrido_em', '')::timestamptz;
    exception when others then
      v_ocorrido := null;
    end;
    if v_ocorrido is null or v_ocorrido > now() + interval '5 minutes' then
      v_ocorrido := now();
    end if;
    if v_ocorrido < now() - interval '15 days' then
      v_descart := v_descart + 1;
      continue;
    end if;
    v_dia := (v_ocorrido at time zone 'America/Sao_Paulo')::date;

    v_device := public.falha_texto(v_item -> 'device_id', 200);
    v_aparelho := null;
    if v_device is not null then
      select id into v_aparelho from public.aparelhos where usuario_id = v_uid and device_id = v_device;
    end if;

    v_conteudo := public.falha_texto(v_item -> 'conteudo_id', 100);
    v_tipo := v_item ->> 'tipo_conteudo';
    if v_tipo not in ('filme', 'serie', 'canal') then v_tipo := null; end if;

    -- Limite contra excesso (juntar uma repetição não conta).
    select exists (
      select 1 from public.falhas_reproducao
       where perfil_id = v_uid and coalesce(conteudo_id, '') = coalesce(v_conteudo, '')
         and codigo = v_cod and dia = v_dia
    ) into v_existe;
    if not v_existe then
      if v_aparelho is not null then
        select count(*) into v_novos from public.falhas_reproducao where aparelho_id = v_aparelho and dia = v_dia;
        if v_novos >= 50 then v_descart := v_descart + 1; continue; end if;
      else
        select count(*) into v_novos from public.falhas_reproducao where perfil_id = v_uid and aparelho_id is null and dia = v_dia;
        if v_novos >= 200 then v_descart := v_descart + 1; continue; end if;
      end if;
    end if;

    insert into public.falhas_reproducao as f (
      perfil_id, aparelho_id, ocorrido_em, dia, categoria, codigo, detalhe, tipo_conteudo, titulo,
      conteudo_id, extensao, codec_video, codec_audio, tentativas, versao_app, build_app,
      plataforma, modelo_aparelho, versao_android
    ) values (
      v_uid, v_aparelho, v_ocorrido, v_dia, v_cat, v_cod,
      public.falha_texto(v_item -> 'detalhe', 300), v_tipo,
      public.falha_texto(v_item -> 'titulo', 200), v_conteudo,
      public.falha_texto(v_item -> 'extensao', 10),
      public.falha_texto(v_item -> 'codec_video', 40), public.falha_texto(v_item -> 'codec_audio', 40),
      public.falha_inteiro(v_item -> 'tentativas', 0, 99),
      public.falha_texto(v_item -> 'versao_app', 20),
      public.falha_inteiro(v_item -> 'build_app', 0, 2147483647),
      public.falha_texto(v_item -> 'plataforma', 20),
      public.falha_texto(v_item -> 'modelo_aparelho', 80),
      public.falha_texto(v_item -> 'versao_android', 20)
    )
    on conflict (perfil_id, coalesce(conteudo_id, ''), codigo, dia) do update set
      repeticoes      = f.repeticoes + 1,
      ocorrido_em     = greatest(f.ocorrido_em, excluded.ocorrido_em),
      atualizado_em   = now(),
      aparelho_id     = excluded.aparelho_id,
      categoria       = excluded.categoria,
      detalhe         = excluded.detalhe,
      tipo_conteudo   = excluded.tipo_conteudo,
      titulo          = excluded.titulo,
      extensao        = excluded.extensao,
      codec_video     = excluded.codec_video,
      codec_audio     = excluded.codec_audio,
      tentativas      = excluded.tentativas,
      versao_app      = excluded.versao_app,
      build_app       = excluded.build_app,
      plataforma      = excluded.plataforma,
      modelo_aparelho = excluded.modelo_aparelho,
      versao_android  = excluded.versao_android
    returning (xmax = 0) into v_inserido;

    if v_inserido then v_guardados := v_guardados + 1; else v_juntados := v_juntados + 1; end if;
  end loop;

  return jsonb_build_object('ok', true, 'guardados', v_guardados, 'juntados', v_juntados, 'descartados', v_descart);
end;
$$;

-- ---------------------------------------------------------------------
-- 4. Funções do painel (só admin)
-- ---------------------------------------------------------------------
create or replace function public.admin_limpar_falhas_antigas()
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v_n int;
begin
  perform public.exigir_admin();
  delete from public.falhas_reproducao where ocorrido_em < now() - interval '15 days';
  get diagnostics v_n = row_count;
  return v_n;
end;
$$;

create or replace function public.admin_falhas_do_usuario(p_usuario_id uuid)
returns table (
  id uuid, ocorrido_em timestamptz, categoria text, codigo text, detalhe text, tipo_conteudo text,
  titulo text, conteudo_id text, extensao text, codec_video text, codec_audio text, tentativas int,
  repeticoes int, versao_app text, build_app int, plataforma text, modelo_aparelho text,
  versao_android text, aparelho_nome text
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  perform public.exigir_admin();
  return query
    select f.id, f.ocorrido_em, f.categoria, f.codigo, f.detalhe, f.tipo_conteudo, f.titulo, f.conteudo_id,
           f.extensao, f.codec_video, f.codec_audio, f.tentativas, f.repeticoes, f.versao_app, f.build_app,
           f.plataforma, f.modelo_aparelho, f.versao_android, a.nome
      from public.falhas_reproducao f
      left join public.aparelhos a on a.id = f.aparelho_id
     where f.perfil_id = p_usuario_id
       and f.ocorrido_em >= now() - interval '15 days'
     order by f.ocorrido_em desc;
end;
$$;

create or replace function public.admin_resumo_falhas(p_dias int default 15)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_desde timestamptz := now() - make_interval(days => least(greatest(coalesce(p_dias, 15), 1), 15));
begin
  perform public.exigir_admin();
  return jsonb_build_object(
    'categorias', coalesce((
      select jsonb_agg(jsonb_build_object('categoria', categoria, 'total', total, 'clientes', clientes) order by total desc)
        from (select categoria, sum(repeticoes)::int total, count(distinct perfil_id)::int clientes
                from public.falhas_reproducao where ocorrido_em >= v_desde group by categoria) c), '[]'::jsonb),
    'codigos', coalesce((
      select jsonb_agg(jsonb_build_object('codigo', codigo, 'categoria', categoria, 'total', total, 'clientes', clientes) order by total desc)
        from (select codigo, min(categoria) categoria, sum(repeticoes)::int total, count(distinct perfil_id)::int clientes
                from public.falhas_reproducao where ocorrido_em >= v_desde
               group by codigo order by total desc limit 10) c), '[]'::jsonb),
    'titulos', coalesce((
      select jsonb_agg(jsonb_build_object('titulo', titulo, 'tipo_conteudo', tipo_conteudo, 'total', total, 'clientes', clientes) order by clientes desc, total desc)
        from (select titulo, max(tipo_conteudo) tipo_conteudo, sum(repeticoes)::int total, count(distinct perfil_id)::int clientes
                from public.falhas_reproducao where ocorrido_em >= v_desde and titulo is not null
               group by titulo order by count(distinct perfil_id) desc, sum(repeticoes) desc limit 10) t), '[]'::jsonb),
    'versoes', coalesce((
      select jsonb_agg(jsonb_build_object('versao_app', versao_app, 'build_app', build_app, 'total', total, 'clientes', clientes) order by build_app desc nulls last, versao_app desc nulls last)
        from (select versao_app, build_app, sum(repeticoes)::int total, count(distinct perfil_id)::int clientes
                from public.falhas_reproducao where ocorrido_em >= v_desde group by versao_app, build_app) v), '[]'::jsonb),
    'aparelhos', coalesce((
      select jsonb_agg(jsonb_build_object('modelo', modelo, 'total', total, 'clientes', clientes) order by total desc)
        from (select modelo_aparelho modelo, sum(repeticoes)::int total, count(distinct perfil_id)::int clientes
                from public.falhas_reproducao where ocorrido_em >= v_desde group by modelo_aparelho) m), '[]'::jsonb),
    'ultimas', coalesce((
      select jsonb_agg(u order by u.ocorrido_em desc)
        from (select f.id, f.perfil_id, p.nome, p.usuario, f.ocorrido_em, f.categoria, f.codigo, f.titulo,
                     f.tipo_conteudo, f.repeticoes, f.versao_app, f.build_app, coalesce(a.nome, f.modelo_aparelho) aparelho
                from public.falhas_reproducao f
                join public.perfis p on p.id = f.perfil_id
                left join public.aparelhos a on a.id = f.aparelho_id
               where f.ocorrido_em >= v_desde
               order by f.ocorrido_em desc limit 100) u), '[]'::jsonb)
  );
end;
$$;

revoke all on function public.registrar_falha_reproducao(jsonb) from public, anon;
revoke all on function public.admin_limpar_falhas_antigas() from public, anon;
revoke all on function public.admin_falhas_do_usuario(uuid) from public, anon;
revoke all on function public.admin_resumo_falhas(int) from public, anon;
revoke all on function public.falha_texto(jsonb, int) from public, anon, authenticated;
revoke all on function public.falha_inteiro(jsonb, int, int) from public, anon, authenticated;
grant execute on function public.registrar_falha_reproducao(jsonb) to authenticated;
grant execute on function public.admin_limpar_falhas_antigas() to authenticated;
grant execute on function public.admin_falhas_do_usuario(uuid) to authenticated;
grant execute on function public.admin_resumo_falhas(int) to authenticated;

-- ---------------------------------------------------------------------
-- 5. Limpeza automática diária (pg_cron): 06:00 UTC = 03:00 em Belém
-- ---------------------------------------------------------------------
create extension if not exists pg_cron with schema pg_catalog;
grant usage on schema cron to postgres;
select cron.schedule(
  'limpar-falhas-reproducao',
  '0 6 * * *',
  $$delete from public.falhas_reproducao where ocorrido_em < now() - interval '15 days'$$
);
