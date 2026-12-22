import { criarClienteServidor } from "@/lib/supabase/server";
import { carregarConfig, carregarPlanos, carregarUsuarios, cfgInt, liberados } from "@/lib/dados";
import { hojeISO, NOME_TIPO_LISTA, uStatus } from "@/lib/formato";
import { TabelaUsuarios, type LinhaTabela } from "./tabela-usuarios";

export default async function PaginaUsuarios() {
  const sb = await criarClienteServidor();
  const [todos, planos, cfg, { data: listas }] = await Promise.all([
    carregarUsuarios(),
    carregarPlanos(),
    carregarConfig(),
    sb.from("listas").select("usuario_id, tipo").eq("origem", "admin").eq("ativo", true),
  ]);
  const tipoLista = new Map((listas ?? []).map((l) => [l.usuario_id, NOME_TIPO_LISTA[l.tipo] ?? l.tipo]));

  const hoje = hojeISO();
  const aviso = cfgInt(cfg, "dias_aviso_vencimento", 3);
  const telasPadrao = cfgInt(cfg, "telas_padrao", 1);

  const linhas: LinhaTabela[] = liberados(todos).map((u) => ({
    id: u.id,
    usuario: u.usuario,
    nome: u.nome,
    whatsapp: u.whatsapp,
    plano: u.plano_nome ?? "—",
    vencimento: u.vencimento,
    st: uStatus(u, aviso, hoje),
    telas: `${u.aparelhos_ativos} / ${u.telas_simultaneas ?? telasPadrao}`,
    lista: tipoLista.get(u.id) ?? null,
  }));

  return (
    <TabelaUsuarios
      linhas={linhas}
      planos={planos.filter((p) => p.ativo).map((p) => ({ id: p.id, nome: p.nome, preco: p.preco, dias: p.dias }))}
    />
  );
}
