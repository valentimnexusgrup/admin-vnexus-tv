import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "./tipos";

/** Cliente do Supabase para o navegador (chave publicável; permissões vêm do RLS). */
export function criarClienteNavegador() {
  return createBrowserClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
  );
}
