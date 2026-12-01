"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { ImagePlus, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { strings } from "@/lib/strings";
import { uploadCafeImage } from "@/lib/upload-image";

export function LogoField({
  value,
  onChange,
  cafeId,
}: {
  value: string | null;
  onChange: (url: string | null) => void;
  cafeId: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  async function handleFile(file: File | undefined) {
    if (!file) return;

    setUploading(true);
    try {
      const url = await uploadCafeImage(file, cafeId);
      onChange(url);
      toast.success(strings.settings.logoUploaded);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : strings.menuAdmin.uploadFailed,
      );
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div>
      <p className="text-sm font-medium">{strings.settings.logo}</p>
      <div className="mt-2 flex items-center gap-3">
        <div className="relative flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border bg-stone-50">
          {value ? (
            <Image
              src={value}
              alt={strings.settings.logo}
              width={80}
              height={80}
              className="h-20 w-20 object-cover"
            />
          ) : (
            <ImagePlus className="h-6 w-6 text-muted-foreground" />
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={uploading}
            onClick={() => inputRef.current?.click()}
          >
            {uploading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {value
              ? strings.settings.replaceLogo
              : strings.settings.uploadLogo}
          </Button>
          {value && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={uploading}
              onClick={() => onChange(null)}
            >
              <Trash2 className="h-3.5 w-3.5" />
              {strings.settings.removeLogo}
            </Button>
          )}
        </div>
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(event) => handleFile(event.target.files?.[0])}
      />
      <p className="mt-2 text-xs text-muted-foreground">
        {strings.settings.logoHint}
      </p>
    </div>
  );
}
