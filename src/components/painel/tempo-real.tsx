"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { criarClienteNavegador } from "@/lib/supabase/client";

const TABELAS = ["perfis", "mensalidades", "pagamentos", "listas", "aparelhos", "avisos", "planos", "config_app"];

/**
 * Atualiza a tela sozinha quando algo muda no banco (ex.: novo cadastro no app).
 * Se a conexão cair, reconecta; ao voltar para a aba, atualiza também.
 */
export function TempoReal() {
  const router = useRouter();

  useEffect(() => {
    const sb = criarClienteNavegador();
    let canal: RealtimeChannel | null = null;
    let vivo = true;
    let t: ReturnType<typeof setTimeout> | null = null;
    let religar: ReturnType<typeof setTimeout> | null = null;
    let tentativas = 0;

    const atualizar = () => {
      if (t) clearTimeout(t);
      t = setTimeout(() => {
        router.refresh();
        window.dispatchEvent(new Event("painel:atualizar"));
      }, 600);
    };

    const conectar = async () => {
      if (!vivo) return;
      if (canal) {
        await sb.removeChannel(canal);
        canal = null;
      }
      // O tempo real precisa do token do admin (o RLS só entrega as linhas ao admin).
      const { data } = await sb.auth.getSession();
      if (!vivo) return;
      if (data.session) await sb.realtime.setAuth(data.session.access_token);
      const c = sb.channel(`painel-admin-${Date.now()}`);
      for (const table of TABELAS) {
        c.on("postgres_changes", { event: "*", schema: "public", table }, atualizar);
      }
      c.subscribe((status, erro) => {
        if (!vivo || canal !== c) return;
        if (status === "SUBSCRIBED") {
          if (tentativas > 0) atualizar(); // pode ter perdido eventos enquanto estava fora
          tentativas = 0;
        } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
          if (status !== "CLOSED") console.warn("Tempo real:", status, erro?.message ?? "");
          tentativas++;
          if (religar) clearTimeout(religar);
          religar = setTimeout(conectar, Math.min(30000, 1000 * 2 ** Math.min(tentativas, 5)));
        }
      });
      canal = c;
    };

    const aoVoltar = () => {
      if (document.visibilityState === "visible") atualizar();
    };

    conectar();
    document.addEventListener("visibilitychange", aoVoltar);
    return () => {
      vivo = false;
      document.removeEventListener("visibilitychange", aoVoltar);
      if (t) clearTimeout(t);
      if (religar) clearTimeout(religar);
      if (canal) sb.removeChannel(canal);
    };
  }, [router]);

  return null;
}
