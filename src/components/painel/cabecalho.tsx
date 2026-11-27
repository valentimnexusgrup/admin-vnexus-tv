"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icone } from "@/components/icones";
import { itemDaRota } from "@/lib/menu";

type Props = {
  dataExtenso: string;
  manutencao: boolean;
  pendentes: number;
  urlApp: string;
};

export function Cabecalho({ dataExtenso, manutencao, pendentes, urlApp }: Props) {
  const pathname = usePathname();
  return (
    <header className="ahead">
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
      <a className="abtn ghost" href={urlApp || "#"} target={urlApp ? "_blank" : undefined} rel="noreferrer">
        <Icone nome="live" s />
        Ver o app
      </a>
    </header>
  );
}
