import type { Metadata } from "next";
import { Card, PageHeader } from "@/components/workspace";
import { OnboardingForm } from "@/features/learner/onboarding-form";

export const metadata: Metadata = { title: "Start an assessment" };

export default async function OnboardingPage({ searchParams }: { searchParams: Promise<{ testCode?: string | string[] }> }) {
  const { testCode } = await searchParams;
  return (
    <Card className="entry-panel">
      <PageHeader title="Start an assessment" description="Choose a practice topic or enter a test code from your teacher. This demo uses scripted sample inputs and outcomes." />
      <OnboardingForm initialTestCode={typeof testCode === "string" ? testCode.slice(0, 24) : ""} />
    </Card>
  );
}
