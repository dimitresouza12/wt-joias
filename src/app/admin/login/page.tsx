import { redirect } from "next/navigation";
import AdminLogin from "@/components/AdminLogin/AdminLogin";
import { getAdmin } from "@/lib/auth";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ ok?: string }> }) {
  if (await getAdmin()) redirect("/admin");
  const { ok } = await searchParams;
  return <AdminLogin aviso={ok} />;
}
