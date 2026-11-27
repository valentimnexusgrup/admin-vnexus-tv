import { carregarPlanos, carregarUsuarios } from "@/lib/dados";
import { CartaoPendente } from "./cartao-pendente";

export default async function PaginaCadastros() {
  const [todos, planos] = await Promise.all([carregarUsuarios(), carregarPlanos()]);
  const pend = todos.filter((u) => u.status === "pendente");
  const ativos = planos.filter((p) => p.ativo).map((p) => ({ id: p.id, nome: p.nome, dias: p.dias, preco: p.preco }));

  return (
    <>
      <p className="adesc">
        Pessoas que criaram conta no app e aguardam sua liberação. Ao aprovar, escolha o plano: o vencimento é calculado e o
        app da pessoa libera na hora.
      </p>
      <div className="pend-grid">
        {pend.length ? (
          pend.map((p) => (
            <CartaoPendente
              key={p.id}
              id={p.id}
              usuario={p.usuario}
              nome={p.nome}
              whatsapp={p.whatsapp}
              criadoEm={p.criado_em}
              planos={ativos}
            />
          ))
        ) : (
          <div className="acard aempty">Nenhum cadastro pendente. 🎉</div>
        )}
      </div>
    </>
  );
}
