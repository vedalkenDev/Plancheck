import { Access } from "@/app/access";
import { LoginForm } from "@/app/login/login-form";
import { getAllowedUser } from "@/lib/auth/session";
import Link from "next/link";
import { redirect } from "next/navigation";

export const metadata = {
  title: "Sign in — PlanCheck",
};

export default async function LoginPage() {
  const user = await getAllowedUser();
  if (user) {
    redirect("/plancheck");
  }

  return (
    <Access>
      <h1>Sign in</h1>
      <p>Enter your work email to open your drawing reviews.</p>
      <LoginForm />
      <p>Need access? <Link href="/waitlist">Join the waitlist</Link></p>
    </Access>
  );
}
