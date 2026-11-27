import { carregarPlanos, carregarUsuarios, liberados } from "@/lib/dados";
import { CartoesPlanos } from "./cartoes";

export default async function PaginaPlanos() {
  const [planos, todos] = await Promise.all([carregarPlanos(), carregarUsuarios()]);
  const lib = liberados(todos);
  return (
    <>
      <p className="adesc">Planos de mensalidade do aplicativo. Você define os valores aqui no painel.</p>
      <CartoesPlanos
        planos={planos.map((p) => ({
          id: p.id,
          nome: p.nome,
          preco: p.preco,
          dias: p.dias,
          telas: p.telas_simultaneas,
          ativo: p.ativo,
          usuarios: lib.filter((u) => u.plano_id === p.id).length,
        }))}
      />
    </>
  );
}
