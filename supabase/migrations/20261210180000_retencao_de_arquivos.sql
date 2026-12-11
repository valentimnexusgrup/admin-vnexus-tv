-- Retenção de arquivos (prompt 07b, 10/12/2026).
-- Em cada plataforma ficam com arquivo no R2 só a versão publicada e as 2
-- anteriores (arquivadas, pela ordem do build). Das mais antigas o painel apaga
-- só o arquivo no R2 e grava a data aqui; o registro continua no banco
-- (versão mínima, histórico e downloads não mudam). A rota pública não muda.

alter table public.versoes_app
  add column if not exists arquivo_removido_em timestamptz;

-- Mesma função de antes, com uma regra a mais: uma versão cujo arquivo foi
-- removido não pode ser publicada de novo (o /baixar ficaria sem arquivo).
create or replace function public.admin_publicar_versao(p_versao_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v public.versoes_app%rowtype;
  v_forma text;
begin
  perform public.exigir_admin();
  select * into v from public.versoes_app where id = p_versao_id for update;
  if not found then
    raise exception 'Versão não encontrada.' using errcode = 'P0002';
  end if;
  if v.arquivo_removido_em is not null then
    raise exception 'O arquivo da versão % foi removido (guardamos só a publicada e as 2 anteriores). Ela não pode ser publicada de novo.', v.versao
      using errcode = '22023';
  end if;
  select forma_principal into v_forma from public.plataformas_app where plataforma = v.plataforma;
  if v_forma = 'arquivo'
     and (v.arquivo_chave is null or v.tamanho is null or v.sha256 is null) then
    raise exception 'Não dá para publicar a versão % sem o arquivo: a forma principal desta plataforma é "Arquivo". Envie o arquivo (o painel confere o tamanho e o SHA-256) ou mude a forma principal.', v.versao
      using errcode = '22023';
  end if;
  update public.versoes_app set status = 'arquivada'
   where plataforma = v.plataforma and status = 'publicada' and id <> v.id;
  update public.versoes_app
     set status = 'publicada',
         publicada_em = now(),
         publicado_por = auth.uid()
   where id = v.id;
  return jsonb_build_object('plataforma', v.plataforma, 'versao', v.versao);
end;
$$;

revoke all on function public.admin_publicar_versao(uuid) from public, anon;
grant execute on function public.admin_publicar_versao(uuid) to authenticated;
