import Link from "next/link";
import { criarClienteServidor } from "@/lib/supabase/server";
import { carregarConfig, carregarPlanos, carregarUsuarios, cfgInt, liberados } from "@/lib/dados";
import { brl, diaISO, fmtD, FUSO, haMs, hojeISO, NOME_PLATAFORMA, uStatus } from "@/lib/formato";
import { Avatar, Pilula } from "@/components/painel/comuns";
import { BotaoAprovar, BotaoPagamento, BotaoWhatsApp, LinhaUsuario } from "@/components/painel/botoes";

/** Aparelho conta como "assistindo agora" se o app marcou e deu sinal nos últimos 10 min. */
const JANELA_AO_VIVO_MS = 10 * 60 * 1000;
/** Plataformas sempre mostradas no "Agora no app" (as do protótipo). */
const PLATAFORMAS_FIXAS = ["android_tv", "celular", "tv_box", "webos"];

export default async function VisaoGeral() {
  const sb = await criarClienteServidor();
  const hoje = hojeISO();

  // Últimos 6 meses (mês atual incluído), no fuso de Brasília.
  const [ano, mes] = hoje.split("-").map(Number);
  const meses = Array.from({ length: 6 }, (_, k) => {
    const d = new Date(Date.UTC(ano, mes - 1 - 5 + k, 1, 12));
    return d.toISOString().slice(0, 7);
  });
  const desde = new Date(Date.parse(meses[0] + "-01T00:00:00-03:00")).toISOString();

  // Prompt 17: tudo em paralelo (antes os pagamentos esperavam a lista de usuários).
  const [todos, planos, cfg, { data: pags }, { data: aps }] = await Promise.all([
    carregarUsuarios(),
    carregarPlanos(),
    carregarConfig(),
    sb.from("pagamentos").select("valor, pago_em").gte("pago_em", desde),
    sb
      .from("aparelhos")
      .select("plataforma, ultimo_acesso")
      .eq("ativo", true)
      .eq("assistindo_agora", true)
      .gte("ultimo_acesso", haMs(JANELA_AO_VIVO_MS)),
  ]);
  const aviso = cfgInt(cfg, "dias_aviso_vencimento", 3);

  const lib = liberados(todos);
  const pend = todos.filter((u) => u.status === "pendente");
  const comSt = lib.map((u) => ({ u, st: uStatus(u, aviso, hoje) }));
  const ativos = comSt.filter(({ u, st }) => st[0] !== "vencido" && u.status !== "bloqueado");
  const venc = comSt.filter(({ st }) => st[0] === "vencendo").sort((a, b) => (a.u.vencimento! < b.u.vencimento! ? -1 : 1));
  const vencidos = comSt.filter(({ st }) => st[0] === "vencido");
  const novosMes = lib.filter((u) => u.aprovado_em && diaISO(u.aprovado_em).slice(0, 7) === hoje.slice(0, 7)).length;

  const somaMes = (m: string) =>
    (pags ?? []).filter((p) => diaISO(p.pago_em).slice(0, 7) === m).reduce((a, p) => a + Number(p.valor), 0);
  const vals = meses.map(somaMes);
  const mx = Math.max(...vals, 0);
  const pagsMes = (pags ?? []).filter((p) => diaISO(p.pago_em).slice(0, 7) === hoje.slice(0, 7)).length;

  const porPlat = new Map<string, number>();
  for (const a of aps ?? []) porPlat.set(a.plataforma, (porPlat.get(a.plataforma) ?? 0) + 1);
  const plats = [...new Set([...PLATAFORMAS_FIXAS, ...porPlat.keys()])];

  const planoPadrao = planos.find((p) => p.ativo)?.id ?? "";
  const nomeMes = (m: string) =>
    new Date(m + "-15T12:00:00Z").toLocaleDateString("pt-BR", { month: "short", timeZone: FUSO }).replace(".", "");

  return (
    <>
      <div className="kpis">
        <div className="kpi">
          <span>Usuários ativos</span>
          <b>{ativos.length}</b>
          <em className="up">+{novosMes} este mês</em>
        </div>
        <div className="kpi">
          <span>Vencem em 7 dias</span>
          <b className="am-t">{venc.length}</b>
          <em>avisar pelo WhatsApp</em>
        </div>
        <div className="kpi">
          <span>Vencidos</span>
          <b className="rd-t">{vencidos.length}</b>
          <em>acesso pausado</em>
        </div>
        <div className="kpi">
          <span>Cadastros pendentes</span>
          <b className="cy-t">{pend.length}</b>
          <em>aguardando você</em>
        </div>
        <div className="kpi">
          <span>Recebido no mês</span>
          <b>{brl(vals[5])}</b>
          <em className="up">{pagsMes} pagamentos</em>
        </div>
      </div>

      <div className="agrid">
        <div className="acard span2">
          <div className="ach">
            <b>Recebimentos (6 meses)</b>
          </div>
          <div className="bars">
            {vals.map((v, k) => (
              <div key={meses[k]}>
                <i style={{ height: `${mx ? (v / mx) * 100 : 0}%` }}>
                  <em>{brl(v).replace(",00", "")}</em>
                </i>
                <span>{nomeMes(meses[k])}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="acard">
          <div className="ach">
            <b>Agora no app</b>
            <span className="live-dot">AO VIVO</span>
          </div>
          <div className="online">
            <b>{aps?.length ?? 0}</b>
            <span>aparelhos assistindo</span>
          </div>
          <div className="mini-l">
            {plats.map((p) => (
              <div key={p}>
                <span>{NOME_PLATAFORMA[p] ?? p}</span>
                <b>{porPlat.get(p) ?? 0}</b>
              </div>
            ))}
          </div>
        </div>

        <div className="acard span2">
          <div className="ach">
            <b>Vencendo nos próximos dias</b>
            <Link className="abtn sm ghost" href="/mensalidades">
              Ver todos
            </Link>
          </div>
          {venc.length ? (
            <table className="atable">
              <tbody>
                {venc.map(({ u, st }) => (
                  <LinhaUsuario key={u.id} usuario={u.usuario}>
                    <td>
                      <div className="ucell">
                        <Avatar usuario={u.usuario} nome={u.nome} />
                        <div>
                          <b>@{u.usuario}</b>
                          <span>{u.nome}</span>
                        </div>
                      </div>
                    </td>
                    <td>{fmtD(u.vencimento)}</td>
                    <td>
                      <Pilula st={st} />
                    </td>
                    <td className="r">
                      <BotaoWhatsApp usuario={u.usuario} whatsapp={u.whatsapp} rotulo="Lembrar" />{" "}
                      <BotaoPagamento usuarioId={u.id} />
                    </td>
                  </LinhaUsuario>
                ))}
              </tbody>
            </table>
          ) : (
            <div className="aempty">Ninguém vencendo nos próximos dias.</div>
          )}
        </div>

        <div className="acard">
          <div className="ach">
            <b>Cadastros pendentes</b>
            <Link className="abtn sm ghost" href="/cadastros">
              Abrir
            </Link>
          </div>
          {pend.length ? (
            pend.map((p) => (
              <div className="pend-mini" key={p.id}>
                <Avatar usuario={p.usuario} nome={p.nome} tam={32} />
                <div>
                  <b>@{p.usuario}</b>
                  <span>{p.nome}</span>
                </div>
                <BotaoAprovar usuarioId={p.id} planoId={planoPadrao} />
              </div>
            ))
          ) : (
            <div className="aempty">Nenhum cadastro pendente.</div>
          )}
        </div>
      </div>
    </>
  );
}
