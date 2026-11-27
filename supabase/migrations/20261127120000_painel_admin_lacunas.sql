-- =====================================================================
-- VNEXUS TV — Painel admin: o que faltava no banco para o protótipo
-- Só ACRESCENTA: nada é apagado nem renomeado do que o app usa.
-- Pode rodar mais de uma vez (if not exists / or replace / on conflict).
-- =====================================================================

-- =====================================================================
-- 1. Perfis: status "recusado"
-- =====================================================================
do $$
declare r record;
begin
  -- apaga as CHECKs só desta coluna, seja qual for o nome gerado
  for r in
    select c.conname
      from pg_constraint c
      join pg_attribute a on a.attrelid = c.conrelid and a.attnum = any (c.conkey)
     where c.conrelid = 'public.perfis'::regclass
       and c.contype = 'c'
       and a.attname = 'status'
       and array_length(c.conkey, 1) = 1
  loop
    execute format('alter table public.perfis drop constraint %I', r.conname);
  end loop;
end $$;
alter table public.perfis
  add constraint perfis_status_check
  check (status in ('pendente', 'ativo', 'bloqueado', 'recusado'));

-- =====================================================================
-- 2. Pagamentos: plano pago
-- =====================================================================
alter table public.pagamentos
  add column if not exists plano_id uuid references public.planos (id) on delete set null;

-- =====================================================================
-- 3. Aparelhos: assistindo agora, push e novas plataformas
-- =====================================================================
alter table public.aparelhos
  add column if not exists assistindo_agora boolean not null default false,
  add column if not exists push_token text;

do $$
declare r record;
begin
  -- apaga as CHECKs só desta coluna, seja qual for o nome gerado
  for r in
    select c.conname
      from pg_constraint c
      join pg_attribute a on a.attrelid = c.conrelid and a.attnum = any (c.conkey)
     where c.conrelid = 'public.aparelhos'::regclass
       and c.contype = 'c'
       and a.attname = 'plataforma'
       and array_length(c.conkey, 1) = 1
  loop
    execute format('alter table public.aparelhos drop constraint %I', r.conname);
  end loop;
end $$;
alter table public.aparelhos
  add constraint aparelhos_plataforma_check
  check (plataforma in ('android_tv', 'celular', 'tv_box', 'fire_tv', 'windows', 'ios', 'webos', 'tizen'));

-- =====================================================================
-- 4. Avisos: público "vencendo" e "enviar também como notificação"
-- =====================================================================
alter table public.avisos
  add column if not exists enviar_push boolean not null default false;

do $$
declare r record;
begin
  -- apaga as CHECKs só desta coluna, seja qual for o nome gerado
  for r in
    select c.conname
      from pg_constraint c
      join pg_attribute a on a.attrelid = c.conrelid and a.attnum = any (c.conkey)
     where c.conrelid = 'public.avisos'::regclass
       and c.contype = 'c'
       and a.attname = 'publico'
       and array_length(c.conkey, 1) = 1
  loop
    execute format('alter table public.avisos drop constraint %I', r.conname);
  end loop;
end $$;
alter table public.avisos
  add constraint avisos_publico_check
  check (publico in ('todos', 'vencendo', 'usuario'));

alter table public.avisos drop constraint if exists avisos_destino;
alter table public.avisos
  add constraint avisos_destino
  check (publico in ('todos', 'vencendo') or usuario_id is not null);

-- =====================================================================
-- 5. Novas configurações (config_app continua chave → valor)
-- =====================================================================
insert into public.config_app (chave, valor) values
  ('mensagem_aguardando', 'Seu cadastro foi enviado! Aguarde a liberação do administrador.'),
  ('tolerancia_dias', '0'),
  ('telas_padrao', '2'),
  ('novos_cadastros', 'true'),
  ('avisar_admin_cadastro', 'true')
on conflict (chave) do nothing;

-- Lê uma configuração inteira (com valor de reserva).
create or replace function public.config_int(p_chave text, p_padrao int)
returns int
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (select case when valor ~ '^-?\d+$' then valor::int end
       from public.config_app where chave = p_chave),
    p_padrao
  );
$$;

-- =====================================================================
-- 6. Tolerância: vale a MAIOR entre a do usuário e a configurada no painel
-- (a view mensalidades_status e verificar_acesso usam esta função)
-- =====================================================================
create or replace function public.calcular_status_mensalidade(
  p_vencimento date,
  p_tolerancia int,
  p_dias_aviso int
)
returns text
language sql
stable
as $$
  with t as (
    select greatest(coalesce(p_tolerancia, 0), public.config_int('tolerancia_dias', 0)) as tol
  )
  select case
    when p_vencimento is null then 'vencida'
    when public.hoje_br() > p_vencimento + (select tol from t) then 'vencida'
    when public.hoje_br() > p_vencimento then 'vencendo'                  -- em tolerância
    when public.hoje_br() >= p_vencimento - coalesce(p_dias_aviso, 3) then 'vencendo'
    else 'em_dia'
  end;
$$;

-- "Vencendo" do painel (regra do protótipo): não vencido e faltando até
-- dias de aviso + 4. Usado no público "vencendo" dos avisos.
create or replace function public.usuario_vencendo(p_usuario_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
      from public.mensalidades m
     where m.usuario_id = p_usuario_id
       and public.calcular_status_mensalidade(
             m.vencimento, m.tolerancia_dias, public.config_int('dias_aviso_vencimento', 3)
           ) <> 'vencida'
       and (m.vencimento - public.hoje_br()) <= public.config_int('dias_aviso_vencimento', 3) + 4
  );
$$;

-- verificar_acesso: igual à original, com duas mudanças:
--  * devolve a tolerância EFETIVA (o app usa no cálculo offline);
--  * telas padrão vem de config_app.telas_padrao quando o plano não define.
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
  v_telas      int;
  v_dias_aviso int;
  v_tol_global int;
  v_tol        int := 0;
  v_ap         public.aparelhos%rowtype;
  v_tem_ap     boolean := false;
  v_ativos     int := 0;
  v_posicao    int;
  v_permitido  boolean := false;
  v_status_m   text;
  v_lista      jsonb;
begin
  select coalesce(jsonb_object_agg(chave, valor), '{}'::jsonb) into v_cfg from public.config_app;
  v_dias_aviso := public.config_int('dias_aviso_vencimento', 3);
  v_tol_global := public.config_int('tolerancia_dias', 0);
  v_telas      := greatest(public.config_int('telas_padrao', 1), 1);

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
    v_telas := coalesce(v_mens.telas_simultaneas, v_telas);
    v_tol := greatest(coalesce(v_mens.tolerancia_dias, 0), v_tol_global);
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
    'tolerancia_dias', v_tol,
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
-- 7. "Novos cadastros" desligado: o app não consegue criar conta.
-- Contas criadas pelo painel (service role, app_metadata.criado_pelo_painel
-- = true) passam sempre. app_metadata não pode ser definido pelo cliente.
-- =====================================================================
create or replace function public.criar_perfil_novo_usuario()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_usuario text;
  v_painel  boolean := coalesce((new.raw_app_meta_data ->> 'criado_pelo_painel')::boolean, false);
begin
  if not v_painel
     and coalesce((select valor from public.config_app where chave = 'novos_cadastros'), 'true') = 'false' then
    raise exception 'Novos cadastros estão desativados no momento.' using errcode = 'P0001';
  end if;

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

-- =====================================================================
-- 8. Avisos: quem está "vencendo" também lê os avisos para "vencendo"
-- =====================================================================
drop policy if exists avisos_ler on public.avisos;
create policy avisos_ler on public.avisos
  for select to authenticated
  using (
    publico = 'todos'
    or usuario_id = auth.uid()
    or (publico = 'vencendo' and public.usuario_vencendo(auth.uid()))
  );

-- =====================================================================
-- 9. RPCs novas / ajustadas do painel
-- =====================================================================

-- Recusa um cadastro (não apaga a conta; o app mostra "aguardando").
create or replace function public.admin_recusar_usuario(
  p_usuario_id uuid,
  p_motivo     text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.exigir_admin();
  if p_usuario_id = auth.uid() then
    raise exception 'Você não pode recusar a sua própria conta.' using errcode = '22023';
  end if;
  update public.perfis
     set status = 'recusado', motivo_bloqueio = nullif(trim(p_motivo), '')
   where id = p_usuario_id;
  if not found then
    raise exception 'Usuário não encontrado.' using errcode = 'P0002';
  end if;
  return jsonb_build_object('usuario_id', p_usuario_id, 'status', 'recusado');
end;
$$;

-- Registrar pagamento: igual à original, agora gravando o plano pago.
create or replace function public.admin_registrar_pagamento(
  p_usuario_id  uuid,
  p_valor       numeric,
  p_forma       text default 'pix',
  p_plano_id    uuid default null,
  p_pago_em     timestamptz default now(),
  p_observacoes text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_plano   uuid;
  v_dias    int;
  v_venc    date;
  v_ate     date;
  v_pag_id  uuid;
begin
  perform public.exigir_admin();
  if p_forma not in ('pix', 'dinheiro', 'cartao') then
    raise exception 'Forma de pagamento inválida (use pix, dinheiro ou cartao).' using errcode = '22023';
  end if;
  if not exists (select 1 from public.perfis where id = p_usuario_id) then
    raise exception 'Usuário não encontrado.' using errcode = 'P0002';
  end if;

  select plano_id, vencimento into v_plano, v_venc
    from public.mensalidades where usuario_id = p_usuario_id;
  v_plano := coalesce(p_plano_id, v_plano);
  select dias into v_dias from public.planos where id = v_plano;
  v_dias := coalesce(v_dias, 30);
  v_ate := greatest(public.hoje_br(), coalesce(v_venc, public.hoje_br())) + v_dias;

  insert into public.mensalidades (usuario_id, plano_id, vencimento)
  values (p_usuario_id, v_plano, v_ate)
  on conflict (usuario_id) do update
    set plano_id = v_plano, vencimento = v_ate;

  insert into public.pagamentos (usuario_id, plano_id, valor, pago_em, forma, periodo_ate, registrado_por, observacoes)
  values (p_usuario_id, v_plano, coalesce(p_valor, 0), coalesce(p_pago_em, now()), p_forma, v_ate, auth.uid(), p_observacoes)
  returning id into v_pag_id;

  return jsonb_build_object(
    'pagamento_id', v_pag_id,
    'usuario_id', p_usuario_id,
    'plano_id', v_plano,
    'dias', v_dias,
    'vencimento', v_ate
  );
end;
$$;

-- "Atualizar" lista: marca a lista do admin como atualizada agora
-- (o app recebe o evento em tempo real e recarrega a lista).
create or replace function public.admin_atualizar_lista(p_usuario_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  n int;
begin
  perform public.exigir_admin();
  update public.listas set atualizado_em = now()
   where usuario_id = p_usuario_id and origem = 'admin' and ativo;
  get diagnostics n = row_count;
  if n = 0 then
    raise exception 'Este usuário não tem lista enviada pelo administrador.' using errcode = 'P0002';
  end if;
  return jsonb_build_object('usuario_id', p_usuario_id, 'listas_atualizadas', n);
end;
$$;

do $$
declare f text;
begin
  foreach f in array array[
    'public.admin_recusar_usuario(uuid, text)',
    'public.admin_registrar_pagamento(uuid, numeric, text, uuid, timestamptz, text)',
    'public.admin_atualizar_lista(uuid)'
  ]
  loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;

grant execute on function public.config_int(text, int) to anon, authenticated;
grant execute on function public.usuario_vencendo(uuid) to authenticated;

-- =====================================================================
-- 10. Planos iniciais (só se ainda estiver o seed original do app)
-- =====================================================================
do $$
begin
  if (select count(*) from public.planos) = 0 then
    insert into public.planos (nome, preco, dias, telas_simultaneas) values
      ('Mensal', 30, 30, 2), ('Trimestral', 80, 90, 2), ('Anual', 300, 365, 3);
  elsif (select count(*) from public.planos) = 1
        and exists (select 1 from public.planos
                     where nome = 'Mensal' and preco = 0 and dias = 30 and telas_simultaneas = 1) then
    update public.planos set preco = 30, telas_simultaneas = 2 where nome = 'Mensal';
    insert into public.planos (nome, preco, dias, telas_simultaneas) values
      ('Trimestral', 80, 90, 2), ('Anual', 300, 365, 3);
  end if;
end $$;

-- =====================================================================
-- 11. Tempo real: o painel também acompanha pagamentos e planos
-- =====================================================================
do $$
declare t text;
begin
  foreach t in array array['pagamentos', 'planos']
  loop
    begin
      execute format('alter publication supabase_realtime add table public.%I', t);
    exception when duplicate_object then
      null;
    end;
  end loop;
end $$;
