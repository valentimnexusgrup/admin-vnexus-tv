# Painel administrativo — VNEXUS TV

Painel web do administrador do aplicativo VNEXUS TV: aprova cadastros, controla mensalidades, envia listas, publica avisos, edita planos e configura o app. Tudo o que muda aqui chega ao app em tempo real pelo Supabase.

**Stack:** Next.js 16 (App Router) · TypeScript · Tailwind CSS 4 · Supabase (`@supabase/ssr`) · Vercel.

## Rodar no computador

Requisitos: Node.js 20 ou mais novo.

```bash
npm install
cp .env.example .env.local   # e preencha os valores
npm run dev                  # http://localhost:3000
```

Outros comandos:

| Comando | Para quê |
|---|---|
| `npm run build` | Build de produção |
| `npm run lint` | Verificação de código |
| `npm run tipos` | Regera `src/lib/supabase/tipos.ts` a partir do banco (precisa do Supabase CLI logado e do projeto ligado com `supabase link`) |

> Não rode `npm run build` com o `npm run dev` aberto na mesma pasta: o cache do modo dev pode ficar desatualizado. Se acontecer, pare o dev, apague a pasta `.next` e inicie de novo.

## Variáveis de ambiente

| Variável | Onde fica | O que é |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | navegador e servidor | URL do projeto Supabase |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | navegador e servidor | Chave publicável (as permissões vêm do RLS) |
| `SUPABASE_SECRET_KEY` | **só no servidor** | Chave secreta (service role). Usada só para criar contas (Novo usuário, Convidar administrador). Nunca use `NEXT_PUBLIC_` nela e nunca coloque no Git |
| `NEXT_PUBLIC_URL_APP` | navegador | Endereço do botão "Ver o app" |

## Acesso

- Entra quem tem `papel = 'admin'` em `perfis`, com o **mesmo usuário e senha do app**.
- Verificação em duas etapas (app autenticador) obrigatória, cadastrada no primeiro acesso. Pode ser desligada em Configurações do app → Segurança do painel.

## Banco de dados

O painel usa o mesmo Supabase do app. As migrations ficam em `supabase/migrations/`:

- `20261126000000_schema_inicial.sql` e `20261126120000_rpcs_painel_admin.sql` — vieram do app (já aplicadas).
- `20261127120000_painel_admin_lacunas.sql` — acréscimos para o painel (já aplicada).

Para aplicar uma migration nova: `supabase link --project-ref <ref>` e depois `supabase db push`.

## Deploy na Vercel

1. Crie um repositório no GitHub e envie este projeto (`git push`).
2. Na Vercel: **Add New → Project**, importe o repositório (framework detectado: Next.js).
3. Em **Settings → Environment Variables**, cadastre as 4 variáveis acima (marque `SUPABASE_SECRET_KEY` só para o ambiente de servidor; ela não começa com `NEXT_PUBLIC_`).
4. **Deploy.** Depois, se quiser um domínio próprio (ex.: `admin.vnexustv.com.br`), adicione em **Settings → Domains**.

Pelo terminal, a alternativa é `npx vercel` (login) → `npx vercel env add …` → `npx vercel --prod`.

## Estrutura

```
src/
  app/
    login/            tela de login (usuário + senha + 2 etapas)
    (painel)/         telas do painel (layout com menu, cabeçalho, ficha e tempo real)
      page.tsx        Visão geral
      usuarios/ cadastros/ mensalidades/ listas/ avisos/ planos/ configuracoes/
      acoes*.ts       Server Actions (sempre conferem admin + 2 etapas)
  components/painel/  menu, cabeçalho, toast, ficha do usuário, modais, tempo real
  lib/                supabase (clientes e tipos), formato (regras de status), dados, auth
  proxy.ts            renova a sessão e manda para /login quem não está logado
supabase/migrations/  SQL do banco
```
