"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { criarClienteNavegador } from "@/lib/supabase/client";

const TABELAS = ["perfis", "mensalidades", "pagamentos", "listas", "aparelhos", "avisos", "planos", "config_app"];

/** Atualiza a tela sozinha quando algo muda no banco (ex.: novo cadastro no app). */
export function TempoReal() {
  const router = useRouter();

  useEffect(() => {
    const sb = criarClienteNavegador();
    let t: ReturnType<typeof setTimeout> | null = null;
    const atualizar = () => {
      if (t) clearTimeout(t);
      t = setTimeout(() => {
        router.refresh();
        window.dispatchEvent(new Event("painel:atualizar"));
      }, 600);
    };
    let canal: ReturnType<typeof sb.channel> | null = null;
    let vivo = true;
    // O tempo real precisa do token do admin (o RLS só entrega as linhas ao admin).
    sb.auth.getSession().then(async ({ data }) => {
      if (!vivo) return;
      if (data.session) await sb.realtime.setAuth(data.session.access_token);
      canal = sb.channel("painel-admin");
      for (const table of TABELAS) {
        canal.on("postgres_changes", { event: "*", schema: "public", table }, atualizar);
      }
      canal.subscribe((status, erro) => {
        if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") console.warn("Tempo real:", status, erro?.message ?? "");
      });
    });
    return () => {
      vivo = false;
      if (t) clearTimeout(t);
      if (canal) sb.removeChannel(canal);
    };
  }, [router]);

  return null;
}
