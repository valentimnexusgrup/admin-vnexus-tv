import { criarClienteServidor } from "@/lib/supabase/server";
import { carregarUsuarios, liberados } from "@/lib/dados";
import { fmtD } from "@/lib/formato";
import { FormAviso } from "./form-aviso";

const PUBLICO: Record<string, string> = { todos: "Todos", vencendo: "Vencendo" };

export default async function PaginaAvisos() {
  const sb = await criarClienteServidor();
  const [todos, { data: avisos }] = await Promise.all([
    carregarUsuarios(),
    sb
      .from("avisos")
      .select("id, titulo, mensagem, tipo, publico, criado_em, perfis!avisos_usuario_id_fkey(usuario)")
      .order("criado_em", { ascending: false })
      .limit(50),
  ]);

  return (
    <div className="agrid g2">
      <FormAviso usuarios={liberados(todos).map((u) => ({ id: u.id, usuario: u.usuario, nome: u.nome }))} />
      <div className="acard">
        <div className="ach">
          <b>Avisos publicados</b>
        </div>
        {(avisos ?? []).length ? (
          (avisos ?? []).map((n) => (
            <div className="notice-item" key={n.id}>
              <div className="ni-t">
                <b>{n.titulo}</b>
                <span className={`pill ${n.tipo === "urgente" ? "vencido" : "ativo"}`}>{n.tipo}</span>
              </div>
              <p>{n.mensagem}</p>
              <span>
                {PUBLICO[n.publico] ?? "@" + (n.perfis?.usuario ?? "")} · {fmtD(n.criado_em)}
              </span>
            </div>
          ))
        ) : (
          <div className="aempty">Nenhum aviso publicado.</div>
        )}
      </div>
    </div>
  );
}
