import { redirect } from "next/navigation";
import { getCurrentLawyer } from "@/lib/auth";

export default async function HomePage() {
  const lawyer = await getCurrentLawyer();
  redirect(lawyer ? "/dashboard" : "/login");
}
