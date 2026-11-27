-- =====================================================================
-- VNEXUS TV — RPCs do painel administrativo (só para papel = 'admin')
-- Todas são SECURITY DEFINER e começam conferindo public.is_admin().
-- Chamada no painel: supabase.rpc('admin_aprovar_usuario', { p_usuario_id: ... })
-- =====================================================================

-- Garante que quem chama é admin (erro 42501 = permissão negada).
create or replace function public.exigir_admin()
returns void
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Acesso negado: somente administradores.' using errcode = '42501';
  end if;
end;
$$;

-- ---------------------------------------------------------------------
-- Usuários
-- ---------------------------------------------------------------------

-- Aprova (ou reativa) um usuário. Opcional: plano, vencimento e tolerância
-- iniciais. Sem vencimento informado e sem mensalidade existente, o
-- vencimento inicial é hoje + dias do plano.
create or replace function public.admin_aprovar_usuario(
  p_usuario_id      uuid,
  p_plano_id        uuid default null,
  p_vencimento      date default null,
  p_tolerancia_dias int  default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_dias int;
  v_venc date;
begin
  perform public.exigir_admin();

  update public.perfis
     set status = 'ativo',
         motivo_bloqueio = null,
         aprovado_em = coalesce(aprovado_em, now()),
         aprovado_por = coalesce(aprovado_por, auth.uid())
   where id = p_usuario_id;
  if not found then
    raise exception 'Usuário não encontrado.' using errcode = 'P0002';
  end if;

  if p_plano_id is not null or p_vencimento is not null or p_tolerancia_dias is not null then
    select dias into v_dias from public.planos where id = p_plano_id;
    v_venc := coalesce(p_vencimento, public.hoje_br() + coalesce(v_dias, 30));
    insert into public.mensalidades (usuario_id, plano_id, vencimento, tolerancia_dias)
    values (p_usuario_id, p_plano_id, v_venc, coalesce(p_tolerancia_dias, 0))
    on conflict (usuario_id) do update
      set plano_id        = coalesce(p_plano_id, public.mensalidades.plano_id),
          vencimento      = coalesce(p_vencimento, public.mensalidades.vencimento),
          tolerancia_dias = coalesce(p_tolerancia_dias, public.mensalidades.tolerancia_dias);
  end if;

  return jsonb_build_object('usuario_id', p_usuario_id, 'status', 'ativo');
end;
$$;

-- Bloqueia um usuário (o app troca para a tela "Bloqueado" na hora).
create or replace function public.admin_bloquear_usuario(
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
    raise exception 'Você não pode bloquear a sua própria conta.' using errcode = '22023';
  end if;
  update public.perfis
     set status = 'bloqueado', motivo_bloqueio = nullif(trim(p_motivo), '')
   where id = p_usuario_id;
  if not found then
    raise exception 'Usuário não encontrado.' using errcode = 'P0002';
  end if;
  return jsonb_build_object('usuario_id', p_usuario_id, 'status', 'bloqueado');
end;
$$;

-- Define plano, vencimento e/ou tolerância diretamente (correções manuais).
create or replace function public.admin_definir_mensalidade(
  p_usuario_id      uuid,
  p_plano_id        uuid default null,
  p_vencimento      date default null,
  p_tolerancia_dias int  default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.exigir_admin();
  insert into public.mensalidades (usuario_id, plano_id, vencimento, tolerancia_dias)
  values (p_usuario_id, p_plano_id, coalesce(p_vencimento, public.hoje_br()), coalesce(p_tolerancia_dias, 0))
  on conflict (usuario_id) do update
    set plano_id        = coalesce(p_plano_id, public.mensalidades.plano_id),
        vencimento      = coalesce(p_vencimento, public.mensalidades.vencimento),
        tolerancia_dias = coalesce(p_tolerancia_dias, public.mensalidades.tolerancia_dias);
  return (select to_jsonb(m) from public.mensalidades_status m where m.usuario_id = p_usuario_id);
end;
$$;

-- ---------------------------------------------------------------------
-- Pagamentos
-- ---------------------------------------------------------------------

-- Registra um pagamento e estende o vencimento pelos dias do plano, a partir
-- do MAIOR valor entre hoje e o vencimento atual. Se p_plano_id vier, o plano
-- do usuário passa a ser esse (e os dias usados são os dele).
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

  -- Atualiza a mensalidade antes (o trigger de pagamento mantém o maior vencimento).
  insert into public.mensalidades (usuario_id, plano_id, vencimento)
  values (p_usuario_id, v_plano, v_ate)
  on conflict (usuario_id) do update
    set plano_id = v_plano, vencimento = v_ate;

  insert into public.pagamentos (usuario_id, valor, pago_em, forma, periodo_ate, registrado_por, observacoes)
  values (p_usuario_id, coalesce(p_valor, 0), coalesce(p_pago_em, now()), p_forma, v_ate, auth.uid(), p_observacoes)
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

-- ---------------------------------------------------------------------
-- Listas enviadas pelo admin
-- ---------------------------------------------------------------------

-- Envia ou troca a lista do usuário (uma lista do admin por usuário).
-- O app recebe em tempo real e baixa a lista nova sozinho.
create or replace function public.admin_definir_lista(
  p_usuario_id   uuid,
  p_nome         text,
  p_tipo         text,
  p_url_servidor text,
  p_login        text default null,
  p_senha        text default null,
  p_epg_url      text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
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

  select id into v_id from public.listas
   where usuario_id = p_usuario_id and origem = 'admin'
   order by atualizado_em desc limit 1;

  if v_id is null then
    insert into public.listas (usuario_id, nome, tipo, url_servidor, login, senha, epg_url, origem, ativo)
    values (p_usuario_id, coalesce(nullif(trim(p_nome), ''), 'Minha lista'), p_tipo, trim(p_url_servidor),
            nullif(p_login, ''), nullif(p_senha, ''), nullif(trim(p_epg_url), ''), 'admin', true)
    returning id into v_id;
  else
    update public.listas
       set nome = coalesce(nullif(trim(p_nome), ''), 'Minha lista'),
           tipo = p_tipo,
           url_servidor = trim(p_url_servidor),
           login = nullif(p_login, ''),
           senha = nullif(p_senha, ''),
           epg_url = nullif(trim(p_epg_url), ''),
           ativo = true
     where id = v_id;
    -- Desativa listas extras antigas do admin para o mesmo usuário.
    update public.listas set ativo = false
     where usuario_id = p_usuario_id and origem = 'admin' and id <> v_id and ativo;
  end if;

  return jsonb_build_object('lista_id', v_id, 'usuario_id', p_usuario_id);
end;
$$;

-- Remove (desativa) a lista enviada ao usuário.
create or replace function public.admin_remover_lista(p_usuario_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  n int;
begin
  perform public.exigir_admin();
  update public.listas set ativo = false
   where usuario_id = p_usuario_id and origem = 'admin' and ativo;
  get diagnostics n = row_count;
  return jsonb_build_object('usuario_id', p_usuario_id, 'listas_desativadas', n);
end;
$$;

-- ---------------------------------------------------------------------
-- Aparelhos
-- ---------------------------------------------------------------------

-- Desconecta um aparelho (libera uma tela). O app desse aparelho troca para
-- "Aparelho desconectado" na hora.
create or replace function public.admin_desconectar_aparelho(p_aparelho_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.exigir_admin();
  update public.aparelhos set ativo = false where id = p_aparelho_id;
  if not found then
    raise exception 'Aparelho não encontrado.' using errcode = 'P0002';
  end if;
  return jsonb_build_object('aparelho_id', p_aparelho_id, 'ativo', false);
end;
$$;

-- Reativa um aparelho desconectado.
create or replace function public.admin_reativar_aparelho(p_aparelho_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.exigir_admin();
  update public.aparelhos set ativo = true where id = p_aparelho_id;
  if not found then
    raise exception 'Aparelho não encontrado.' using errcode = 'P0002';
  end if;
  return jsonb_build_object('aparelho_id', p_aparelho_id, 'ativo', true);
end;
$$;

-- ---------------------------------------------------------------------
-- Visão geral para a tela de usuários do painel
-- (security_invoker: só o admin enxerga todas as linhas, por causa do RLS)
-- ---------------------------------------------------------------------
create or replace view public.painel_usuarios
with (security_invoker = true)
as
select
  p.id,
  p.usuario,
  p.nome,
  p.whatsapp,
  p.status,
  p.motivo_bloqueio,
  p.papel,
  p.criado_em,
  p.aprovado_em,
  m.plano_id,
  m.plano_nome,
  m.telas_simultaneas,
  m.vencimento,
  m.tolerancia_dias,
  m.dias_restantes,
  coalesce(m.status, 'vencida') as status_mensalidade,
  (select count(*) from public.aparelhos a where a.usuario_id = p.id and a.ativo) as aparelhos_ativos,
  (select max(a.ultimo_acesso) from public.aparelhos a where a.usuario_id = p.id) as ultimo_acesso,
  exists (select 1 from public.listas l where l.usuario_id = p.id and l.origem = 'admin' and l.ativo) as tem_lista_admin
from public.perfis p
left join public.mensalidades_status m on m.usuario_id = p.id;

grant select on public.painel_usuarios to authenticated;

-- ---------------------------------------------------------------------
-- Permissões: só usuários logados podem chamar (e a função confere is_admin)
-- ---------------------------------------------------------------------
do $$
declare f text;
begin
  foreach f in array array[
    'public.exigir_admin()',
    'public.admin_aprovar_usuario(uuid, uuid, date, int)',
    'public.admin_bloquear_usuario(uuid, text)',
    'public.admin_definir_mensalidade(uuid, uuid, date, int)',
    'public.admin_registrar_pagamento(uuid, numeric, text, uuid, timestamptz, text)',
    'public.admin_definir_lista(uuid, text, text, text, text, text, text)',
    'public.admin_remover_lista(uuid)',
    'public.admin_desconectar_aparelho(uuid)',
    'public.admin_reativar_aparelho(uuid)'
  ]
  loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
