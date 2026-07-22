"use client";

import { useActionState, useTransition } from "react";
import { useFormStatus } from "react-dom";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ROLE_LABELS } from "@/lib/domain/permissions";
import type { OrgRole } from "@/lib/types/domain";
import {
  inviteMemberAction, revokeInvitationAction, setMemberStatusAction, updateMemberRoleAction, type ActionState,
} from "./actions";

const ROLES = Object.keys(ROLE_LABELS) as OrgRole[];

export function InviteMemberForm({ businessAreas }: { businessAreas: { id: string; name: string }[] }) {
  const [state, formAction] = useActionState<ActionState, FormData>(inviteMemberAction, {});

  return (
    <form action={formAction} className="flex flex-col gap-3 rounded-md border border-border p-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="email">Email</Label>
          <Input id="email" name="email" type="email" required placeholder="name@company.com" />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="role">Role</Label>
          <select
            id="role"
            name="role"
            defaultValue="employee"
            className="flex h-9 rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
          >
            {ROLES.map((r) => (
              <option key={r} value={r}>{ROLE_LABELS[r]}</option>
            ))}
          </select>
        </div>
        {businessAreas.length > 0 && (
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="businessAreaId">Business area (optional)</Label>
            <select
              id="businessAreaId"
              name="businessAreaId"
              defaultValue=""
              className="flex h-9 rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
            >
              <option value="">None</option>
              {businessAreas.map((b) => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </select>
          </div>
        )}
      </div>
      {state.error && <p className="text-sm text-destructive">{state.error}</p>}
      <SubmitButton label="Send invitation" />
    </form>
  );
}

export function RevokeInvitationButton({ invitationId }: { invitationId: string }) {
  const [pending, startTransition] = useTransition();
  return (
    <Button
      type="button"
      size="sm"
      variant="ghost"
      disabled={pending}
      onClick={() => startTransition(async () => { await revokeInvitationAction(invitationId); })}
    >
      {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
      Revoke
    </Button>
  );
}

export function MemberRoleSelect({ memberId, currentRole }: { memberId: string; currentRole: OrgRole }) {
  const [pending, startTransition] = useTransition();
  return (
    <select
      defaultValue={currentRole}
      disabled={pending}
      onChange={(e) => {
        const role = e.target.value as OrgRole;
        startTransition(async () => { await updateMemberRoleAction(memberId, role); });
      }}
      className="flex h-8 rounded-md border border-input bg-background px-2 text-xs focus:outline-none focus:ring-2 focus:ring-ring"
    >
      {ROLES.map((r) => (
        <option key={r} value={r}>{ROLE_LABELS[r]}</option>
      ))}
    </select>
  );
}

export function MemberStatusButton({
  memberId,
  memberUserId,
  status,
}: {
  memberId: string;
  memberUserId: string;
  status: "active" | "suspended";
}) {
  const [pending, startTransition] = useTransition();
  const nextStatus = status === "active" ? "suspended" : "active";
  return (
    <Button
      type="button"
      size="sm"
      variant="outline"
      disabled={pending}
      onClick={() => startTransition(async () => { await setMemberStatusAction(memberId, memberUserId, nextStatus); })}
    >
      {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
      {status === "active" ? "Suspend" : "Reactivate"}
    </Button>
  );
}

function SubmitButton({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" size="sm" disabled={pending} className="w-fit">
      {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
      {label}
    </Button>
  );
}
