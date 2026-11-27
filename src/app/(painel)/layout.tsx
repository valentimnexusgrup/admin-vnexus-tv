import { exigirAdmin } from "@/lib/auth";
import { criarClienteServidor } from "@/lib/supabase/server";
import { MenuLateral } from "@/components/painel/menu-lateral";
import { Cabecalho } from "@/components/painel/cabecalho";
import { ProvedorToast } from "@/components/painel/toast";
import { TempoReal } from "@/components/painel/tempo-real";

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

  const [usuarios, pendentes, manut] = await Promise.all([
    sb.from("perfis").select("id", { count: "exact", head: true }).eq("papel", "usuario").in("status", ["ativo", "bloqueado"]),
    sb.from("perfis").select("id", { count: "exact", head: true }).eq("status", "pendente"),
    sb.from("config_app").select("valor").eq("chave", "manutencao").maybeSingle(),
  ]);
  const nPend = pendentes.count ?? 0;

  return (
    <div className="adm">
      <ProvedorToast>
        <TempoReal />
        <div className="abody">
          <MenuLateral usuarios={usuarios.count ?? 0} pendentes={nPend} admin={admin} />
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
      </ProvedorToast>
    </div>
  );
}
