import { criarClienteServidor } from "@/lib/supabase/server";
import { carregarAdmins, carregarUsuarios, liberados } from "@/lib/dados";
import { difDias, diaISO, hojeISO, NOME_TIPO_LISTA } from "@/lib/formato";
import { FormLista, TabelaListas } from "./componentes";

export default async function PaginaListas({ searchParams }: PageProps<"/listas">) {
  const { para: u } = await searchParams;
  const sb = await criarClienteServidor();
  const [todos, admins, { data: listas }, { data: pedidos }] = await Promise.all([
    carregarUsuarios(),
    carregarAdmins(),
    sb
      .from("listas")
      // Prompt 17: também as listas cadastradas pelo cliente (só nome, tipo, @usuario e data).
      .select("usuario_id, nome, tipo, origem, atualizado_em, perfis!listas_usuario_id_fkey(usuario, nome)")
      .eq("ativo", true)
      .order("atualizado_em", { ascending: false }),
    sb.from("pedidos_remocao_lista").select("usuario_id").is("resolvido_em", null),
  ]);
  const comPedido = new Set((pedidos ?? []).map((p) => p.usuario_id));

  const lib = liberados(todos);
  const hoje = hojeISO();
  const quando = (ts: string) => {
    const d = difDias(diaISO(ts), hoje);
    return d <= 0 ? "hoje" : `há ${d} ${d === 1 ? "dia" : "dias"}`;
  };
  // Prompt 22: a conta de administrador também pode receber lista (fica no fim da escolha).
  const destinos = [...lib, ...admins].map((x) => ({ id: x.id, usuario: x.usuario, nome: x.nome }));
  const inicial = destinos.find((x) => x.usuario === u)?.id ?? destinos[0]?.id ?? "";

  return (
    <div className="agrid g2">
      <FormLista key={inicial} usuarios={destinos} inicial={inicial} />
      <TabelaListas
        linhas={(listas ?? []).map((l) => ({
          usuarioId: l.usuario_id,
          usuario: l.perfis?.usuario ?? "",
          nome: l.perfis?.nome ?? "",
          tipo: NOME_TIPO_LISTA[l.tipo] ?? l.tipo,
          atualizada: quando(l.atualizado_em),
          doCliente: l.origem === "usuario",
          nomeLista: l.nome,
          remocaoPedida: l.origem === "admin" && comPedido.has(l.usuario_id),
        }))}
      />
    </div>
  );
}
