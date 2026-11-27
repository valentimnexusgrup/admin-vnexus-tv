import { exigirAdmin } from "@/lib/auth";
import { criarClienteServidor } from "@/lib/supabase/server";
import { MenuLateral } from "@/components/painel/menu-lateral";
import { Cabecalho } from "@/components/painel/cabecalho";
import { ProvedorToast } from "@/components/painel/toast";
import { TempoReal } from "@/components/painel/tempo-real";
import { ProvedorModalPagamento } from "@/components/painel/modal-pagamento";
import { carregarPlanos, carregarUsuarios, liberados } from "@/lib/dados";

function dataPorExtenso() {
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(new Date());
}

export default async function LayoutPainel({ children }: LayoutProps<"/">) {
  const admin = await exigirAdmin();
  const sb = await criarClienteServidor();

  const [todos, planos, manut] = await Promise.all([
    carregarUsuarios(),
    carregarPlanos(),
    sb.from("config_app").select("valor").eq("chave", "manutencao").maybeSingle(),
  ]);
  const lib = liberados(todos);
  const nPend = todos.filter((u) => u.status === "pendente").length;

  return (
    <div className="adm">
      <ProvedorToast>
        <ProvedorModalPagamento
          usuarios={lib.map((u) => ({ id: u.id, usuario: u.usuario, nome: u.nome, plano_id: u.plano_id }))}
          planos={planos.filter((p) => p.ativo).map((p) => ({ id: p.id, nome: p.nome, preco: p.preco }))}
        >
        <TempoReal />
        <div className="abody">
          <MenuLateral usuarios={lib.length} pendentes={nPend} admin={admin} />
          <main className="amain">
            <Cabecalho
              dataExtenso={dataPorExtenso()}
              manutencao={manut.data?.valor === "true"}
              pendentes={nPend}
              urlApp={process.env.NEXT_PUBLIC_URL_APP ?? ""}
            />
            <div className="acontent" id="acontent">
              {children}
            </div>
          </main>
        </div>
        </ProvedorModalPagamento>
      </ProvedorToast>
    </div>
  );
}
