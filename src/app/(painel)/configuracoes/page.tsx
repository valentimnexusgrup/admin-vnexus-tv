import { exigirAdmin } from "@/lib/auth";
import { criarClienteServidor } from "@/lib/supabase/server";
import { carregarConfig } from "@/lib/dados";
import { chaveConfere } from "@/lib/lista-da-conta";
import { FormConfig } from "./form-config";

export default async function PaginaConfig() {
  const sb = await criarClienteServidor();
  const [eu, cfg, { data: admins }, { data: cifradas, error }] = await Promise.all([
    exigirAdmin(),
    carregarConfig(),
    sb.from("perfis").select("id, usuario").eq("papel", "admin").order("criado_em"),
    sb.from("listas").select("credenciais_cifradas").not("credenciais_cifradas", "is", null).limit(20),
  ]);
  const chaveListas = error ? "não foi possível conferir agora" : chaveConfere((cifradas ?? []).map((l) => l.credenciais_cifradas!));
  const outros = (admins ?? []).filter((a) => a.id !== eu.id).map((a) => "@" + a.usuario);
  return <FormConfig cfg={cfg} administradores={["Você · admin principal", ...outros].join(", ")} chaveListas={chaveListas} />;
}
