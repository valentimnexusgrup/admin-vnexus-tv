-- =====================================================================
-- VNEXUS TV — Conteúdo do site público editado pelo painel
-- Função nova pedida e aprovada pelo Eliel em 09/12/2026 (não existe no protótipo).
-- Só acrescenta: nada do que o app usa hoje é alterado.
-- O WhatsApp NÃO tem coluna aqui: o site usa o config_app.whatsapp_suporte (o mesmo do app).
-- Leitura pública só pela rota /api/publico/site (chave secreta, no servidor).
-- =====================================================================

-- 1. Textos da página, Termos, Privacidade, mensagem do WhatsApp e código do Downloader (uma linha só)
create table if not exists public.site_conteudo (
  id                         int primary key default 1 check (id = 1),
  textos                     jsonb not null,
  termos                     text not null default '',
  privacidade                text not null default '',
  termos_atualizado_em       timestamptz not null default now(),
  privacidade_atualizado_em  timestamptz not null default now(),
  whatsapp_mensagem          text not null default '',
  downloader_codigo          text check (downloader_codigo is null or downloader_codigo ~ '^[0-9]{1,12}$'),
  atualizado_em              timestamptz not null default now(),
  atualizado_por             uuid references public.perfis (id) on delete set null
);

-- 2. Perguntas frequentes
create table if not exists public.site_faq (
  id             uuid primary key default gen_random_uuid(),
  pergunta       text not null,
  resposta       text not null,
  ordem          int not null default 0,
  ativo          boolean not null default true,
  atualizado_em  timestamptz not null default now()
);
create index if not exists site_faq_ordem on public.site_faq (ordem);

-- 3. Cartões de aparelho (sempre os 9 do site)
create table if not exists public.site_aparelhos (
  chave          text primary key
                   check (chave in ('androidtv', 'tvbox', 'fire', 'firenew', 'lg', 'samsung', 'android', 'iphone', 'pc')),
  nome           text not null,
  subtitulo      text not null default '',
  aviso          text,
  passos         jsonb not null default '[]'::jsonb check (jsonb_typeof(passos) = 'array'),
  video_youtube  text check (video_youtube is null or video_youtube ~ '^[A-Za-z0-9_-]{11}$'),
  capitulos      jsonb not null default '[]'::jsonb check (jsonb_typeof(capitulos) = 'array'),
  atualizado_em  timestamptz not null default now()
);

-- 4. RLS: só admin lê e grava. Sem política anônima (igual a versoes_app).
alter table public.site_conteudo  enable row level security;
alter table public.site_faq       enable row level security;
alter table public.site_aparelhos enable row level security;
do $$
declare t text;
begin
  foreach t in array array['site_conteudo', 'site_faq', 'site_aparelhos'] loop
    execute format('drop policy if exists admin_tudo on public.%I', t);
    execute format('create policy admin_tudo on public.%I for all to authenticated using (public.is_admin()) with check (public.is_admin())', t);
  end loop;
end $$;

-- 5. Salvar a lista de perguntas de uma vez (apaga as que saíram, grava o resto na ordem recebida)
create or replace function public.admin_salvar_site_faq(p_itens jsonb)
returns void
language plpgsql
security invoker
set search_path = public
as $$
begin
  if not public.is_admin() then raise exception 'Somente administradores.'; end if;
  delete from public.site_faq
   where id not in (
     select (e->>'id')::uuid from jsonb_array_elements(p_itens) e where coalesce(e->>'id', '') <> ''
   );
  insert into public.site_faq (id, pergunta, resposta, ordem, ativo, atualizado_em)
  select coalesce(nullif(e->>'id', '')::uuid, gen_random_uuid()), e->>'pergunta', e->>'resposta',
         (o - 1)::int, coalesce((e->>'ativo')::boolean, true), now()
    from jsonb_array_elements(p_itens) with ordinality as x(e, o)
  on conflict (id) do update
     set pergunta = excluded.pergunta, resposta = excluded.resposta, ordem = excluded.ordem,
         ativo = excluded.ativo,
         atualizado_em = case
           when (site_faq.pergunta, site_faq.resposta, site_faq.ordem, site_faq.ativo)
                is distinct from (excluded.pergunta, excluded.resposta, excluded.ordem, excluded.ativo)
           then now() else site_faq.atualizado_em end;
end;
$$;
revoke all on function public.admin_salvar_site_faq(jsonb) from public, anon;
grant execute on function public.admin_salvar_site_faq(jsonb) to authenticated;

-- 6. Textos iniciais = protótipo (domínio novo, <b> → **). Só grava se ainda não existir.
insert into public.site_conteudo (id, textos, termos, privacidade, whatsapp_mensagem, downloader_codigo)
values (1, '{"secoes":{"topo":{"selo":"Reprodutor de listas IPTV","titulo":"Sua lista IPTV,","titulo_destaque":"em todas as telas.","texto":"TV Box, Fire Stick, Android TV, celular e Smart TV. Guia de programação, filmes e séries organizados e um player rápido. Você traz a sua lista, o VNEXUS TV faz o resto.","botao_principal":"Baixar agora","botao_secundario":"Fale com a gente","selos":["Xtream Codes, M3U e MAC","Guia EPG","Multi-tela"]},"downloads":{"titulo":"Escolha o seu aparelho","texto":"Cada aparelho tem seu jeito de instalar. Selecione o seu e siga o passo a passo.","aviso":"Baixe somente por este site ou pelas lojas oficiais."},"como_funciona":{"titulo":"Três passos e pronto","passos":[{"icone":"⬇","titulo":"Baixe o app","texto":"No seu aparelho, pelo site ou pela loja oficial."},{"icone":"👤","titulo":"Crie sua conta","texto":"Escolha um nome de usuário. Liberamos seu acesso rapidinho."},{"icone":"📺","titulo":"Adicione sua lista","texto":"Cole sua lista IPTV (ou receba a sua já configurada) e assista."}]},"recursos":[{"titulo":"Guia de programação","texto":"Grade completa estilo operadora."},{"titulo":"Filmes e séries","texto":"Capas, sinopses, temporadas e “continuar assistindo”."},{"titulo":"Multi-tela","texto":"Até 4 canais ao mesmo tempo."},{"titulo":"Velocidade","texto":"Assista filmes e séries de 0.5x a 2x."},{"titulo":"Controle parental","texto":"PIN para proteger categorias."},{"titulo":"Vários aparelhos","texto":"TV, TV Box, Fire Stick e celular."}],"planos":{"titulo":"Mensalidade do aplicativo","texto":"O plano é para usar o VNEXUS TV. A lista IPTV é contratada com o seu provedor.","beneficios":["Todos os recursos","Suporte pelo WhatsApp","Atualizações incluídas"],"botao":"Assinar pelo WhatsApp"},"duvidas":{"titulo":"Perguntas frequentes"},"chamada":{"titulo":"Ficou com dúvida? Chama a gente.","texto":"Atendimento pelo WhatsApp","botao":"Abrir WhatsApp"},"rodape":{"aviso_legal":"O VNEXUS TV é um reprodutor de mídia. Não fornece, hospeda ou comercializa canais, filmes, séries ou listas IPTV. Todo o conteúdo exibido vem das listas adicionadas pelo próprio usuário, que é responsável por ter direito de acesso a elas."}},"seo":{"titulo":"VNEXUS TV — Sua lista IPTV em todas as telas","descricao":"TV Box, Fire Stick, Android TV, celular e Smart TV. Guia de programação, filmes e séries organizados e um player rápido. Você traz a sua lista, o VNEXUS TV faz o resto."}}'::jsonb,
  '## 1. O que é o VNEXUS TV

O VNEXUS TV é um aplicativo reprodutor de mídia. Ele organiza e reproduz listas IPTV (Xtream Codes, M3U ou Portal MAC) que o próprio usuário adiciona. O VNEXUS TV não fornece, hospeda, vende nem distribui canais, filmes, séries ou listas IPTV.

## 2. Responsabilidade pelo conteúdo

Todo o conteúdo exibido no aplicativo vem das listas adicionadas pelo usuário ou contratadas por ele com o seu provedor. O usuário é o único responsável por ter direito de acesso a esse conteúdo e por respeitar as leis de direitos autorais. O VNEXUS TV não controla nem verifica o conteúdo das listas.

## 3. Conta de acesso

Para usar o aplicativo é preciso criar uma conta com um nome de usuário e aguardar a liberação.

A conta é pessoal. O número de aparelhos ao mesmo tempo depende do plano contratado.

Você pode ver e desconectar os aparelhos em Configurações → Minha conta.

## 4. Mensalidade do aplicativo

O uso do VNEXUS TV é cobrado por uma mensalidade do aplicativo, paga pelo nosso WhatsApp, com Pix. A mensalidade é só pelo uso do aplicativo; a lista IPTV é contratada à parte com o seu provedor. Quando o plano vence, o acesso ao aplicativo fica bloqueado até a renovação.

## 5. Uso permitido

É proibido usar o aplicativo para atividades ilegais, tentar burlar o controle de acesso, compartilhar a conta além do limite do plano ou redistribuir o aplicativo modificado. Contas que descumprirem estes termos podem ser bloqueadas.

## 6. Instalação

Baixe o VNEXUS TV somente por este site ou pelas lojas oficiais. Não nos responsabilizamos por versões obtidas em outros lugares.

## 7. Disponibilidade

Trabalhamos para manter o aplicativo funcionando, mas ele pode passar por manutenções, atualizações ou interrupções. A qualidade da reprodução depende da sua internet e do seu provedor de lista.

## 8. Alterações

Estes termos podem ser atualizados. A data da última atualização fica no topo desta página.

## 9. Contato

Dúvidas e suporte pelo nosso WhatsApp.',
  '## 1. Quais dados coletamos

**Nome de usuário** escolhido ao criar a conta.

**WhatsApp**, para liberação, cobrança da mensalidade e suporte.

**Aparelhos conectados** à conta (nome e tipo do aparelho) e a data do **último acesso**, para controlar o limite de telas do plano.

Não coletamos o conteúdo que você assiste. As listas IPTV que você adiciona ficam no seu aparelho; as listas enviadas pelo administrador ficam ligadas só à sua conta.

## 2. Para que usamos

Liberar e manter o seu acesso ao aplicativo.

Controlar o plano, o vencimento e o número de aparelhos.

Falar com você sobre a conta, a renovação e o suporte.

## 3. Onde os dados ficam

Os dados ficam guardados no Supabase, serviço de banco de dados usado pelo VNEXUS TV, com regras de acesso: cada usuário só vê os próprios dados.

## 4. Compartilhamento

Não vendemos nem compartilhamos seus dados com terceiros, exceto quando a lei exigir.

## 5. Seus direitos e exclusão

Você pode pedir a consulta, a correção ou a exclusão dos seus dados a qualquer momento pelo nosso WhatsApp. Ao excluir a conta, o acesso ao aplicativo é encerrado.

## 6. Alterações

Esta política pode ser atualizada. A data da última atualização fica no topo desta página.',
  'Olá! Vim pelo app VNEXUS TV.', null)
on conflict (id) do nothing;

insert into public.site_faq (pergunta, resposta, ordem)
select v.pergunta, v.resposta, v.ordem
  from (values
    ('O VNEXUS TV vem com canais ou filmes?', 'Não. O VNEXUS TV é um reprodutor: você usa a lista IPTV que já tem com o seu provedor (Xtream Codes, M3U ou Portal MAC). Não vendemos nem fornecemos conteúdo.', 0),
    ('Como começo a usar?', 'Baixe o app para o seu aparelho, crie sua conta com um nome de usuário e aguarde a liberação. Depois é só adicionar sua lista e assistir.', 1),
    ('Meu Fire Stick é compatível?', 'Os modelos com Fire OS (4K, 4K Max, Lite, 3ª geração, Cube) instalam pelo Downloader. Os modelos novos com Vega OS (4K Select e HD 2026) só instalam pela Amazon Appstore.', 2),
    ('Em quantos aparelhos posso usar?', 'Depende do plano. Você vê os aparelhos conectados em Configurações → Minha conta e pode desconectar quando quiser.', 3),
    ('Como pago e renovo a mensalidade?', 'Pelo nosso WhatsApp, com Pix. Assim que o pagamento é confirmado, o acesso é liberado na hora.', 4),
    ('É seguro instalar o APK?', 'Baixe apenas por este site oficial ou pelas lojas oficiais. O app é assinado e registrado como desenvolvedor verificado do Android.', 5)
  ) as v(pergunta, resposta, ordem)
 where not exists (select 1 from public.site_faq);

insert into public.site_aparelhos (chave, nome, subtitulo, aviso, passos, video_youtube, capitulos) values
  ('androidtv', 'Android TV / Google TV', 'TCL, Philips, Sony, Xiaomi, AOC e outras', null,
   '[{"titulo":"Pela loja (mais fácil)","texto":"Na TV, abra a Google Play, busque **VNEXUS TV** e toque em Instalar."},{"titulo":"Ou pelo APK: instale o Downloader","texto":"Na Google Play da TV, instale o app **Downloader**."},{"titulo":"Permita a instalação","texto":"Configurações → Preferências do dispositivo → Segurança → **Fontes desconhecidas** → ative para o Downloader."},{"titulo":"Digite o código","texto":"Abra o Downloader e digite o **código VNEXUS** mostrado ao lado."},{"titulo":"Instale e entre","texto":"Toque em Instalar, abra o VNEXUS TV e faça login com seu usuário."}]'::jsonb, null, '[]'::jsonb),
  ('tvbox', 'TV Box Android', 'Mi Box e TV Box com Android', null,
   '[{"titulo":"Abra o Downloader ou o navegador","texto":"Na TV Box, abra o **Downloader** (ou o navegador)."},{"titulo":"Digite o código ou o endereço","texto":"Use o **código VNEXUS** ou acesse **vnexustv.vnexustec.com.br/baixar/android**."},{"titulo":"Permita fontes desconhecidas","texto":"Quando pedir, autorize a instalação para esse app."},{"titulo":"Instale e entre","texto":"Abra o VNEXUS TV e faça login."},{"titulo":"Sem internet no navegador? Use pendrive","texto":"Baixe o APK no computador, copie para um pendrive e abra pelo gerenciador de arquivos da TV Box."}]'::jsonb, null, '[]'::jsonb),
  ('fire', 'Fire TV Stick', 'Fire OS: Stick 4K, 4K Max, Lite, 3ª geração, Cube', 'Seu Fire Stick tem **“Select”** no nome ou é o **HD de 2026**? Ele usa o sistema Vega e não instala APK. Veja a aba **Fire TV (novos)**.',
   '[{"titulo":"Instale o Downloader","texto":"Na tela inicial, pesquise **Downloader** e instale (é gratuito)."},{"titulo":"Ative as Opções do desenvolvedor","texto":"Configurações → Minha Fire TV → Sobre → clique **7 vezes** no nome do aparelho."},{"titulo":"Libere o Downloader","texto":"Minha Fire TV → Opções do desenvolvedor → **Instalar apps desconhecidos** → Downloader: Ativado."},{"titulo":"Digite o código","texto":"Abra o Downloader e digite o **código VNEXUS**."},{"titulo":"Instale e entre","texto":"Toque em Instalar, depois em Abrir, e faça login."}]'::jsonb, null, '[]'::jsonb),
  ('firenew', 'Fire TV (novos)', 'Stick 4K Select e Stick HD 2026 (Vega OS)', null,
   '[{"titulo":"Só pela loja da Amazon","texto":"Esses modelos **não permitem instalar APK**. O VNEXUS TV vai estar na **Amazon Appstore**."},{"titulo":"Pesquise na tela inicial","texto":"Quando disponível: busque **VNEXUS TV** e toque em Obter."},{"titulo":"Faça login","texto":"Abra o app e entre com seu usuário."}]'::jsonb, null, '[]'::jsonb),
  ('lg', 'Smart TV LG', 'webOS', null,
   '[{"titulo":"Abra a LG Content Store","texto":"No controle, aperte Home e abra a loja de apps da LG."},{"titulo":"Busque VNEXUS TV","texto":"Quando aprovado pela LG, o app aparece na busca."},{"titulo":"Instale e entre","texto":"Abra e faça login com seu usuário."}]'::jsonb, null, '[]'::jsonb),
  ('samsung', 'Smart TV Samsung', 'Tizen', null,
   '[{"titulo":"Em breve","texto":"A versão para Samsung depende de parceria com a Samsung para o Brasil."},{"titulo":"Enquanto isso","texto":"Use um TV Box ou Fire Stick ligado na TV, ou espelhe do celular."}]'::jsonb, null, '[]'::jsonb),
  ('android', 'Celular e tablet Android', 'Android 7 ou superior', null,
   '[{"titulo":"Pela loja","texto":"Abra a Google Play, busque **VNEXUS TV** e instale."},{"titulo":"Ou baixe o APK","texto":"Toque em **Baixar APK** nesta página."},{"titulo":"Autorize","texto":"Quando o Android pedir, permita instalar a partir do navegador."},{"titulo":"Entre","texto":"Abra o app e faça login."}]'::jsonb, null, '[]'::jsonb),
  ('iphone', 'iPhone e iPad', 'iOS', null,
   '[{"titulo":"Em breve na App Store","texto":"A versão para iPhone e iPad está nos planos."},{"titulo":"Quer ser avisado?","texto":"Fale com a gente no WhatsApp e avisamos no lançamento."}]'::jsonb, null, '[]'::jsonb),
  ('pc', 'Computador', 'Windows', null,
   '[{"titulo":"Em breve","texto":"Versão para Windows em desenvolvimento."},{"titulo":"Para gerenciar a conta","texto":"Use o celular ou fale com a gente no WhatsApp."}]'::jsonb, null, '[]'::jsonb)
on conflict (chave) do nothing;
