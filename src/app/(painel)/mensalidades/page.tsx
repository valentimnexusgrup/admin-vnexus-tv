import { criarClienteServidor } from "@/lib/supabase/server";
import { carregarConfig, carregarPlanos, carregarUsuarios, cfgInt, liberados } from "@/lib/dados";
import { brl, diaISO, fmtD, hojeISO, uStatus } from "@/lib/formato";
import { Icone } from "@/components/icones";
import { Avatar } from "@/components/painel/comuns";
import { BotaoPagamento, LinhaUsuario } from "@/components/painel/botoes";

/** Quantos pagamentos o histórico mostra (os mais recentes). */
const LIMITE_HISTORICO = 100;
const FORMA: Record<string, string> = { pix: "Pix", dinheiro: "Dinheiro", cartao: "Cartão" };

export default async function PaginaMensalidades() {
  const sb = await criarClienteServidor();
  const hoje = hojeISO();
  const inicioMes = new Date(Date.parse(hoje.slice(0, 7) + "-01T00:00:00-03:00")).toISOString();
  // Prompt 17: tudo em paralelo.
  const [todos, planos, cfg, { data: pags }, { data: doMes }] = await Promise.all([
    carregarUsuarios(),
    carregarPlanos(),
    carregarConfig(),
    sb
      .from("pagamentos")
      .select("id, valor, forma, pago_em, periodo_ate, usuario_snapshot, nome_snapshot, perfis!pagamentos_usuario_id_fkey(usuario, nome)")
      .order("pago_em", { ascending: false })
      .limit(LIMITE_HISTORICO),
    sb.from("pagamentos").select("valor").gte("pago_em", inicioMes),
  ]);

  const aviso = cfgInt(cfg, "dias_aviso_vencimento", 3);
  const preco = new Map(planos.map((p) => [p.id, p.preco]));
  const lib = liberados(todos).map((u) => ({ u, st: uStatus(u, aviso, hoje)[0] }));
  const somaPlanos = (k: string) =>
    lib.filter((x) => x.st === k).reduce((a, x) => a + (x.u.plano_id ? (preco.get(x.u.plano_id) ?? 0) : 0), 0);
  const recebido = (doMes ?? []).reduce((a, p) => a + Number(p.valor), 0);

  return (
    <>
      <div className="kpis k3">
        <div className="kpi">
          <span>Recebido no mês</span>
          <b>{brl(recebido)}</b>
          <em>{doMes?.length ?? 0} pagamentos</em>
        </div>
        <div className="kpi">
          <span>A receber (vencendo)</span>
          <b className="am-t">{brl(somaPlanos("vencendo"))}</b>
          <em>próximos dias</em>
        </div>
        <div className="kpi">
          <span>Em atraso</span>
          <b className="rd-t">{brl(somaPlanos("vencido"))}</b>
          <em>usuários vencidos</em>
        </div>
      </div>

      <div className="atool">
        <b style={{ fontSize: 15 }}>Histórico de pagamentos</b>
        <span className="sp" />
        <BotaoPagamento className="abtn pri">
          <Icone nome="plus" s />
          Registrar pagamento
        </BotaoPagamento>
      </div>

      <div className="acard np">
        <table className="atable">
          <thead>
            <tr>
              <th>Data</th>
              <th>Usuário</th>
              <th>Forma</th>
              <th>Valor</th>
              <th>Novo vencimento</th>
            </tr>
          </thead>
          <tbody>
            {(pags ?? []).length ? (
              (pags ?? []).map((p) => {
                // Conta excluída: o pagamento fica no histórico com o nome guardado e não abre a ficha.
                const excluido = !p.perfis;
                const u = p.perfis ?? { usuario: p.usuario_snapshot ?? "", nome: p.nome_snapshot ?? "" };
                const celulas = (
                  <>
                    <td>{fmtD(diaISO(p.pago_em))}</td>
                    <td>
                      <div className="ucell">
                        <Avatar usuario={u.usuario} nome={u.nome} tam={28} />
                        <b>
                          @{u.usuario}
                          {excluido && " (excluído)"}
                        </b>
                      </div>
                    </td>
                    <td>
                      <span className="ltag">{FORMA[p.forma] ?? p.forma}</span>
                    </td>
                    <td>
                      <b>{brl(Number(p.valor))}</b>
                    </td>
                    <td>{fmtD(p.periodo_ate)}</td>
                  </>
                );
                return excluido ? (
                  <tr key={p.id} style={{ cursor: "default" }}>
                    {celulas}
                  </tr>
                ) : (
                  <LinhaUsuario key={p.id} usuario={u.usuario}>
                    {celulas}
                  </LinhaUsuario>
                );
              })
            ) : (
              <tr>
                <td colSpan={5} className="aempty">
                  Sem pagamentos registrados.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
