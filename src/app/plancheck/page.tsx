import { redirect } from "next/navigation";
import { PlancheckApp } from "@/components/PlancheckApp";
import { getAllowedUser } from "@/lib/auth/session";

export default async function PlancheckPage() {
  const user = await getAllowedUser();
  if (!user) {
    redirect("/login");
  }
  return <PlancheckApp userEmail={user.email} />;
}
