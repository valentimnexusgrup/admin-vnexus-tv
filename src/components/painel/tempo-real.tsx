"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { criarClienteNavegador } from "@/lib/supabase/client";

const TABELAS = ["perfis", "mensalidades", "pagamentos", "listas", "aparelhos", "avisos", "planos", "config_app", "sugestoes"];

/** Intervalo mínimo entre duas recargas (junta rajadas de eventos). */
const INTERVALO_MIN_MS = 5000;
/** "Agora no app" da Visão geral: atualiza sozinho neste intervalo (os aparelhos mudam o tempo todo). */
const AO_VIVO_MS = 60000;
/** Depois de um clique num link do painel, espera a troca de aba terminar antes de recarregar. */
const NAVEGACAO_MS = 3000;

/**
 * Atualiza a tela sozinha quando algo muda no banco (ex.: novo cadastro no app).
 * Prompt 17: as atualizações de `aparelhos` (último acesso, "assistindo agora") não recarregam
 * o painel; a Visão geral se atualiza a cada 60 s. Os eventos são agrupados, nada recarrega
 * com a aba do navegador escondida nem durante uma troca de aba. Se a conexão cair, reconecta.
 */
export function TempoReal() {
  const router = useRouter();
  const pathname = usePathname();
  const caminho = useRef(pathname);
  const navegandoAte = useRef(0);

  useEffect(() => {
    caminho.current = pathname;
    navegandoAte.current = 0; // a troca de aba terminou
  }, [pathname]);

  useEffect(() => {
    const sb = criarClienteNavegador();
    let canal: RealtimeChannel | null = null;
    let vivo = true;
    let t: ReturnType<typeof setTimeout> | null = null;
    let religar: ReturnType<typeof setTimeout> | null = null;
    let tentativas = 0;
    let ultima = Date.now();
    let pendente = false;

    const recarregar = () => {
      t = null;
      if (!vivo) return;
      if (document.visibilityState !== "visible") return; // fica pendente até voltar
      const espera = Math.max(navegandoAte.current - Date.now(), ultima + INTERVALO_MIN_MS - Date.now());
      if (espera > 0) {
        t = setTimeout(recarregar, espera);
        return;
      }
      pendente = false;
      ultima = Date.now();
      router.refresh();
      window.dispatchEvent(new Event("painel:atualizar"));
    };

    const atualizar = () => {
      pendente = true;
      if (!t) t = setTimeout(recarregar, 600);
    };

    const aoEvento = (p: { table: string; eventType: string }) => {
      // Aparelho que só renovou o último acesso ou o "assistindo agora": não recarrega.
      if (p.table === "aparelhos" && p.eventType === "UPDATE") return;
      atualizar();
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
        c.on("postgres_changes", { event: "*", schema: "public", table }, aoEvento);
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

    // Ao voltar para a aba do navegador: recarrega se chegou algo ou se ficou fora mais de 60 s.
    const aoVoltar = () => {
      if (document.visibilityState === "visible" && (pendente || Date.now() - ultima > AO_VIVO_MS)) atualizar();
    };

    // Clique num link interno = troca de aba começando.
    const aoClicar = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.("a[href^='/']");
      if (a && a.getAttribute("href") !== caminho.current) navegandoAte.current = Date.now() + NAVEGACAO_MS;
    };

    const aoVivo = setInterval(() => {
      if (caminho.current === "/" && Date.now() - ultima >= AO_VIVO_MS - 1000) atualizar();
    }, AO_VIVO_MS);

    conectar();
    document.addEventListener("visibilitychange", aoVoltar);
    document.addEventListener("click", aoClicar, true);
    return () => {
      vivo = false;
      clearInterval(aoVivo);
      document.removeEventListener("visibilitychange", aoVoltar);
      document.removeEventListener("click", aoClicar, true);
      if (t) clearTimeout(t);
      if (religar) clearTimeout(religar);
      if (canal) sb.removeChannel(canal);
    };
  }, [router]);

  return null;
}
