-- Prompt 14 (PAI-05, "opção 2" do Eliel, 19/12/2026): assinatura própria da atualização do Windows.
-- O painel assina (Ed25519) os 32 bytes brutos do sha256 do instalador; o app confere com a chave
-- pública gravada nele. Só o Windows muda; as linhas existentes ficam iguais (colunas nulas).

alter table public.versoes_app add column if not exists assinatura_atualizacao text;
alter table public.versoes_app add column if not exists chave_id text;

comment on column public.versoes_app.assinatura_atualizacao is
  'Windows: assinatura Ed25519 (base64 padrão, 64 bytes) dos 32 bytes brutos do sha256 do instalador. Nula nas outras plataformas.';
comment on column public.versoes_app.chave_id is
  'Windows: identificador da chave que assinou (ex.: win-1). Nulo nas outras plataformas.';

-- Cópia da função atual (prompt 07b) + o bloco do Windows, logo depois da conferência do arquivo.
CREATE OR REPLACE FUNCTION public.admin_publicar_versao(p_versao_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
  -- Prompt 14: o app do Windows só instala atualização com a assinatura própria.
  if v.plataforma = 'windows'
     and (v.assinatura_atualizacao is null or v.chave_id is null) then
    raise exception 'Esta versão do Windows não tem a assinatura da atualização. Envie o instalador de novo depois de configurar a chave.'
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
$function$;
