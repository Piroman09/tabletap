"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { ImagePlus, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { strings } from "@/lib/strings";
import { uploadCafeImage } from "@/lib/upload-image";

export function ImageField({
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

  useEffect(() => {
    if (!value && inputRef.current) inputRef.current.value = "";
  }, [value]);

  async function handleFile(file: File | undefined) {
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadCafeImage(file, cafeId);
      onChange(url);
      toast.success("Photo uploaded");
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
      <p className="text-sm font-medium">{strings.menuAdmin.image}</p>
      <div className="mt-2 flex items-center gap-3">
        <div className="relative flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border bg-stone-50">
          {value ? (
            <Image
              src={value}
              alt="Menu item"
              width={64}
              height={64}
              className="h-16 w-16 object-cover"
            />
          ) : (
            <ImagePlus className="h-5 w-5 text-muted-foreground" />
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
              ? strings.menuAdmin.replaceImage
              : strings.menuAdmin.uploadImage}
          </Button>
          {value && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => onChange(null)}
              disabled={uploading}
            >
              <Trash2 className="h-3.5 w-3.5" />
              {strings.menuAdmin.removeImage}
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
        {strings.menuAdmin.imageHint}
      </p>
    </div>
  );
}
