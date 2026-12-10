import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { OnboardingForm } from "./onboarding-form";
import { Card } from "@/components/ui";
import { getBusiness, getUser } from "@/lib/data";

export const metadata: Metadata = { title: "Set up your business" };

export default async function OnboardingPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const user = await getUser();
  if (!user) redirect("/login?next=/onboarding");
  if (await getBusiness()) redirect("/dashboard");
  const { next } = await searchParams;

  return (
    <div className="mx-auto max-w-lg px-4 py-8 md:py-14">
      <Card className="p-6 sm:p-8">
        <OnboardingForm next={next ?? "/invoices/new?restore=1"} email={user.email ?? ""} />
      </Card>
    </div>
  );
}
