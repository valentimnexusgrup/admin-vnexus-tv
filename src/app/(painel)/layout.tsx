import { exigirAdmin } from "@/lib/auth";

export default async function LayoutPainel({ children }: LayoutProps<"/">) {
  await exigirAdmin();
  return <>{children}</>;
}
