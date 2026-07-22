import { redirect } from "next/navigation";
import { getCurrentUserContext } from "@/lib/auth/current-user";
import { OrgSetupForm } from "./org-setup-form";
import { AuthShell } from "@/components/auth-shell";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default async function OrgSetupPage() {
  const ctx = await getCurrentUserContext();
  if (ctx) redirect("/dashboard");

  return (
    <AuthShell>
      <Card className="max-w-lg">
        <CardHeader>
          <CardTitle>Set up your organisation</CardTitle>
          <CardDescription>
            You&apos;ll be the first Organisation Administrator. Invite colleagues once your workspace is ready.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <OrgSetupForm />
        </CardContent>
      </Card>
    </AuthShell>
  );
}
