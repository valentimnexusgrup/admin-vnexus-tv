-- Prompt 13 (pedido nº 7, OK do Eliel em 17/12/2026): plataforma Windows (instalador .exe).
-- Só acrescenta: nada é renomeado nem apagado. Sem versão publicada, a rota pública
-- responde "disponivel": false e o site continua escondendo o cartão "Computador".
--
-- Conferido antes no banco:
--   * a única lista fixa de plataformas de versão é a restrição plataformas_app_plataforma_check
--     (versoes_app, formas_instalacao e downloads_app usam chave estrangeira para plataformas_app;
--     nenhuma função tem a lista);
--   * aparelhos_plataforma_check e registrar_aparelho já aceitam 'windows' (não mudam);
--   * falhas_reproducao.plataforma é texto livre de até 20 caracteres (não muda).


alter table public.plataformas_app drop constraint plataformas_app_plataforma_check;
alter table public.plataformas_app add constraint plataformas_app_plataforma_check
  check (plataforma = any (array['android', 'firetv', 'webos', 'tizen', 'ios', 'windows']));

insert into public.plataformas_app (plataforma, nome, forma_principal, ativo, ordem)
values ('windows', 'Computador (Windows)', 'arquivo', true, 6)
on conflict (plataforma) do nothing;

insert into public.formas_instalacao (plataforma, tipo, rotulo, ativo, ordem)
select v.plataforma, v.tipo, v.rotulo, v.ativo, v.ordem
from (values
  ('windows', 'arquivo', 'Instalador .exe', true, 1),
  ('windows', 'link_externo', 'Link externo', false, 2)
) as v(plataforma, tipo, rotulo, ativo, ordem)
where not exists (
  select 1 from public.formas_instalacao f where f.plataforma = v.plataforma and f.tipo = v.tipo
);

