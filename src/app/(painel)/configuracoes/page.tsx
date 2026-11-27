import { exigirAdmin } from "@/lib/auth";
import { criarClienteServidor } from "@/lib/supabase/server";
import { carregarConfig } from "@/lib/dados";
import { FormConfig } from "./form-config";

export default async function PaginaConfig() {
  const [eu, cfg] = await Promise.all([exigirAdmin(), carregarConfig()]);
  const sb = await criarClienteServidor();
  const { data: admins } = await sb.from("perfis").select("id, usuario").eq("papel", "admin").order("criado_em");
  const outros = (admins ?? []).filter((a) => a.id !== eu.id).map((a) => "@" + a.usuario);
  return <FormConfig cfg={cfg} administradores={["Você · admin principal", ...outros].join(", ")} />;
}
