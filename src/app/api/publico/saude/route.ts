/** Público (sem login): confirma qual build está no ar. Sem cache. */
export const dynamic = "force-dynamic";

export function GET() {
  const commit = (process.env.VERCEL_GIT_COMMIT_SHA ?? "").slice(0, 7) || null;
  return Response.json({ ok: true, commit }, { headers: { "Cache-Control": "no-store" } });
}
