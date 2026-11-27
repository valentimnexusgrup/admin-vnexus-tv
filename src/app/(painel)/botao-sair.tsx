"use client";

import { useRouter } from "next/navigation";
import { criarClienteNavegador } from "@/lib/supabase/client";

export function BotaoSair() {
  const router = useRouter();
  async function sair() {
    await criarClienteNavegador().auth.signOut();
    router.replace("/login");
    router.refresh();
  }
  return (
    <button className="abtn ghost" onClick={sair}>
      Sair
    </button>
  );
}
