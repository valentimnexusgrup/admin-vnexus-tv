import type { Metadata } from "next";
import { FormLogin } from "./form-login";

export const metadata: Metadata = { title: "Entrar · Painel VNEXUS TV" };

export default async function PaginaLogin({ searchParams }: PageProps<"/login">) {
  const { erro } = await searchParams;
  return (
    <main className="lg-wrap">
      <FormLogin erroInicial={erro === "restrito" ? "Acesso restrito ao administrador." : ""} />
    </main>
  );
}
