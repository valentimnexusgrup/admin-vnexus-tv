-- Aparelhos: registro por RPC, sem duplicar, "Desconectar" = apagar (prompt 10, pedido nº 5).
-- Pedido e aprovado pelo Eliel em 11/12/2026. Não muda o RLS de insert/update (o app 1.0.9 continua igual).

-- ---------------------------------------------------------------------
-- 0. Trigger de proteção: só as RPCs deste arquivo podem mudar modelo,
--    plataforma e device_id em nome do usuário. Elas marcam a transação
--    com o parâmetro local "vnexus.rpc_aparelho" (o cliente da API não
--    consegue definir esse parâmetro). Para o resto, nada muda.
-- ---------------------------------------------------------------------
create or replace function public.proteger_aparelho()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is not null and not public.is_admin()
     and coalesce(current_setting('vnexus.rpc_aparelho', true), '') <> '1' then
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

-- ---------------------------------------------------------------------
-- 1. Ajudantes internos
-- ---------------------------------------------------------------------
-- device_id aceito: 32 hex (formato novo, 1.0.10) ou UUID (formato antigo, 1.0.9).
create or replace function public.device_id_valido(p text, p_so_novo boolean default false)
returns boolean
language sql
immutable
as $$
  select p is not null and (
    p ~ '^[0-9a-fA-F]{32}$'
    or (not p_so_novo and p ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$')
  );
$$;

-- Situação de telas do usuário: mesma regra do verificar_acesso.
create or replace function public.situacao_telas(p_uid uuid, p_device_id text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_telas   int := greatest(public.config_int('telas_padrao', 1), 1);
  v_plano   int;
  v_ativos  int;
  v_pos     int;
  v_ativo   boolean;
begin
  select p.telas_simultaneas into v_plano
    from public.mensalidades m left join public.planos p on p.id = m.plano_id
   where m.usuario_id = p_uid;
  if found then v_telas := coalesce(v_plano, v_telas); end if;
  select count(*) into v_ativos from public.aparelhos where usuario_id = p_uid and ativo;
  select ativo into v_ativo from public.aparelhos where usuario_id = p_uid and device_id = p_device_id;
  select t.posicao into v_pos
    from (select device_id, row_number() over (order by criado_em, id) as posicao
            from public.aparelhos where usuario_id = p_uid and ativo) t
   where t.device_id = p_device_id;
  return jsonb_build_object(
    'permitido', coalesce(v_ativo, false) and coalesce(v_pos, 2147483647) <= v_telas,
    'telas_permitidas', v_telas,
    'aparelhos_ativos', v_ativos);
end;
$$;

-- ---------------------------------------------------------------------
-- 2. registrar_aparelho: cria ou atualiza o aparelho do usuário logado
-- ---------------------------------------------------------------------
create or replace function public.registrar_aparelho(
  p_device_id text, p_nome text, p_plataforma text, p_modelo text, p_versao_app text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid   uuid := auth.uid();
  v_id    uuid;
  v_nome  text := nullif(left(btrim(coalesce(p_nome, '')), 60), '');
  v_mod   text := nullif(left(btrim(coalesce(p_modelo, '')), 80), '');
  v_ver   text := nullif(left(btrim(coalesce(p_versao_app, '')), 20), '');
  v_plat  text := nullif(btrim(coalesce(p_plataforma, '')), '');
  v_total int;
begin
  if v_uid is null then
    raise exception 'Faça login para registrar o aparelho.' using errcode = '28000';
  end if;
  if not exists (select 1 from public.perfis where id = v_uid) then
    return jsonb_build_object('ok', false, 'motivo', 'perfil_nao_encontrado');
  end if;
  if not public.device_id_valido(p_device_id) then
    return jsonb_build_object('ok', false, 'motivo', 'device_id_invalido');
  end if;
  if v_plat is not null and v_plat not in ('android_tv', 'celular', 'tv_box', 'fire_tv', 'windows', 'ios') then
    return jsonb_build_object('ok', false, 'motivo', 'plataforma_invalida');
  end if;

  perform set_config('vnexus.rpc_aparelho', '1', true);
  -- Serializa as chamadas do mesmo usuário (limite de 20 sem corrida).
  perform 1 from public.perfis where id = v_uid for update;

  select id into v_id from public.aparelhos where usuario_id = v_uid and device_id = p_device_id;
  if found then
    update public.aparelhos set
      nome          = coalesce(v_nome, nome),
      plataforma    = coalesce(v_plat, plataforma),
      modelo        = coalesce(v_mod, modelo),
      versao_app    = coalesce(v_ver, versao_app),
      ultimo_acesso = now()
     where id = v_id;
  else
    select count(*) into v_total from public.aparelhos where usuario_id = v_uid;
    if v_total >= 20 then
      perform set_config('vnexus.rpc_aparelho', '', true);
      return jsonb_build_object('ok', false, 'motivo', 'limite_aparelhos');
    end if;
    insert into public.aparelhos (usuario_id, device_id, nome, plataforma, modelo, versao_app, ultimo_acesso, ativo)
    values (v_uid, p_device_id, coalesce(v_nome, 'Aparelho'), coalesce(v_plat, 'celular'), v_mod, v_ver, now(), true)
    returning id into v_id;
  end if;
  perform set_config('vnexus.rpc_aparelho', '', true);

  return jsonb_build_object('ok', true, 'aparelho_id', v_id) || public.situacao_telas(v_uid, p_device_id);
end;
$$;

-- ---------------------------------------------------------------------
-- 3. migrar_device_id: troca o id antigo (UUID) pelo novo (32 hex)
-- ---------------------------------------------------------------------
create or replace function public.migrar_device_id(p_antigo text, p_novo text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid   uuid := auth.uid();
  v_ant   public.aparelhos%rowtype;
  v_nov   public.aparelhos%rowtype;
  v_fica  public.aparelhos%rowtype;
  v_sai   public.aparelhos%rowtype;
  v_rec   public.aparelhos%rowtype;
begin
  if v_uid is null then
    raise exception 'Faça login para migrar o aparelho.' using errcode = '28000';
  end if;
  if not public.device_id_valido(p_novo, true) then
    return jsonb_build_object('ok', false, 'motivo', 'device_id_invalido');
  end if;
  if p_antigo is null or p_antigo = p_novo then
    return jsonb_build_object('ok', true, 'resultado', 'nada');
  end if;

  select * into v_ant from public.aparelhos where usuario_id = v_uid and device_id = p_antigo for update;
  if not found then
    return jsonb_build_object('ok', true, 'resultado', 'nada');
  end if;

  perform set_config('vnexus.rpc_aparelho', '1', true);
  select * into v_nov from public.aparelhos where usuario_id = v_uid and device_id = p_novo for update;
  if not found then
    update public.aparelhos set device_id = p_novo where id = v_ant.id;
    perform set_config('vnexus.rpc_aparelho', '', true);
    return jsonb_build_object('ok', true, 'resultado', 'migrado');
  end if;

  -- As duas existem: fica a mais antiga (não perde a vaga de tela).
  if (v_ant.criado_em, v_ant.id) <= (v_nov.criado_em, v_nov.id) then
    v_fica := v_ant; v_sai := v_nov;
  else
    v_fica := v_nov; v_sai := v_ant;
  end if;
  -- Nome, modelo e versão vêm da que foi usada por último.
  if v_ant.ultimo_acesso >= v_nov.ultimo_acesso then v_rec := v_ant; else v_rec := v_nov; end if;

  update public.falhas_reproducao set aparelho_id = v_fica.id where aparelho_id = v_sai.id;
  delete from public.aparelhos where id = v_sai.id;
  update public.aparelhos set
    device_id        = p_novo,
    ultimo_acesso    = greatest(v_ant.ultimo_acesso, v_nov.ultimo_acesso),
    nome             = v_rec.nome,
    plataforma       = v_rec.plataforma,
    modelo           = v_rec.modelo,
    versao_app       = v_rec.versao_app,
    ativo            = v_ant.ativo or v_nov.ativo,
    assistindo_agora = v_rec.assistindo_agora,
    push_token       = coalesce(v_rec.push_token, v_fica.push_token)
   where id = v_fica.id;
  perform set_config('vnexus.rpc_aparelho', '', true);
  return jsonb_build_object('ok', true, 'resultado', 'juntado');
end;
$$;

-- ---------------------------------------------------------------------
-- 4. remover_aparelho: o próprio usuário desconecta (apaga) um aparelho seu
-- ---------------------------------------------------------------------
create or replace function public.remover_aparelho(p_aparelho_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Faça login para desconectar o aparelho.' using errcode = '28000';
  end if;
  delete from public.aparelhos where id = p_aparelho_id and usuario_id = auth.uid();
  if not found then
    return jsonb_build_object('ok', false, 'motivo', 'nao_encontrado');
  end if;
  return jsonb_build_object('ok', true);
end;
$$;

-- ---------------------------------------------------------------------
-- 5. Painel: "Desconectar" passa a apagar (resposta compatível)
-- ---------------------------------------------------------------------
create or replace function public.admin_desconectar_aparelho(p_aparelho_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.exigir_admin();
  delete from public.aparelhos where id = p_aparelho_id;
  if not found then
    raise exception 'Aparelho não encontrado.' using errcode = 'P0002';
  end if;
  return jsonb_build_object('aparelho_id', p_aparelho_id, 'ativo', false, 'removido', true);
end;
$$;
-- admin_reativar_aparelho continua existindo, mas o painel não usa mais.

-- ---------------------------------------------------------------------
-- 6. verificar_acesso: só acréscimos (aparelho_id e id em cada item)
-- ---------------------------------------------------------------------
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
           'id', a.id,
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
    'aparelho_id', case when v_tem_ap then v_ap.id end,
    'aparelhos', v_lista,
    'pode_usar', (v_perfil.papel = 'admin')
                 or (v_perfil.status = 'ativo' and v_status_m <> 'vencida' and v_permitido),
    'config', v_cfg
  );
end;
$$;

-- ---------------------------------------------------------------------
-- 7. Permissões
-- ---------------------------------------------------------------------
revoke all on function public.registrar_aparelho(text, text, text, text, text) from public, anon;
revoke all on function public.migrar_device_id(text, text) from public, anon;
revoke all on function public.remover_aparelho(uuid) from public, anon;
revoke all on function public.situacao_telas(uuid, text) from public, anon, authenticated;
revoke all on function public.device_id_valido(text, boolean) from public, anon, authenticated;
grant execute on function public.registrar_aparelho(text, text, text, text, text) to authenticated;
grant execute on function public.migrar_device_id(text, text) to authenticated;
grant execute on function public.remover_aparelho(uuid) to authenticated;
