-- Prompt 16 (PAI-13 e PAI-11): rascunho de Termos e Privacidade.
-- O site e a rota pública leem só termos/privacidade (publicados); o rascunho nunca sai do painel.
-- Os dados da empresa e o aviso de conexão ficam no JSON `textos` que já existe (sem coluna nova).

alter table public.site_conteudo add column if not exists termos_rascunho text;
alter table public.site_conteudo add column if not exists privacidade_rascunho text;
comment on column public.site_conteudo.termos_rascunho is 'Rascunho dos Termos de uso (nulo = sem rascunho). Só o painel lê; vai ao site ao publicar.';
comment on column public.site_conteudo.privacidade_rascunho is 'Rascunho da Política de privacidade (nulo = sem rascunho). Só o painel lê; vai ao site ao publicar.';

-- Publicar um rascunho: troca o texto publicado, grava a data de atualização e limpa o rascunho, de uma vez.
create or replace function public.admin_publicar_rascunho(p_documento text)
returns timestamptz
language plpgsql
security definer
set search_path = public
as $$
declare
  v_agora timestamptz := now();
  v_texto text;
begin
  perform public.exigir_admin();
  if p_documento not in ('termos', 'privacidade') then
    raise exception 'Documento inválido.' using errcode = '22023';
  end if;

  if p_documento = 'termos' then
    select termos_rascunho into v_texto from public.site_conteudo where id = 1 for update;
  else
    select privacidade_rascunho into v_texto from public.site_conteudo where id = 1 for update;
  end if;

  if v_texto is null or btrim(v_texto) = '' then
    raise exception 'Não há rascunho para publicar.' using errcode = '22023';
  end if;
  if char_length(v_texto) > 30000 or v_texto ~ '[<>]' then
    raise exception 'O rascunho tem HTML ou passa de 30000 caracteres.' using errcode = '22023';
  end if;

  if p_documento = 'termos' then
    update public.site_conteudo
       set termos = v_texto, termos_rascunho = null, termos_atualizado_em = v_agora,
           atualizado_em = v_agora, atualizado_por = auth.uid()
     where id = 1;
  else
    update public.site_conteudo
       set privacidade = v_texto, privacidade_rascunho = null, privacidade_atualizado_em = v_agora,
           atualizado_em = v_agora, atualizado_por = auth.uid()
     where id = 1;
  end if;
  return v_agora;
end;
$$;

revoke all on function public.admin_publicar_rascunho(text) from public, anon;
grant execute on function public.admin_publicar_rascunho(text) to authenticated;
