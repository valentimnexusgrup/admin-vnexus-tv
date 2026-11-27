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
      t = setTimeout(() => router.refresh(), 600);
    };
    const canal = sb.channel("painel-admin");
    for (const table of TABELAS) {
      canal.on("postgres_changes", { event: "*", schema: "public", table }, atualizar);
    }
    canal.subscribe();
    return () => {
      if (t) clearTimeout(t);
      sb.removeChannel(canal);
    };
  }, [router]);

  return null;
}
