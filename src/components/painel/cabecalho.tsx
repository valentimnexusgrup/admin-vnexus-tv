"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icone } from "@/components/icones";
import { itemDaRota } from "@/lib/menu";
import { useMenuMovel } from "@/components/painel/casca";
import { useToast } from "@/components/painel/toast";

type Props = {
  dataExtenso: string;
  manutencao: boolean;
  pendentes: number;
  urlApp: string;
};

export function Cabecalho({ dataExtenso, manutencao, pendentes, urlApp }: Props) {
  const pathname = usePathname();
  const { abrir } = useMenuMovel();
  const toast = useToast();
  return (
    <header className="ahead">
      <button className="aicon amenu-btn" onClick={abrir} aria-label="Abrir menu">
        <Icone nome="list" s />
      </button>
      <div>
        <h1>{itemDaRota(pathname).rotulo}</h1>
        <span>{dataExtenso}</span>
      </div>
      <span className="sp" />
      {manutencao && <span className="pill vencido">MANUTENÇÃO ATIVA</span>}
      <Link className="aicon" href="/cadastros" aria-label="Cadastros pendentes">
        <Icone nome="bell" s />
        {pendentes > 0 && <i className="dot" />}
      </Link>
      {urlApp ? (
        <a className="abtn ghost" href={urlApp} target="_blank" rel="noreferrer">
          <Icone nome="live" s />
          Ver o app
        </a>
      ) : (
        // Site de download ainda não existe: preencher NEXT_PUBLIC_URL_APP na Vercel quando existir.
        <button className="abtn ghost" onClick={() => toast("Site de download em breve")}>
          <Icone nome="live" s />
          Ver o app
        </button>
      )}
    </header>
  );
}
