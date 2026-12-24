"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Icone } from "@/components/icones";
import { MENU, itemDaRota } from "@/lib/menu";
import { criarClienteNavegador } from "@/lib/supabase/client";
import { useMenuMovel } from "@/components/painel/casca";

type Props = {
  usuarios: number;
  pendentes: number;
  sugestoes: number;
  admin: { nome: string; usuario: string };
};

export function MenuLateral({ usuarios, pendentes, sugestoes, admin }: Props) {
  const pathname = usePathname();
  const router = useRouter();
  const atual = itemDaRota(pathname).chave;
  const { fechar } = useMenuMovel();
  const cnt: Record<string, number> = { users: usuarios, pending: pendentes, sugestoes };
  const iniciais =
    admin.nome
      .split(" ")
      .filter(Boolean)
      .map((x) => x[0])
      .slice(0, 2)
      .join("")
      .toUpperCase() || "AD";

  async function sair() {
    if (!window.confirm("Sair do painel?")) return;
    await criarClienteNavegador().auth.signOut();
    router.replace("/login");
    router.refresh();
  }

  return (
    <aside className="aside">
      {/* eslint-disable-next-line @next/next/no-img-element -- logo oficial */}
      <img className="logo" src="/logo.png" alt="VNEXUS TV" style={{ width: 150, margin: "4px auto 6px" }} />
      <div className="atag">PAINEL ADMINISTRATIVO</div>
      <nav>
        {MENU.map((m) => (
          <Link key={m.chave} href={m.rota} className={atual === m.chave ? "on" : ""} onClick={fechar}>
            <Icone nome={m.icone} s />
            <span>{m.rotulo}</span>
            {cnt[m.chave] ? <em className={m.chave === "pending" || m.chave === "sugestoes" ? "hot" : ""}>{cnt[m.chave]}</em> : null}
          </Link>
        ))}
      </nav>
      <div className="sp" />
      <div className="me" onClick={sair} title="Sair do painel">
        <span className="uav" style={{ width: 36, height: 36, ["--h" as string]: 310 }}>
          {iniciais}
        </span>
        <div>
          <b>{admin.nome || "Administrador"}</b>
          <span>@{admin.usuario}</span>
        </div>
      </div>
    </aside>
  );
}
