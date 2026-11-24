import type { Metadata } from "next";

import { PageHeader } from "@/components/shared/page-header";
import { ChangePasswordForm } from "@/features/auth/components/change-password-form";
import { TwoFactorCard } from "@/features/auth/components/two-factor-card";
import { SessionsCard } from "@/features/sessions/components/sessions-card";

export const metadata: Metadata = { title: "Account" };

export default function AccountPage() {
  return (
    <>
      <PageHeader title="Account" />
      <SessionsCard />
      <TwoFactorCard />
      <ChangePasswordForm />
    </>
  );
}
