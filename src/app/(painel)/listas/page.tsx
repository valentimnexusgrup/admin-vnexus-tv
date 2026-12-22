import { criarClienteServidor } from "@/lib/supabase/server";
import { carregarUsuarios, liberados } from "@/lib/dados";
import { difDias, diaISO, hojeISO, NOME_TIPO_LISTA } from "@/lib/formato";
import { FormLista, TabelaListas } from "./componentes";

export default async function PaginaListas({ searchParams }: PageProps<"/listas">) {
  const { para: u } = await searchParams;
  const sb = await criarClienteServidor();
  const [todos, { data: listas }] = await Promise.all([
    carregarUsuarios(),
    sb
      .from("listas")
      .select("usuario_id, tipo, atualizado_em, perfis!listas_usuario_id_fkey(usuario, nome)")
      .eq("origem", "admin")
      .eq("ativo", true)
      .order("atualizado_em", { ascending: false }),
  ]);

  const lib = liberados(todos);
  const hoje = hojeISO();
  const quando = (ts: string) => {
    const d = difDias(diaISO(ts), hoje);
    return d <= 0 ? "hoje" : `há ${d} ${d === 1 ? "dia" : "dias"}`;
  };
  const inicial = lib.find((x) => x.usuario === u)?.id ?? lib[0]?.id ?? "";

  return (
    <div className="agrid g2">
      <FormLista key={inicial} usuarios={lib.map((x) => ({ id: x.id, usuario: x.usuario, nome: x.nome }))} inicial={inicial} />
      <TabelaListas
        linhas={(listas ?? []).map((l) => ({
          usuarioId: l.usuario_id,
          usuario: l.perfis?.usuario ?? "",
          nome: l.perfis?.nome ?? "",
          tipo: NOME_TIPO_LISTA[l.tipo] ?? l.tipo,
          atualizada: quando(l.atualizado_em),
        }))}
      />
    </div>
  );
}
