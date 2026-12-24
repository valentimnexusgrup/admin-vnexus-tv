-- Prompt 20 (PAI-09, OK do Eliel em 24/12/2026, 20:33): sugestões e problemas enviados pelo app.
-- 1. Tabela sugestoes (90 dias). O app grava só pela RPC enviar_sugestao (auth.uid() do próprio login).
-- 2. admin_marcar_sugestao (lida / não lida) e limpar_sugestoes (pg_cron, 03:00 de Belém).
-- Nenhum dado da lista: trechos com cara de credencial ou endereço viram [removido] antes de gravar.

-- ---------------------------------------------------------------------
-- 1. Tabela
-- ---------------------------------------------------------------------
create table public.sugestoes (
  id          uuid primary key default gen_random_uuid(),
  perfil_id   uuid not null references public.perfis(id) on delete cascade,
  aparelho_id uuid references public.aparelhos(id) on delete set null,
  texto       text not null check (char_length(texto) between 1 and 1000),
  plataforma  text check (char_length(plataforma) <= 20),
  versao_app  text check (char_length(versao_app) <= 20),
  criado_em   timestamptz not null default now(),
  lida_em     timestamptz,
  lida_por    uuid
);
create index sugestoes_criado_em on public.sugestoes (criado_em desc);
create index sugestoes_lida_em on public.sugestoes (lida_em);
create index sugestoes_perfil on public.sugestoes (perfil_id, criado_em desc);

alter table public.sugestoes enable row level security;
revoke all on public.sugestoes from public, anon, authenticated;
grant select on public.sugestoes to authenticated;
grant update (lida_em, lida_por) on public.sugestoes to authenticated;
-- Sem política de insert nem de delete: ninguém grava em nome de outro pela API.
create policy sugestoes_admin_ler on public.sugestoes
  for select to authenticated using (public.is_admin());
create policy sugestoes_admin_atualizar on public.sugestoes
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------
-- 2. Envio pelo app
-- ---------------------------------------------------------------------
create function public.enviar_sugestao(
  p_texto text,
  p_plataforma text default null,
  p_versao_app text default null,
  p_device_id text default null
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid        uuid := auth.uid();
  v_status     text;
  v_texto      text;
  v_limpo      text;
  v_plataforma text := nullif(btrim(p_plataforma), '');
  v_versao     text := nullif(btrim(p_versao_app), '');
  v_aparelho   uuid;
  v_id         uuid;
begin
  select status into v_status from public.perfis where id = v_uid;
  if v_status is null then
    return jsonb_build_object('ok', false, 'motivo', 'sem_login');
  end if;
  -- Bloqueado, vencido ou fora das vagas PODE enviar; só quem nunca foi aprovado não pode.
  if v_status in ('pendente', 'recusado') then
    return jsonb_build_object('ok', false, 'motivo', 'conta_pendente');
  end if;
  if char_length(v_plataforma) > 20 or char_length(v_versao) > 20 then
    return jsonb_build_object('ok', false, 'motivo', 'dados_invalidos');
  end if;
  if char_length(p_texto) > 20000 then
    return jsonb_build_object('ok', false, 'motivo', 'texto_longo');
  end if;

  -- Quebra de linha e tabulação ficam; outros caracteres de controle e de direção do texto saem.
  v_texto := replace(replace(coalesce(p_texto, ''), E'\r\n', E'\n'), E'\r', E'\n');
  v_texto := regexp_replace(v_texto, '[\u0001-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F\u202A-\u202E\u2066-\u2069]', '', 'g');
  v_texto := regexp_replace(v_texto, '^\s+|\s+$', '', 'g');
  if v_texto = '' then
    return jsonb_build_object('ok', false, 'motivo', 'texto_vazio');
  end if;
  if char_length(v_texto) > 1000 then
    return jsonb_build_object('ok', false, 'motivo', 'texto_longo');
  end if;

  -- Sigilo: endereços inteiros, parâmetros de acesso (com o endereço em volta) e usuario:senha@.
  v_limpo := regexp_replace(v_texto, 'https?://\S*', '[removido]', 'gi');
  v_limpo := regexp_replace(v_limpo, '\S*\m(username|password|token)\s*=\s*\S+', '[removido]', 'gi');
  v_limpo := regexp_replace(v_limpo, '[^\s:@/]+:[^\s@]+@\S*', '[removido]', 'g');
  if char_length(v_limpo) > 1000 then  -- a troca pode aumentar o texto; nunca corta
    return jsonb_build_object('ok', false, 'motivo', 'texto_longo');
  end if;

  -- Uma gravação por vez por conta, para o limite diário valer também em envios simultâneos.
  perform pg_advisory_xact_lock(hashtextextended('sugestoes:' || v_uid::text, 0));
  if (select count(*) from public.sugestoes
       where perfil_id = v_uid
         and (criado_em at time zone 'America/Sao_Paulo')::date = public.hoje_br()) >= 10 then
    return jsonb_build_object('ok', false, 'motivo', 'limite_diario');
  end if;

  -- Só aparelho da própria conta; senão fica nulo (não recusa).
  select id into v_aparelho from public.aparelhos where usuario_id = v_uid and device_id = p_device_id;

  insert into public.sugestoes (perfil_id, aparelho_id, texto, plataforma, versao_app)
  values (v_uid, v_aparelho, v_limpo, v_plataforma, v_versao)
  returning id into v_id;

  return jsonb_build_object('ok', true, 'id', v_id, 'removeu_dados', v_limpo is distinct from v_texto);
end;
$$;

-- ---------------------------------------------------------------------
-- 3. Admin: lida / não lida
-- ---------------------------------------------------------------------
create function public.admin_marcar_sugestao(p_id uuid, p_lida boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.exigir_admin();
  update public.sugestoes
     set lida_em  = case when p_lida then coalesce(lida_em, now()) end,
         lida_por = case when p_lida then coalesce(lida_por, auth.uid()) end
   where id = p_id;
  if not found then
    raise exception 'Sugestão não encontrada.' using errcode = 'P0002';
  end if;
end;
$$;

-- ---------------------------------------------------------------------
-- 4. Limpeza de 90 dias
-- ---------------------------------------------------------------------
create function public.limpar_sugestoes()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_qtd integer;
begin
  delete from public.sugestoes where criado_em < now() - interval '90 days';
  get diagnostics v_qtd = row_count;
  return v_qtd;
end;
$$;

revoke all on function public.enviar_sugestao(text, text, text, text) from public, anon;
revoke all on function public.admin_marcar_sugestao(uuid, boolean) from public, anon;
revoke all on function public.limpar_sugestoes() from public, anon, authenticated;
grant execute on function public.enviar_sugestao(text, text, text, text) to authenticated;
grant execute on function public.admin_marcar_sugestao(uuid, boolean) to authenticated;

-- 06:00 UTC = 03:00 em Belém
select cron.schedule('limpar-sugestoes', '0 6 * * *', 'select public.limpar_sugestoes()');

-- Tempo real do painel (o RLS só entrega as linhas ao admin)
alter publication supabase_realtime add table public.sugestoes;
