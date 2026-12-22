// Prompt 17 — script único: grava a forma cifrada das listas do admin que já existem,
// na mesma linha, sem mudar id nem atualizado_em. Mostra só contagens.
// Rodar: npx tsx --conditions=react-server --env-file=.env.local scripts/cifrar-listas-existentes.mts
import { isDeepStrictEqual } from "node:util";
import { createClient } from "@supabase/supabase-js";
import { CIFRA_VERSAO, cifrar, dadosDoTextoAberto, decifrar } from "../src/lib/cifra-listas";

const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });
const cont = { lidas: 0, cifradas: 0, erros: 0, conferidas: 0, data_mudou: 0 };

const { data: linhas, error } = await sb
  .from("listas")
  .select("id, tipo, url_servidor, login, senha, epg_url, atualizado_em")
  .eq("origem", "admin").eq("ativo", true).is("credenciais_cifradas", null);
if (error) { console.log("erro ao ler as listas"); process.exit(1); }

for (const l of linhas ?? []) {
  cont.lidas++;
  const dados = dadosDoTextoAberto(l);
  if (!dados) { cont.erros++; continue; }
  const { data: ok, error: e } = await sb.rpc("admin_cifrar_lista_existente", { p_id: l.id, p_cifrado: cifrar(dados), p_cifra_versao: CIFRA_VERSAO });
  if (e || !ok) { cont.erros++; continue; }
  cont.cifradas++;
  const { data: depois } = await sb.from("listas").select("credenciais_cifradas, atualizado_em").eq("id", l.id).single();
  try {
    if (depois && isDeepStrictEqual(decifrar(depois.credenciais_cifradas!), dados)) cont.conferidas++;
  } catch { /* conta como não conferida */ }
  if (depois?.atualizado_em !== l.atualizado_em) cont.data_mudou++;
}
console.log(cont);
