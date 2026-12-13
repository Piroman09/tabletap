"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, Controller } from "react-hook-form";
import { z } from "zod";
import { Copy, Loader2, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { inviteStaff } from "@/app/(dashboard)/dashboard/staff/actions";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { STAFF_ROLES } from "@/lib/permissions";
import { strings } from "@/lib/strings";
import type { StaffActionResult } from "@/app/(dashboard)/dashboard/staff/actions";

const schema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Email is required")
    .email("Enter a valid email")
    .max(160),
  role: z.enum(STAFF_ROLES),
});

type FormValues = z.infer<typeof schema>;

export function StaffInviteDialog({
  trigger,
}: {
  trigger?: React.ReactNode;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [result, setResult] = useState<StaffActionResult | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { email: "", role: "staff" },
  });

  function handleOpenChange(next: boolean) {
    setOpen(next);
    if (!next) {
      setResult(null);
      setFormError(null);
      reset();
    }
  }

  async function onSubmit(values: FormValues) {
    setFormError(null);
    const response = await inviteStaff(values);

    if (response.error) {
      setFormError(response.error);
      return;
    }

    setResult(response);
    reset();
    router.refresh();
  }

  async function copyPassword() {
    if (!result?.tempPassword) return;
    try {
      await navigator.clipboard.writeText(result.tempPassword);
      toast.success(strings.staff.copied);
    } catch {
      toast.error(strings.common.somethingWrong);
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        {trigger ?? (
          <Button type="button">
            <UserPlus />
            {strings.staff.invite}
          </Button>
        )}
      </DialogTrigger>
      <DialogContent>
        {result ? (
          <>
            <DialogHeader>
              <DialogTitle>{strings.staff.invited}</DialogTitle>
              <DialogDescription>{result.email}</DialogDescription>
            </DialogHeader>

            {result.existing ? (
              <p className="rounded-lg border bg-muted/40 px-3 py-3 text-sm text-muted-foreground">
                {strings.staff.existingAccount}
              </p>
            ) : (
              <div>
                <Label>{strings.staff.tempPassword}</Label>
                <div className="mt-1.5 flex items-center gap-2">
                  <code className="flex h-11 flex-1 items-center rounded-lg border bg-muted px-3 font-mono text-sm">
                    {result.tempPassword}
                  </code>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    onClick={() => void copyPassword()}
                    aria-label={strings.staff.copyPassword}
                  >
                    <Copy />
                  </Button>
                </div>
                <p className="mt-2 text-xs text-muted-foreground">
                  {strings.staff.tempPasswordHint}
                </p>
              </div>
            )}

            <DialogFooter>
              <Button type="button" onClick={() => handleOpenChange(false)}>
                {strings.common.close}
              </Button>
            </DialogFooter>
          </>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <DialogHeader>
              <DialogTitle>{strings.staff.inviteTitle}</DialogTitle>
              <DialogDescription>{strings.staff.inviteBody}</DialogDescription>
            </DialogHeader>

            <div>
              <Label htmlFor="staff-email">{strings.staff.email}</Label>
              <Input
                id="staff-email"
                type="email"
                autoComplete="email"
                {...register("email")}
                className="mt-1.5"
              />
              <p className="mt-1 text-xs text-muted-foreground">
                {strings.staff.emailHint}
              </p>
              {errors.email && (
                <p className="mt-1 text-xs text-destructive">
                  {errors.email.message}
                </p>
              )}
            </div>

            <div>
              <Label htmlFor="staff-role">{strings.staff.role}</Label>
              <Controller
                name="role"
                control={control}
                render={({ field }) => (
                  <Select
                    value={field.value}
                    onValueChange={field.onChange}
                  >
                    <SelectTrigger id="staff-role" className="mt-1.5">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {STAFF_ROLES.map((role) => (
                        <SelectItem key={role} value={role}>
                          {strings.staff[role]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              <p className="mt-1 text-xs text-muted-foreground">
                {strings.staff.roleHint}
              </p>
            </div>

            {formError && (
              <div
                role="alert"
                className="rounded-lg border border-destructive/20 bg-destructive/5 px-3 py-2 text-sm text-destructive"
              >
                {formError}
              </div>
            )}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => handleOpenChange(false)}
                disabled={isSubmitting}
              >
                {strings.common.cancel}
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting && <Loader2 className="animate-spin" />}
                {strings.staff.invite}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
