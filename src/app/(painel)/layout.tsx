import { exigirAdmin } from "@/lib/auth";
import { MenuLateral } from "@/components/painel/menu-lateral";
import { Cabecalho } from "@/components/painel/cabecalho";
import { ProvedorToast } from "@/components/painel/toast";
import { TempoReal } from "@/components/painel/tempo-real";
import { ProvedorModalPagamento } from "@/components/painel/modal-pagamento";
import { carregarConfig, carregarPlanos, carregarUsuarios, cfgInt, contarSugestoesNaoLidas, liberados } from "@/lib/dados";
import { FichaUsuario } from "@/components/painel/ficha-usuario";
import { Suspense } from "react";
import { CascaPainel } from "@/components/painel/casca";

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

  const [todos, planos, cfg, nSugestoes] = await Promise.all([
    carregarUsuarios(),
    carregarPlanos(),
    carregarConfig(),
    contarSugestoesNaoLidas(),
  ]);
  const lib = liberados(todos);
  const nPend = todos.filter((u) => u.status === "pendente").length;

  return (
    <CascaPainel>
      <ProvedorToast>
        <ProvedorModalPagamento
          usuarios={lib.map((u) => ({ id: u.id, usuario: u.usuario, nome: u.nome, plano_id: u.plano_id }))}
          planos={planos.filter((p) => p.ativo).map((p) => ({ id: p.id, nome: p.nome, preco: p.preco }))}
        >
        <TempoReal />
        <div className="abody">
          <MenuLateral usuarios={lib.length} pendentes={nPend} sugestoes={nSugestoes} admin={admin} />
          <main className="amain">
            <Cabecalho
              dataExtenso={dataPorExtenso()}
              manutencao={cfg.manutencao === "true"}
              pendentes={nPend}
              urlApp={process.env.NEXT_PUBLIC_URL_APP ?? ""}
            />
            <div className="acontent" id="acontent">
              {children}
            </div>
          </main>
          <Suspense>
            <FichaUsuario diasAviso={cfgInt(cfg, "dias_aviso_vencimento", 3)} />
          </Suspense>
        </div>
        </ProvedorModalPagamento>
      </ProvedorToast>
    </CascaPainel>
  );
}
