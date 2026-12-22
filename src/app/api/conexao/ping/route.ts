/** Latência do teste de conexão: sem login, resposta vazia, sem cache e sem log. */
export const dynamic = "force-dynamic";

const vazio = () => new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });

export const GET = vazio;
export const HEAD = vazio;
