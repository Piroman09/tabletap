"use client";

import { useState } from "react";
import { toast } from "sonner";
import { updateStaffRole } from "@/app/(dashboard)/dashboard/staff/actions";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { STAFF_ROLES, type StaffRole } from "@/lib/permissions";
import { strings } from "@/lib/strings";

const roleLabel: Record<StaffRole, string> = {
  manager: strings.staff.manager,
  staff: strings.staff.staff,
  kitchen: strings.staff.kitchen,
};

export function StaffRoleSelect({
  memberId,
  value,
  label,
}: {
  memberId: string;
  value: StaffRole;
  label: string;
}) {
  const [role, setRole] = useState<StaffRole>(value);
  const [pending, setPending] = useState(false);

  async function changeRole(next: string) {
    const previous = role;
    const nextRole = next as StaffRole;
    setRole(nextRole);
    setPending(true);

    try {
      const result = await updateStaffRole(memberId, nextRole);
      if (result.error) {
        setRole(previous);
        toast.error(result.error);
        return;
      }

      toast.success(strings.staff.roleUpdated);
    } catch {
      setRole(previous);
      toast.error(strings.common.somethingWrong);
    } finally {
      setPending(false);
    }
  }

  return (
    <Select
      value={role}
      onValueChange={(next) => void changeRole(next)}
      disabled={pending}
    >
      <SelectTrigger
        className="w-32"
        aria-label={`${strings.staff.role}: ${label}`}
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {STAFF_ROLES.map((role) => (
          <SelectItem key={role} value={role}>
            {roleLabel[role]}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
