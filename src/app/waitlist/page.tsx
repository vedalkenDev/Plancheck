import { Access } from "@/app/access";
import { WaitlistForm } from "@/app/waitlist/waitlist-form";
import { parseEmail } from "@/lib/auth/waitlist";
import { getAllowedUser } from "@/lib/auth/session";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

export const metadata: Metadata = {
  title: "PlanCheck waitlist",
  description: "Catch drawing issues before council submission.",
  openGraph: {
    type: "website",
    url: "/waitlist",
    siteName: "PlanCheck",
    title: "PlanCheck waitlist",
    description: "Catch drawing issues before council submission.",
    images: [
      {
        url: "/brand/social.png",
        width: 1200,
        height: 630,
        alt: "PlanCheck",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    images: ["/brand/social.png"],
  },
};

type WaitlistPageProps = {
  searchParams: Promise<{
    email?: string | string[];
    joined?: string | string[];
    refused?: string | string[];
  }>;
};

export default async function WaitlistPage({ searchParams }: WaitlistPageProps) {
  const params = await searchParams;
  const user = await getAllowedUser();
  if (user) {
    redirect("/plancheck");
  }

  const emailRaw = Array.isArray(params.email) ? params.email[0] : params.email;
  const parsedEmail = parseEmail(emailRaw);
  const email = parsedEmail.ok ? parsedEmail.value : "";
  const joinedFlag = Array.isArray(params.joined) ? params.joined[0] : params.joined;
  const joined = joinedFlag === "1";
  const refusedFlag = Array.isArray(params.refused) ? params.refused[0] : params.refused;
  const refused = refusedFlag === "1" && Boolean(email) && !joined;

  return (
    <Access>
      <h1>{joined ? "You’re on the list." : "Join the waitlist"}</h1>
      {joined ? (
        <p role="status">We’ll email {email || "you"} when your access is ready.</p>
      ) : (
        <>
          {refused ? (
            <p role="status">Your email doesn’t have access yet. Join the list and we’ll let you know when a place opens.</p>
          ) : (
            <p>Get early access for your practice. We’ll email you when a place opens.</p>
          )}
          <WaitlistForm email={email} />
        </>
      )}
      <p>Already have access? <Link href="/login">Sign in</Link></p>
    </Access>
  );
}
