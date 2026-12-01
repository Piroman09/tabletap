"use client";

import { createClient } from "@/lib/supabase/client";
import { strings } from "@/lib/strings";

const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_BYTES = 2 * 1024 * 1024;

function loadImage(file: File) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Could not read that image."));
    };
    image.src = url;
  });
}

async function compressImage(file: File, maxWidth = 800) {
  const image = await loadImage(file);
  const scale = Math.min(1, maxWidth / image.width);
  const width = Math.max(1, Math.round(image.width * scale));
  const height = Math.max(1, Math.round(image.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Could not process that image.");

  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, width, height);
  context.drawImage(image, 0, 0, width, height);

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (result) =>
        result ? resolve(result) : reject(new Error("Could not process that image.")),
      "image/jpeg",
      0.85,
    );
  });

  return blob;
}

export async function uploadCafeImage(file: File, cafeId: string) {
  if (!ALLOWED_TYPES.includes(file.type)) {
    throw new Error(strings.menuAdmin.invalidImageType);
  }
  if (file.size > MAX_BYTES) {
    throw new Error(strings.menuAdmin.imageTooLarge);
  }

  const blob = await compressImage(file);
  const supabase = createClient();
  const path = `${cafeId}/${crypto.randomUUID()}.jpg`;

  const { error } = await supabase.storage
    .from("menu-images")
    .upload(path, blob, { contentType: "image/jpeg", upsert: false });

  if (error) {
    throw new Error(strings.menuAdmin.uploadFailed);
  }

  const { data } = supabase.storage.from("menu-images").getPublicUrl(path);
  return data.publicUrl;
}
