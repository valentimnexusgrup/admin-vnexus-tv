import { exigirAdmin } from "@/lib/auth";
import { criarClienteServidor } from "@/lib/supabase/server";
import { lerSite } from "@/lib/site-dados";
import { TelaSite } from "./componentes";

/** Site público (função nova pedida pelo Eliel em 09/12/2026; não existe no protótipo). */
export default async function PaginaSite() {
  await exigirAdmin();
  const sb = await criarClienteServidor();
  const dados = await lerSite(sb);
  return <TelaSite {...dados} />;
}
