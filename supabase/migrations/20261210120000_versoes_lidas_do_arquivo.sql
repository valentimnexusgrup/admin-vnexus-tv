-- Versão e build lidos de dentro do arquivo (prompt 07, 10/12/2026).
-- Guarda, para cada versão com arquivo, o pacote, o minSdk e a impressão
-- digital SHA-256 do certificado de assinatura, lidos do próprio APK.
-- O painel usa esses campos para recusar um APK de outro pacote ou com outra
-- assinatura que a versão publicada. A rota pública não muda.

alter table public.versoes_app
  add column if not exists pacote text,
  add column if not exists assinatura_sha256 text
    check (assinatura_sha256 is null or assinatura_sha256 ~ '^[0-9a-f]{64}$'),
  add column if not exists min_sdk int check (min_sdk is null or min_sdk > 0);

-- Versões já existentes: valores lidos dos arquivos guardados no R2 em 10/12/2026
-- (conferidos com apksigner --print-certs e aapt2 dump badging).
update public.versoes_app
   set pacote = 'br.com.vnexustv.vnexus_tv',
       assinatura_sha256 = 'd34eee4a5d4b67d4022d16f12a9149a6126f69ba871da532f701f25a3097d89c',
       min_sdk = 24
 where arquivo_chave in (
   'android/1.0.7-8-91aae682.apk',
   'firetv/1.0.7-8-fe402b32.apk',
   'android/1.8.0-9-c527bb5d.apk',
   'firetv/1.0.8-9-50dc69d8.apk'
 )
   and pacote is null;
