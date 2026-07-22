"use client";

import { useActionState } from "react";
import Link from "next/link";
import { acceptInvitationAction, type JoinState } from "../org-setup/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { AuthShell } from "@/components/auth-shell";

const initialState: JoinState = {};

export default function JoinPage() {
  const [state, formAction, isPending] = useActionState(acceptInvitationAction, initialState);

  return (
    <AuthShell>
      <Card>
        <CardHeader>
          <CardTitle>Join your organisation</CardTitle>
          <CardDescription>
            Enter the invitation code from your Organisation Administrator. You must be logged in with the email address the invitation was sent to.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form action={formAction} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="token">Invitation code</Label>
              <Input id="token" name="token" required placeholder="Paste your invitation code" />
            </div>
            {state.error && <p className="text-sm text-destructive">{state.error}</p>}
            <Button type="submit" disabled={isPending} className="w-full">
              {isPending ? "Joining…" : "Join organisation"}
            </Button>
          </form>
          <p className="mt-4 text-center text-sm text-muted-foreground">
            Not logged in yet?{" "}
            <Link href="/login" className="font-medium text-primary hover:underline">Log in</Link>
            {" or "}
            <Link href="/signup" className="font-medium text-primary hover:underline">sign up</Link>
          </p>
        </CardContent>
      </Card>
    </AuthShell>
  );
}
