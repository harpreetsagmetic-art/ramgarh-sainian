import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export type GalleryCategory = "gurudwara" | "village" | "events";

export type GalleryImage = {
  id: string;
  image_url: string;
  storage_path: string;
  title_pa: string;
  title_en: string;
  category: GalleryCategory;
  created_at: string;
};

export const GALLERY_CATEGORIES: {
  id: GalleryCategory;
  pa: string;
  en: string;
}[] = [
  { id: "gurudwara", pa: "ਗੁਰਦੁਆਰਾ ਸਾਹਿਬ", en: "Gurudwara Sahib" },
  { id: "village", pa: "ਪਿੰਡ", en: "Village" },
  { id: "events", pa: "ਸਮਾਗਮ / ਦਿਹਾੜੇ", en: "Events" },
];

export function createSupabaseClient(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return createClient(url, key);
}

export async function getGalleryImages(): Promise<GalleryImage[]> {
  const supabase = createSupabaseClient();
  if (!supabase) return [];

  const { data, error } = await supabase
    .from("gallery_images")
    .select("id, image_url, storage_path, title_pa, title_en, category, created_at")
    .order("created_at", { ascending: false });

  if (error || !data) return [];
  return data as GalleryImage[];
}
