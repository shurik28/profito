import { supabase } from "@/shared/supabase/client";

export async function uploadDocument(
  file: File,
  folder: "properties" | "tenants" = "properties",
): Promise<{ path: string; name: string }> {
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) throw new Error("Not authenticated");

  // Validate size (max 5MB)
  if (file.size > 5 * 1024 * 1024) {
    throw new Error("File too large (Max 5MB)");
  }

  // Validate type
  const allowedTypes = [
    "application/pdf",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "image/jpeg",
    "image/png",
    "image/gif",
  ];
  if (!allowedTypes.includes(file.type)) {
    throw new Error("Invalid file format. Only Word, PDF, and images are allowed.");
  }

  const fileExt = file.name.split(".").pop();
  const fileName = `${Math.random().toString(36).substring(2, 15)}_${Date.now()}.${fileExt}`;
  const filePath = `${u.user.id}/${folder}/${fileName}`;

  const { error } = await supabase.storage.from("documents").upload(filePath, file, {
    cacheControl: "3600",
    upsert: false,
  });

  if (error) {
    throw error;
  }

  return { path: filePath, name: file.name };
}

export async function getDocumentUrl(filePath: string): Promise<string> {
  const { data, error } = await supabase.storage
    .from("documents")
    .createSignedUrl(filePath, 60 * 60); // 1 hour valid

  if (error) {
    throw error;
  }
  return data.signedUrl;
}
