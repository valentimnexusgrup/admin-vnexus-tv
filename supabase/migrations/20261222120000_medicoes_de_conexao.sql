-- Prompt 15 (PAI-12, contrato aprovado pelo Eliel em 22/12/2026, 13:31): medições de conexão.
-- 1. medicoes_conexao (90 dias) + registrar_conexao (app) + admin_conexao_usuario (ficha).
-- 2. Falhas de reprodução: causa_provavel, travamentos e tempo_parado_ms (opcionais; app 1.0.10 grava nulo).
--    Retenção das falhas continua 15 dias (decisão do Eliel).
-- 3. pedidos_teste_conexao: controle do teste de velocidade (10 por hora por conta e o "concluir").
-- Nenhum dado da lista, IP ou nome de rede Wi-Fi é guardado.

-- ---------------------------------------------------------------------
-- 1. Medições de conexão
-- ---------------------------------------------------------------------
create table if not exists public.medicoes_conexao (
  id                 uuid primary key default gen_random_uuid(),
  perfil_id          uuid not null references public.perfis(id) on delete cascade,
  aparelho_id        uuid references public.aparelhos(id) on delete set null,
  medido_em          timestamptz not null,
  recebido_em        timestamptz not null default now(),
  download_mbps      numeric(7,2) not null check (download_mbps between 0 and 10000),
  upload_mbps        numeric(7,2) not null check (upload_mbps between 0 and 10000),
  latencia_ms        int not null check (latencia_ms between 0 and 60000),
  latencia_carga_ms  int check (latencia_carga_ms between 0 and 60000),
  jitter_ms          numeric(7,1) not null check (jitter_ms between 0 and 60000),
  requisicoes        int check (requisicoes between 0 and 100000),
  falhas_requisicao  int not null check (falhas_requisicao between 0 and 1000),
  resultado          text not null check (resultado in ('boa_4k', 'boa_hd', 'boa_sd', 'instavel', 'ruim', 'sem_conexao', 'inconclusiva')),
  origem             text not null default 'manual' check (origem in ('manual', 'automatico')),
  tipo_rede          text check (tipo_rede in ('wifi', 'cabo', 'dados_moveis', 'desconhecido')),
  versao_app         text check (char_length(versao_app) <= 20),
  plataforma         text check (char_length(plataforma) <= 20),
  check (requisicoes is null or falhas_requisicao <= requisicoes)
);
create index if not exists medicoes_conexao_perfil on public.medicoes_conexao (perfil_id, medido_em desc);
create index if not exists medicoes_conexao_aparelho on public.medicoes_conexao (aparelho_id, medido_em);

-- Só o admin lê. Ninguém grava, altera ou apaga direto pela API (o app grava só pela RPC). Fora do tempo real.
alter table public.medicoes_conexao enable row level security;
drop policy if exists medicoes_admin_ler on public.medicoes_conexao;
create policy medicoes_admin_ler on public.medicoes_conexao
  for select to authenticated using (public.is_admin());
revoke all on public.medicoes_conexao from anon;
revoke insert, update, delete, truncate on public.medicoes_conexao from authenticated;

create or replace function public.registrar_conexao(
  p_device_id text,
  p_download_mbps numeric,
  p_upload_mbps numeric,
  p_latencia_ms int,
  p_jitter_ms numeric,
  p_falhas_requisicao int,
  p_resultado text,
  p_medido_em timestamptz,
  p_latencia_carga_ms int default null,
  p_requisicoes int default null,
  p_origem text default 'manual',
  p_tipo_rede text default null,
  p_versao_app text default null,
  p_plataforma text default null
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid      uuid := auth.uid();
  v_aparelho uuid;
  v_origem   text := coalesce(p_origem, 'manual');
  v_qtd      int;
  v_invalido constant jsonb := jsonb_build_object('ok', true, 'guardado', false, 'motivo', 'dados_invalidos');
begin
  if v_uid is null then
    raise exception 'Faça login para registrar o teste de conexão.' using errcode = '28000';
  end if;
  if not exists (select 1 from public.perfis where id = v_uid) then
    return v_invalido;
  end if;

  -- Limpeza de reserva: só as medições do próprio usuário com mais de 90 dias.
  delete from public.medicoes_conexao where perfil_id = v_uid and medido_em < now() - interval '90 days';

  if p_device_id is null or not public.device_id_valido(p_device_id)
     or p_download_mbps is null or p_download_mbps not between 0 and 10000
     or p_upload_mbps is null or p_upload_mbps not between 0 and 10000
     or p_latencia_ms is null or p_latencia_ms not between 0 and 60000
     or p_jitter_ms is null or p_jitter_ms not between 0 and 60000
     or p_falhas_requisicao is null or p_falhas_requisicao not between 0 and 1000
     or p_resultado is null or p_resultado not in ('boa_4k', 'boa_hd', 'boa_sd', 'instavel', 'ruim', 'sem_conexao', 'inconclusiva')
     or (p_latencia_carga_ms is not null and p_latencia_carga_ms not between 0 and 60000)
     or (p_requisicoes is not null and (p_requisicoes not between 0 and 100000 or p_falhas_requisicao > p_requisicoes))
     or v_origem not in ('manual', 'automatico')
     or (p_tipo_rede is not null and p_tipo_rede not in ('wifi', 'cabo', 'dados_moveis', 'desconhecido'))
     or char_length(coalesce(p_versao_app, '')) > 20
     or char_length(coalesce(p_plataforma, '')) > 20 then
    return v_invalido;
  end if;

  if p_medido_em is null or p_medido_em > now() + interval '5 minutes' or p_medido_em < now() - interval '90 days' then
    return jsonb_build_object('ok', true, 'guardado', false, 'motivo', 'data_invalida');
  end if;

  -- Só entre os aparelhos do próprio usuário; não achou → aparelho nulo (nunca outra conta).
  select id into v_aparelho from public.aparelhos where usuario_id = v_uid and device_id = p_device_id;

  -- Limite por dia (fuso do Brasil): 20 por aparelho; 60 por conta sem aparelho.
  if v_aparelho is not null then
    select count(*) into v_qtd from public.medicoes_conexao
     where aparelho_id = v_aparelho and (recebido_em at time zone 'America/Sao_Paulo')::date = public.hoje_br();
    if v_qtd >= 20 then
      return jsonb_build_object('ok', true, 'guardado', false, 'motivo', 'limite_diario');
    end if;
  else
    select count(*) into v_qtd from public.medicoes_conexao
     where perfil_id = v_uid and aparelho_id is null and (recebido_em at time zone 'America/Sao_Paulo')::date = public.hoje_br();
    if v_qtd >= 60 then
      return jsonb_build_object('ok', true, 'guardado', false, 'motivo', 'limite_diario');
    end if;
  end if;

  insert into public.medicoes_conexao (
    perfil_id, aparelho_id, medido_em, download_mbps, upload_mbps, latencia_ms, latencia_carga_ms,
    jitter_ms, requisicoes, falhas_requisicao, resultado, origem, tipo_rede, versao_app, plataforma
  ) values (
    v_uid, v_aparelho, p_medido_em, round(p_download_mbps, 2), round(p_upload_mbps, 2), p_latencia_ms, p_latencia_carga_ms,
    round(p_jitter_ms, 1), p_requisicoes, p_falhas_requisicao, p_resultado, v_origem, p_tipo_rede,
    nullif(btrim(p_versao_app), ''), nullif(btrim(p_plataforma), '')
  );
  return jsonb_build_object('ok', true, 'guardado', true);
end;
$$;

create or replace function public.admin_conexao_usuario(p_usuario_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  perform public.exigir_admin();
  return jsonb_build_object(
    'ultimas', coalesce((
      select jsonb_agg(m order by m.medido_em desc)
        from (select c.id, c.medido_em, c.download_mbps, c.upload_mbps, c.latencia_ms, c.latencia_carga_ms,
                     c.jitter_ms, c.requisicoes, c.falhas_requisicao, c.resultado, c.origem, c.tipo_rede,
                     c.versao_app, c.plataforma, a.nome aparelho_nome, a.plataforma aparelho_plataforma
                from public.medicoes_conexao c
                left join public.aparelhos a on a.id = c.aparelho_id
               where c.perfil_id = p_usuario_id and c.medido_em >= now() - interval '90 days'
               order by c.medido_em desc limit 5) m), '[]'::jsonb),
    'total', (select count(*) from public.medicoes_conexao
               where perfil_id = p_usuario_id and medido_em >= now() - interval '90 days'),
    'instaveis_ou_ruins', (select count(*) from public.medicoes_conexao
               where perfil_id = p_usuario_id and medido_em >= now() - interval '90 days' and resultado in ('instavel', 'ruim')),
    'primeira_em', (select min(medido_em) from public.medicoes_conexao
               where perfil_id = p_usuario_id and medido_em >= now() - interval '90 days'),
    'falhas_conexao', (select coalesce(sum(repeticoes), 0) from public.falhas_reproducao
               where perfil_id = p_usuario_id and causa_provavel = 'conexao' and ocorrido_em >= now() - interval '15 days'),
    'ultima_falha_conexao', (select max(ocorrido_em) from public.falhas_reproducao
               where perfil_id = p_usuario_id and causa_provavel = 'conexao' and ocorrido_em >= now() - interval '15 days')
  );
end;
$$;

-- ---------------------------------------------------------------------
-- 2. Falhas de reprodução: campos novos e opcionais
-- ---------------------------------------------------------------------
alter table public.falhas_reproducao add column if not exists causa_provavel text
  check (causa_provavel in ('conexao', 'conta_ou_acesso', 'lista_ou_servidor', 'nao_identificada'));
alter table public.falhas_reproducao add column if not exists travamentos int check (travamentos between 0 and 999);
alter table public.falhas_reproducao add column if not exists tempo_parado_ms int check (tempo_parado_ms between 0 and 3600000);

-- Cópia da função atual (prompt 08) + leitura das três chaves novas de cada item.
CREATE OR REPLACE FUNCTION public.registrar_falha_reproducao(dados jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
  v_causa      text;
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
    -- Prompt 15: causa provável (indício). Fora da lista vira nulo; app 1.0.10 não manda (nulo).
    v_causa := v_item ->> 'causa_provavel';
    if v_causa not in ('conexao', 'conta_ou_acesso', 'lista_ou_servidor', 'nao_identificada') then v_causa := null; end if;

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
      plataforma, modelo_aparelho, versao_android, causa_provavel, travamentos, tempo_parado_ms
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
      public.falha_texto(v_item -> 'versao_android', 20),
      v_causa,
      public.falha_inteiro(v_item -> 'travamentos', 0, 999),
      public.falha_inteiro(v_item -> 'tempo_parado_ms', 0, 3600000)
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
      versao_android  = excluded.versao_android,
      causa_provavel  = excluded.causa_provavel,
      travamentos     = excluded.travamentos,
      tempo_parado_ms = excluded.tempo_parado_ms
    returning (xmax = 0) into v_inserido;

    if v_inserido then v_guardados := v_guardados + 1; else v_juntados := v_juntados + 1; end if;
  end loop;

  return jsonb_build_object('ok', true, 'guardados', v_guardados, 'juntados', v_juntados, 'descartados', v_descart);
end;
$function$;

-- O formato de retorno muda (3 colunas novas): precisa apagar e criar de novo.
drop function if exists public.admin_falhas_do_usuario(uuid);
CREATE OR REPLACE FUNCTION public.admin_falhas_do_usuario(p_usuario_id uuid)
 RETURNS TABLE(id uuid, ocorrido_em timestamp with time zone, categoria text, codigo text, detalhe text, tipo_conteudo text, titulo text, conteudo_id text, extensao text, codec_video text, codec_audio text, tentativas integer, repeticoes integer, versao_app text, build_app integer, plataforma text, modelo_aparelho text, versao_android text, aparelho_nome text, causa_provavel text, travamentos integer, tempo_parado_ms integer)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  perform public.exigir_admin();
  return query
    select f.id, f.ocorrido_em, f.categoria, f.codigo, f.detalhe, f.tipo_conteudo, f.titulo, f.conteudo_id,
           f.extensao, f.codec_video, f.codec_audio, f.tentativas, f.repeticoes, f.versao_app, f.build_app,
           f.plataforma, f.modelo_aparelho, f.versao_android, a.nome,
           f.causa_provavel, f.travamentos, f.tempo_parado_ms
      from public.falhas_reproducao f
      left join public.aparelhos a on a.id = f.aparelho_id
     where f.perfil_id = p_usuario_id
       and f.ocorrido_em >= now() - interval '15 days'
     order by f.ocorrido_em desc;
end;
$function$;

-- Cópia da função atual + os 3 campos novos em "ultimas" (tela Falhas de reprodução).
CREATE OR REPLACE FUNCTION public.admin_resumo_falhas(p_dias integer DEFAULT 15)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
                     f.tipo_conteudo, f.repeticoes, f.versao_app, f.build_app, coalesce(a.nome, f.modelo_aparelho) aparelho,
                     f.causa_provavel, f.travamentos, f.tempo_parado_ms
                from public.falhas_reproducao f
                join public.perfis p on p.id = f.perfil_id
                left join public.aparelhos a on a.id = f.aparelho_id
               where f.ocorrido_em >= v_desde
               order by f.ocorrido_em desc limit 100) u), '[]'::jsonb)
  );
end;
$function$;

-- ---------------------------------------------------------------------
-- 3. Teste de velocidade: pedidos (sem dado pessoal além da conta e da hora)
-- ---------------------------------------------------------------------
create table if not exists public.pedidos_teste_conexao (
  id         uuid primary key,
  perfil_id  uuid not null references public.perfis(id) on delete cascade,
  criado_em  timestamptz not null default now()
);
create index if not exists pedidos_teste_conexao_perfil on public.pedidos_teste_conexao (perfil_id, criado_em desc);
alter table public.pedidos_teste_conexao enable row level security;
-- Sem nenhuma regra de acesso: só o servidor do painel (chave secreta) lê e grava.
revoke all on public.pedidos_teste_conexao from anon, authenticated;

-- ---------------------------------------------------------------------
-- 4. Permissões
-- ---------------------------------------------------------------------
revoke all on function public.registrar_conexao(text, numeric, numeric, int, numeric, int, text, timestamptz, int, int, text, text, text, text) from public, anon;
grant execute on function public.registrar_conexao(text, numeric, numeric, int, numeric, int, text, timestamptz, int, int, text, text, text, text) to authenticated;
revoke all on function public.admin_conexao_usuario(uuid) from public, anon;
grant execute on function public.admin_conexao_usuario(uuid) to authenticated;
revoke all on function public.admin_falhas_do_usuario(uuid) from public, anon;
grant execute on function public.admin_falhas_do_usuario(uuid) to authenticated;

-- ---------------------------------------------------------------------
-- 5. Limpeza diária (pg_cron): 06:00 UTC = 03:00 em Belém
-- ---------------------------------------------------------------------
select cron.schedule(
  'limpar-medicoes-conexao',
  '0 6 * * *',
  $$delete from public.medicoes_conexao where medido_em < now() - interval '90 days';
    delete from public.pedidos_teste_conexao where criado_em < now() - interval '1 day'$$
);
