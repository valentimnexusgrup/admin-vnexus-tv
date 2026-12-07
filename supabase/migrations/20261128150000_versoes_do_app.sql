-- =====================================================================
-- VNEXUS TV — Versões do app (função pedida pelo Eliel; não existe no protótipo)
-- Os ARQUIVOS ficam no Cloudflare R2; aqui só as informações.
-- Só acrescenta: nada do que o app usa hoje é alterado.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Plataformas
-- ---------------------------------------------------------------------
create table if not exists public.plataformas_app (
  plataforma       text primary key check (plataforma in ('android', 'firetv', 'webos', 'tizen', 'ios')),
  nome             text not null,
  forma_principal  text not null default 'arquivo'
                     check (forma_principal in ('arquivo', 'loja_oficial', 'testflight', 'app_web', 'link_externo')),
  ativo            boolean not null default true,
  ordem            int not null default 0,
  atualizado_em    timestamptz not null default now()
);

insert into public.plataformas_app (plataforma, nome, ordem) values
  ('android', 'Android (celular, TV Box, Android TV)', 1),
  ('firetv',  'Fire Stick / Fire TV', 2),
  ('webos',   'Smart TV LG (webOS)', 3),
  ('tizen',   'Smart TV Samsung (Tizen)', 4),
  ('ios',     'iPhone / iPad', 5)
on conflict (plataforma) do nothing;

-- ---------------------------------------------------------------------
-- 2. Versões
-- ---------------------------------------------------------------------
create table if not exists public.versoes_app (
  id             uuid primary key default gen_random_uuid(),
  plataforma     text not null references public.plataformas_app (plataforma) on delete cascade,
  versao         text not null check (versao ~ '^\d+\.\d+\.\d+$'),
  codigo_build   int not null check (codigo_build > 0),
  notas          text not null default '',
  obrigatoria    boolean not null default false,
  status         text not null default 'rascunho' check (status in ('rascunho', 'publicada', 'arquivada')),
  arquivo_chave  text,            -- caminho do arquivo no bucket R2
  tamanho        bigint,          -- bytes
  sha256         text check (sha256 is null or sha256 ~ '^[0-9a-f]{64}$'),
  criado_em      timestamptz not null default now(),
  criado_por     uuid references public.perfis (id) on delete set null,
  publicada_em   timestamptz,
  publicado_por  uuid references public.perfis (id) on delete set null,
  unique (plataforma, codigo_build)
);
create index if not exists versoes_app_plataforma_idx on public.versoes_app (plataforma, codigo_build desc);
-- Só uma versão publicada por plataforma.
create unique index if not exists versoes_app_uma_publicada
  on public.versoes_app (plataforma) where status = 'publicada';

-- Código de build sempre cresce em versões NOVAS (voltar para uma antiga é permitido: é a mesma linha).
create or replace function public.versoes_app_build_cresce()
returns trigger
language plpgsql
as $$
begin
  if exists (select 1 from public.versoes_app
              where plataforma = new.plataforma and codigo_build >= new.codigo_build) then
    raise exception 'O código de build precisa ser maior que o da última versão desta plataforma.' using errcode = '22023';
  end if;
  return new;
end;
$$;
drop trigger if exists versoes_app_build_cresce on public.versoes_app;
create trigger versoes_app_build_cresce
  before insert on public.versoes_app
  for each row execute function public.versoes_app_build_cresce();

-- Não deixa trocar a forma principal para "Arquivo" se a versão publicada
-- da plataforma não tem arquivo (o /baixar ficaria sem nada para entregar).
create or replace function public.plataformas_app_forma_arquivo()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  v_versao text;
begin
  if new.forma_principal = 'arquivo' and old.forma_principal is distinct from 'arquivo' then
    select versao into v_versao from public.versoes_app
     where plataforma = new.plataforma and status = 'publicada'
       and (arquivo_chave is null or tamanho is null or sha256 is null);
    if found then
      raise exception 'Não dá para trocar a forma principal para "Arquivo": a versão publicada (%) não tem arquivo. Publique uma versão com arquivo antes.', v_versao
        using errcode = '22023';
    end if;
  end if;
  new.atualizado_em := now();
  return new;
end;
$$;
drop trigger if exists plataformas_app_forma_arquivo on public.plataformas_app;
create trigger plataformas_app_forma_arquivo
  before update on public.plataformas_app
  for each row execute function public.plataformas_app_forma_arquivo();

-- ---------------------------------------------------------------------
-- 3. Formas de instalação (lista flexível: ligar, desligar, ordenar)
-- ---------------------------------------------------------------------
create table if not exists public.formas_instalacao (
  id             uuid primary key default gen_random_uuid(),
  plataforma     text not null references public.plataformas_app (plataforma) on delete cascade,
  tipo           text not null check (tipo in ('arquivo', 'loja_oficial', 'testflight', 'app_web', 'link_externo')),
  rotulo         text not null,
  url            text,            -- loja, TestFlight, app web ou link externo (no tipo arquivo fica vazio: usa /baixar)
  tutorial       text not null default '',
  imagem         text,            -- URL de uma imagem de apoio (opcional)
  ativo          boolean not null default false,
  ordem          int not null default 0,
  atualizado_em  timestamptz not null default now()
);
create index if not exists formas_instalacao_plataforma_idx on public.formas_instalacao (plataforma, ordem);

insert into public.formas_instalacao (plataforma, tipo, rotulo, ativo, ordem)
select v.* from (values
  ('android', 'arquivo',      'Baixar o APK',                       true,  1),
  ('android', 'loja_oficial', 'Google Play',                        false, 2),
  ('android', 'link_externo', 'Link externo',                       false, 3),
  ('firetv',  'arquivo',      'APK pelo app Downloader',            true,  1),
  ('firetv',  'loja_oficial', 'Amazon Appstore',                    false, 2),
  ('firetv',  'link_externo', 'Link externo',                       false, 3),
  ('webos',   'arquivo',      'Arquivo .ipk (modo desenvolvedor)',  true,  1),
  ('webos',   'loja_oficial', 'LG Content Store',                   false, 2),
  ('webos',   'link_externo', 'Link externo',                       false, 3),
  ('tizen',   'arquivo',      'Arquivo .wgt (modo desenvolvedor)',  true,  1),
  ('tizen',   'loja_oficial', 'Samsung Apps',                       false, 2),
  ('tizen',   'link_externo', 'Link externo',                       false, 3),
  ('ios',     'arquivo',      'Arquivo .ipa (AltStore/SideStore)',  true,  1),
  ('ios',     'testflight',   'TestFlight',                         false, 2),
  ('ios',     'loja_oficial', 'App Store',                          false, 3),
  ('ios',     'app_web',      'App web (tela de início)',           false, 4),
  ('ios',     'link_externo', 'Link externo',                       false, 5)
) as v(plataforma, tipo, rotulo, ativo, ordem)
where not exists (select 1 from public.formas_instalacao);

-- ---------------------------------------------------------------------
-- 4. Downloads pelo link fixo (só a contagem: sem IP nem nada pessoal)
-- ---------------------------------------------------------------------
create table if not exists public.downloads_app (
  id          bigint generated always as identity primary key,
  plataforma  text not null references public.plataformas_app (plataforma) on delete cascade,
  versao      text,
  baixado_em  timestamptz not null default now()
);
create index if not exists downloads_app_plataforma_idx on public.downloads_app (plataforma);

-- ---------------------------------------------------------------------
-- 5. RLS: só admin escreve; o público só vê o que está publicado e ligado
-- ---------------------------------------------------------------------
alter table public.plataformas_app   enable row level security;
alter table public.versoes_app       enable row level security;
alter table public.formas_instalacao enable row level security;
alter table public.downloads_app     enable row level security;

do $$
declare t text;
begin
  foreach t in array array['plataformas_app', 'versoes_app', 'formas_instalacao', 'downloads_app'] loop
    execute format('drop policy if exists admin_tudo on public.%I', t);
    execute format('create policy admin_tudo on public.%I for all to authenticated using (public.is_admin()) with check (public.is_admin())', t);
  end loop;
end $$;

drop policy if exists publico_ler on public.plataformas_app;
create policy publico_ler on public.plataformas_app for select to anon, authenticated using (ativo);
drop policy if exists publico_ler on public.formas_instalacao;
create policy publico_ler on public.formas_instalacao for select to anon, authenticated using (ativo);
-- versoes_app: SEM leitura pública direta. O público só recebe as versões pelo
--   /api/publico/versoes, montado no servidor do painel sem criado_por,
--   publicado_por nem arquivo_chave. (O app atual não lê esta tabela.)
drop policy if exists publico_ler on public.versoes_app;
-- downloads_app: sem leitura pública; quem grava é o servidor do painel (chave secreta).

-- ---------------------------------------------------------------------
-- 6. Versão mínima por plataforma = a versão obrigatória mais recente que
--    já foi publicada E cujo código de build é MENOR OU IGUAL ao da versão
--    publicada agora. Assim, ao voltar da 1.3.0 (obrigatória) para a 1.2.0,
--    a mínima deixa de ser 1.3.0 e o app não trava os clientes.
--    Sem versão publicada na plataforma: não há mínima (null).
--    O campo antigo config_app.versao_minima continua valendo para o app atual.
-- ---------------------------------------------------------------------
create or replace function public.versao_minima_plataforma(p_plataforma text)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select v.versao
    from public.versoes_app v
   where v.plataforma = p_plataforma
     and v.obrigatoria
     and v.publicada_em is not null
     and v.status in ('publicada', 'arquivada')
     and v.codigo_build <= (select a.codigo_build from public.versoes_app a
                             where a.plataforma = p_plataforma and a.status = 'publicada')
   order by v.codigo_build desc
   limit 1;
$$;
grant execute on function public.versao_minima_plataforma(text) to anon, authenticated;

-- ---------------------------------------------------------------------
-- 7. RPCs do painel
-- ---------------------------------------------------------------------
-- Publica (ou volta para) uma versão: a publicada atual vira arquivada.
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

create or replace function public.admin_arquivar_versao(p_versao_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v public.versoes_app%rowtype;
begin
  perform public.exigir_admin();
  update public.versoes_app set status = 'arquivada' where id = p_versao_id returning * into v;
  if not found then
    raise exception 'Versão não encontrada.' using errcode = 'P0002';
  end if;
  return jsonb_build_object('plataforma', v.plataforma, 'versao', v.versao);
end;
$$;

revoke all on function public.admin_publicar_versao(uuid) from public, anon;
revoke all on function public.admin_arquivar_versao(uuid) from public, anon;
grant execute on function public.admin_publicar_versao(uuid) to authenticated;
grant execute on function public.admin_arquivar_versao(uuid) to authenticated;

-- Tempo real para o painel e (no futuro) para o app.
do $$
declare t text;
begin
  foreach t in array array['plataformas_app', 'versoes_app', 'formas_instalacao'] loop
    begin
      execute format('alter publication supabase_realtime add table public.%I', t);
    exception when duplicate_object then null;
    end;
  end loop;
end $$;
