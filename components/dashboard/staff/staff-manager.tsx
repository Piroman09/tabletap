"use client";

import { Trash2, Users } from "lucide-react";
import { removeStaff } from "@/app/(dashboard)/dashboard/staff/actions";
import { ConfirmButton } from "@/components/dashboard/confirm-button";
import { StaffInviteDialog } from "@/components/dashboard/staff/staff-invite-dialog";
import { StaffRoleSelect } from "@/components/dashboard/staff/staff-role-select";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { formatDate, initials } from "@/lib/format";
import type { StaffRole } from "@/lib/permissions";
import { strings } from "@/lib/strings";
import type { StaffMember } from "@/lib/types";

export function StaffManager({
  staff,
  currentUserId,
}: {
  staff: StaffMember[];
  currentUserId: string;
}) {
  const staffCount = staff.filter((member) => member.role !== "owner").length;

  return (
    <div>
      <div className="mb-6 flex justify-end">
        <StaffInviteDialog />
      </div>

      <Card>
        <div className="divide-y">
          {staff.map((member) => {
            const isOwner = member.role === "owner";
            const isYou = member.user_id === currentUserId;
            const label = member.email ?? member.user_id;

            return (
              <div
                key={member.id}
                className="flex flex-wrap items-center gap-3 px-4 py-4"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                  {initials(member.email ?? "?") || "U"}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{label}</p>
                  <p className="text-xs text-muted-foreground">
                    {strings.staff.joined} {formatDate(member.created_at)}
                  </p>
                </div>
                {isOwner ? (
                  <Badge variant="default">{strings.staff.owner}</Badge>
                ) : (
                  <StaffRoleSelect
                    memberId={member.id}
                    value={member.role as StaffRole}
                    label={label}
                  />
                )}
                {isYou && (
                  <Badge variant="outline">{strings.staff.you}</Badge>
                )}
                {!isOwner && (
                  <ConfirmButton
                    label={`Remove ${label}`}
                    title={strings.staff.removeTitle}
                    description={strings.staff.removeBody}
                    confirmLabel={strings.staff.remove}
                    successMessage={strings.staff.removed}
                    onConfirm={() => removeStaff(member.id)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </ConfirmButton>
                )}
              </div>
            );
          })}
        </div>
      </Card>

      {staffCount === 0 && (
        <div className="mt-6 rounded-xl border border-dashed bg-card px-6 py-12 text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
            <Users className="h-6 w-6" />
          </span>
          <h2 className="mt-4 font-display text-xl font-semibold">
            {strings.staff.noStaff}
          </h2>
          <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">
            {strings.staff.subtitle}
          </p>
        </div>
      )}
    </div>
  );
}
