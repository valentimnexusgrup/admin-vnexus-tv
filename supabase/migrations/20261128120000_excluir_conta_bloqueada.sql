-- =====================================================================
-- VNEXUS TV — Excluir conta de usuário bloqueado (função pedida pelo Eliel)
-- Só ACRESCENTA / afrouxa: nada do que o app usa é apagado ou renomeado.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Pagamentos podem sobreviver à conta (histórico e totais não mudam)
-- ---------------------------------------------------------------------
alter table public.pagamentos
  add column if not exists usuario_snapshot text,
  add column if not exists nome_snapshot text;

alter table public.pagamentos alter column usuario_id drop not null;

alter table public.pagamentos drop constraint if exists pagamentos_usuario_id_fkey;
alter table public.pagamentos
  add constraint pagamentos_usuario_id_fkey
  foreign key (usuario_id) references public.perfis (id) on delete set null;

-- ---------------------------------------------------------------------
-- 2. Registro de segurança das exclusões (só o admin lê; ninguém edita)
-- ---------------------------------------------------------------------
create table if not exists public.exclusoes (
  id                   uuid primary key default gen_random_uuid(),
  usuario              text not null,
  nome                 text not null default '',
  excluido_em          timestamptz not null default now(),
  excluido_por         uuid references public.perfis (id) on delete set null,
  pagamentos_apagados  boolean not null,
  pagamentos_qtd       int not null default 0,
  pagamentos_valor     numeric(10, 2) not null default 0
);

alter table public.exclusoes enable row level security;
drop policy if exists exclusoes_admin_ler on public.exclusoes;
create policy exclusoes_admin_ler on public.exclusoes
  for select to authenticated using (public.is_admin());
-- Sem políticas de insert/update/delete: só a função abaixo (security definer) grava.
revoke insert, update, delete on public.exclusoes from anon, authenticated;

create or replace function public.exclusoes_imutavel()
returns trigger
language plpgsql
as $$
begin
  raise exception 'O registro de exclusões não pode ser alterado.';
end;
$$;

drop trigger if exists exclusoes_imutavel on public.exclusoes;
create trigger exclusoes_imutavel
  before update on public.exclusoes
  for each row execute function public.exclusoes_imutavel();

-- ---------------------------------------------------------------------
-- 3. RPC: confere as regras, cuida dos pagamentos e grava o registro.
--    Depois dela, o painel apaga o login com auth.admin.deleteUser (service
--    role); perfil, mensalidade, listas, aparelhos, avisos do usuário,
--    progresso e favoritos saem em cascata.
-- ---------------------------------------------------------------------
create or replace function public.admin_preparar_exclusao(
  p_usuario_id        uuid,
  p_apagar_pagamentos boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_perfil public.perfis%rowtype;
  v_qtd    int;
  v_valor  numeric;
begin
  perform public.exigir_admin();

  select * into v_perfil from public.perfis where id = p_usuario_id for update;
  if not found then
    raise exception 'Usuário não encontrado.' using errcode = 'P0002';
  end if;
  if p_usuario_id = auth.uid() then
    raise exception 'Você não pode excluir a sua própria conta.' using errcode = '22023';
  end if;
  if v_perfil.papel = 'admin' then
    raise exception 'Contas de administrador não podem ser excluídas.' using errcode = '22023';
  end if;
  if v_perfil.status <> 'bloqueado' then
    raise exception 'Só é possível excluir a conta de um usuário bloqueado.' using errcode = '22023';
  end if;

  select count(*), coalesce(sum(valor), 0) into v_qtd, v_valor
    from public.pagamentos where usuario_id = p_usuario_id;

  if p_apagar_pagamentos then
    delete from public.pagamentos where usuario_id = p_usuario_id;
  else
    update public.pagamentos
       set usuario_snapshot = v_perfil.usuario,
           nome_snapshot = v_perfil.nome
     where usuario_id = p_usuario_id;
  end if;

  insert into public.exclusoes (usuario, nome, excluido_por, pagamentos_apagados, pagamentos_qtd, pagamentos_valor)
  values (v_perfil.usuario, v_perfil.nome, auth.uid(), p_apagar_pagamentos, v_qtd, v_valor);

  return jsonb_build_object(
    'usuario', v_perfil.usuario,
    'pagamentos_qtd', v_qtd,
    'pagamentos_valor', v_valor,
    'pagamentos_apagados', p_apagar_pagamentos
  );
end;
$$;

revoke all on function public.admin_preparar_exclusao(uuid, boolean) from public, anon;
grant execute on function public.admin_preparar_exclusao(uuid, boolean) to authenticated;
