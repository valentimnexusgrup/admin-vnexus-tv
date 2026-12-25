"use client";

import { useTransition, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Icone, IconeWhatsApp } from "@/components/icones";
import { useToast } from "@/components/painel/toast";
import { useModalPagamento } from "@/components/painel/modal-pagamento";
import { linkWhatsApp } from "@/lib/formato";
import { aprovarCadastro } from "@/app/(painel)/acoes";

/** Abre o WhatsApp da pessoa com a mensagem do protótipo. */
export function BotaoWhatsApp({
  usuario,
  whatsapp,
  rotulo = "WhatsApp",
  sm = true,
}: {
  usuario: string;
  whatsapp: string;
  rotulo?: string;
  sm?: boolean;
}) {
  const toast = useToast();
  return (
    <button
      className={sm ? "abtn sm wa" : "abtn wa"}
      onClick={(e) => {
        e.stopPropagation();
        window.open(linkWhatsApp(whatsapp), "_blank");
        toast("Abrindo WhatsApp de @" + usuario);
      }}
    >
      <IconeWhatsApp />
      {rotulo}
    </button>
  );
}

export function BotaoPagamento({
  usuarioId,
  className = "abtn sm",
  children = "Registrar pagamento",
  style,
  desligado,
}: {
  usuarioId?: string;
  className?: string;
  children?: ReactNode;
  style?: React.CSSProperties;
  /** Motivo: deixa o botão desligado e vira a dica. */
  desligado?: string;
}) {
  const abrir = useModalPagamento();
  return (
    <button
      className={className}
      style={style}
      disabled={!!desligado}
      title={desligado}
      onClick={(e) => {
        e.stopPropagation();
        abrir(usuarioId);
      }}
    >
      {children}
    </button>
  );
}

export function BotaoAprovar({
  usuarioId,
  planoId,
  className = "abtn sm ok",
  comIcone = false,
}: {
  usuarioId: string;
  planoId: string;
  className?: string;
  comIcone?: boolean;
}) {
  const toast = useToast();
  const [pendente, iniciar] = useTransition();
  return (
    <button
      className={className}
      disabled={pendente}
      onClick={(e) => {
        e.stopPropagation();
        iniciar(async () => {
          const r = await aprovarCadastro(usuarioId, planoId);
          toast(r.ok ? r.mensagem : r.erro);
        });
      }}
    >
      {comIcone && <Icone nome="next" s />}
      Aprovar
    </button>
  );
}

/** Linha de tabela que abre a ficha do usuário (data-a="open" do protótipo). */
export function LinhaUsuario({
  usuario,
  className,
  children,
}: {
  usuario: string;
  className?: string;
  children: ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  return (
    <tr className={className} onClick={() => router.push(`${pathname}?u=${encodeURIComponent(usuario)}`)}>
      {children}
    </tr>
  );
}
