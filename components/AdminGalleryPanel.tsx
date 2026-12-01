"use client";

import AdminShell, { ADMIN_NAV_ITEMS, type AdminTabId } from "@/components/AdminShell";
import {
  createSupabaseClient,
  GALLERY_CATEGORIES,
  type GalleryCategory,
  type GalleryImage,
} from "@/lib/supabase";
import type { Session } from "@supabase/supabase-js";
import {
  Check,
  CheckCircle2,
  Copy,
  ImagePlus,
  Loader2,
  Lock,
  Pencil,
  Search,
  Sparkles,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import Image from "next/image";
import { useCallback, useEffect, useMemo, useState } from "react";

type QueuedFile = {
  id: string;
  file: File;
  previewUrl: string;
};

async function compressImage(file: File): Promise<{ blob: Blob; ext: string; type: string }> {
  const bitmap = await createImageBitmap(file);
  const maxDim = 1920;
  let { width, height } = bitmap;
  if (width > maxDim || height > maxDim) {
    if (width >= height) {
      height = Math.round((height * maxDim) / width);
      width = maxDim;
    } else {
      width = Math.round((width * maxDim) / height);
      height = maxDim;
    }
  }

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return { blob: file, ext: file.name.split(".").pop() || "jpg", type: file.type };
  }
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  const webpBlob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/webp", 0.85),
  );
  if (webpBlob && webpBlob.size > 0) {
    return { blob: webpBlob, ext: "webp", type: "image/webp" };
  }

  const jpgBlob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", 0.85),
  );
  return {
    blob: jpgBlob ?? file,
    ext: "jpg",
    type: "image/jpeg",
  };
}

export default function AdminGalleryPanel() {
  const supabase = useMemo(() => createSupabaseClient(), []);

  const [session, setSession] = useState<Session | null>(null);
  const [authLoading, setAuthLoading] = useState(() => Boolean(supabase));
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [loggingIn, setLoggingIn] = useState(false);

  const [activeTab, setActiveTab] = useState<AdminTabId>("gallery");

  const [images, setImages] = useState<GalleryImage[]>([]);
  const [loadingImages, setLoadingImages] = useState(false);
  const [filterCat, setFilterCat] = useState<"all" | GalleryCategory>("all");
  const [searchQuery, setSearchQuery] = useState("");

  const [queue, setQueue] = useState<QueuedFile[]>([]);
  const [dragOver, setDragOver] = useState(false);
  const [category, setCategory] = useState<GalleryCategory>("gurudwara");
  const [titlePa, setTitlePa] = useState("");
  const [titleEn, setTitleEn] = useState("");
  const [uploading, setUploading] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editCategory, setEditCategory] = useState<GalleryCategory>("gurudwara");
  const [editTitlePa, setEditTitlePa] = useState("");
  const [editTitleEn, setEditTitleEn] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  const loadImages = useCallback(async () => {
    if (!supabase) return;
    setLoadingImages(true);
    const { data, error } = await supabase
      .from("gallery_images")
      .select("id, image_url, storage_path, title_pa, title_en, category, created_at")
      .order("created_at", { ascending: false });
    if (!error && data) {
      setImages(data as GalleryImage[]);
    }
    setLoadingImages(false);
  }, [supabase]);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setAuthLoading(false);
      if (data.session) loadImages();
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      if (nextSession) loadImages();
    });
    return () => sub.subscription.unsubscribe();
  }, [supabase, loadImages]);

  useEffect(() => {
    return () => {
      queue.forEach((q) => URL.revokeObjectURL(q.previewUrl));
    };
  }, [queue]);

  function addFilesToQueue(incoming: FileList | File[]) {
    const items = Array.from(incoming)
      .filter((f) => f.type.startsWith("image/"))
      .map((file) => ({
        id: `${file.name}-${file.size}-${Math.random().toString(36).slice(2, 7)}`,
        file,
        previewUrl: URL.createObjectURL(file),
      }));
    if (items.length) {
      setQueue((prev) => [...prev, ...items]);
      setStatusMsg("");
      setErrorMsg("");
    }
  }

  function removeQueuedFile(id: string) {
    setQueue((prev) => {
      const target = prev.find((q) => q.id === id);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((q) => q.id !== id);
    });
  }

  async function revalidateGallery(accessToken: string) {
    await fetch("/api/gallery/revalidate", {
      method: "POST",
      headers: { Authorization: `Bearer ${accessToken}` },
    }).catch(() => null);
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase) return;
    setLoggingIn(true);
    setLoginError("");
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setLoggingIn(false);
    if (error) setLoginError(error.message);
  }

  async function handleLogout() {
    if (!supabase) return;
    await supabase.auth.signOut();
    setImages([]);
  }

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase || !session || queue.length === 0) return;

    setUploading(true);
    setErrorMsg("");
    setStatusMsg("");

    try {
      for (let i = 0; i < queue.length; i++) {
        const { file } = queue[i];
        setStatusMsg(`Compressing & uploading ${i + 1} of ${queue.length}...`);

        const { blob, ext, type } = await compressImage(file);
        const safeName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
        const storagePath = `${category}/${safeName}`;

        const { error: upErr } = await supabase.storage
          .from("gallery")
          .upload(storagePath, blob, { contentType: type, upsert: false });

        if (upErr) throw upErr;

        const { data: pub } = supabase.storage.from("gallery").getPublicUrl(storagePath);

        const { error: dbErr } = await supabase.from("gallery_images").insert({
          image_url: pub.publicUrl,
          storage_path: storagePath,
          title_pa: titlePa.trim(),
          title_en: titleEn.trim(),
          category,
        });

        if (dbErr) throw dbErr;
      }

      await revalidateGallery(session.access_token);
      const uploadedCount = queue.length;
      queue.forEach((q) => URL.revokeObjectURL(q.previewUrl));
      setQueue([]);
      setTitlePa("");
      setTitleEn("");
      setStatusMsg(`Uploaded ${uploadedCount} photo(s) and refreshed live gallery!`);
      await loadImages();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  }

  async function handleDelete(img: GalleryImage) {
    if (!supabase || !session) return;
    if (!confirm("Delete this photo from the gallery?")) return;

    setDeletingId(img.id);
    setErrorMsg("");
    try {
      await supabase.storage.from("gallery").remove([img.storage_path]);
      const { error } = await supabase.from("gallery_images").delete().eq("id", img.id);
      if (error) throw error;
      await revalidateGallery(session.access_token);
      setImages((prev) => prev.filter((item) => item.id !== img.id));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Delete failed");
    } finally {
      setDeletingId(null);
    }
  }

  async function handleCopyUrl(img: GalleryImage) {
    await navigator.clipboard.writeText(img.image_url).catch(() => null);
    setCopiedId(img.id);
    setTimeout(() => setCopiedId((cur) => (cur === img.id ? null : cur)), 1500);
  }

  function startEdit(img: GalleryImage) {
    setEditingId(img.id);
    setEditCategory(img.category);
    setEditTitlePa(img.title_pa);
    setEditTitleEn(img.title_en);
    setErrorMsg("");
  }

  async function saveEdit(id: string) {
    if (!supabase || !session) return;
    setSavingEdit(true);
    setErrorMsg("");
    try {
      const nextPa = editTitlePa.trim();
      const nextEn = editTitleEn.trim();
      const { error } = await supabase
        .from("gallery_images")
        .update({ category: editCategory, title_pa: nextPa, title_en: nextEn })
        .eq("id", id);
      if (error) throw error;
      await revalidateGallery(session.access_token);
      setImages((prev) =>
        prev.map((item) =>
          item.id === id
            ? { ...item, category: editCategory, title_pa: nextPa, title_en: nextEn }
            : item,
        ),
      );
      setEditingId(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Update failed");
    } finally {
      setSavingEdit(false);
    }
  }

  const visibleImages = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return images.filter((img) => {
      if (filterCat !== "all" && img.category !== filterCat) return false;
      if (!q) return true;
      return (
        img.title_pa.toLowerCase().includes(q) ||
        img.title_en.toLowerCase().includes(q) ||
        img.category.toLowerCase().includes(q)
      );
    });
  }, [images, filterCat, searchQuery]);

  if (!supabase) {
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center">
        <h1 className="text-xl font-bold text-navy">Supabase Not Configured</h1>
        <p className="mt-2 text-sm text-navy/70">
          Add <code>NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
          <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> to your environment variables.
        </p>
      </div>
    );
  }

  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="animate-spin text-navy" size={32} />
      </div>
    );
  }

  if (!session) {
    return (
      <div className="flex min-h-screen items-center justify-center px-4">
        <form
          onSubmit={handleLogin}
          className="w-full max-w-sm space-y-5 rounded-3xl bg-white p-7 shadow-xl ring-1 ring-navy/10 sm:p-8"
        >
          <div className="flex flex-col items-center text-center">
            <div className="flex size-12 items-center justify-center rounded-2xl bg-navy text-gold">
              <Lock size={22} />
            </div>
            <h1 className="mt-3 text-xl font-bold text-navy">Ramgarh Sainian Admin</h1>
            <p className="text-xs text-navy/60">Sign in to manage website content</p>
          </div>

          {loginError && (
            <p className="rounded-xl bg-red-50 px-3 py-2 text-xs text-red-700">{loginError}</p>
          )}

          <div className="space-y-3">
            <input
              type="email"
              required
              autoComplete="email"
              placeholder="Admin Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl border border-navy/15 px-4 py-3 text-sm outline-none focus:border-navy"
            />
            <input
              type="password"
              required
              autoComplete="current-password"
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl border border-navy/15 px-4 py-3 text-sm outline-none focus:border-navy"
            />
          </div>

          <button
            type="submit"
            disabled={loggingIn}
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-navy py-3 text-sm font-semibold text-gold transition active:scale-95 disabled:opacity-60"
          >
            {loggingIn ? <Loader2 size={18} className="animate-spin" /> : "Sign In"}
          </button>
        </form>
      </div>
    );
  }

  return (
    <AdminShell
      activeTab={activeTab}
      onTabChange={setActiveTab}
      userEmail={session.user.email ?? "Admin"}
      onLogout={handleLogout}
    >
      {activeTab !== "gallery" ? (
        <div className="rounded-3xl bg-white p-8 text-center shadow-sm ring-1 ring-navy/10">
          <div className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-gold/25 text-navy">
            <Sparkles size={22} />
          </div>
          <h2 className="mt-3 text-lg font-bold text-navy">
            {ADMIN_NAV_ITEMS.find((i) => i.id === activeTab)?.label} Module — Coming Soon
          </h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-navy/65">
            This admin dashboard is modularly structured so new tools like village notices,
            upcoming events, and site settings can be added here anytime.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Overview Stats */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-navy/10">
              <p className="text-xs font-medium text-navy/60">Total Photos</p>
              <p className="mt-1 text-2xl font-bold text-navy">{images.length}</p>
            </div>
            {GALLERY_CATEGORIES.map((c) => (
              <div key={c.id} className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-navy/10">
                <p className="truncate text-xs font-medium text-navy/60">{c.en}</p>
                <p className="mt-1 text-2xl font-bold text-navy">
                  {images.filter((i) => i.category === c.id).length}
                </p>
              </div>
            ))}
          </div>

          {/* Upload Card */}
          <form
            onSubmit={handleUpload}
            className="space-y-4 rounded-3xl bg-white p-4 shadow-sm ring-1 ring-navy/10 sm:p-6"
          >
            <div className="flex items-center gap-2 text-base font-bold text-navy sm:text-lg">
              <ImagePlus size={20} className="text-saffron" />
              Upload Photos
            </div>

            {statusMsg && (
              <div className="flex items-center gap-2 rounded-xl bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">
                <CheckCircle2 size={18} className="shrink-0" />
                <span>{statusMsg}</span>
              </div>
            )}
            {errorMsg && (
              <div className="rounded-xl bg-red-50 px-4 py-2.5 text-sm text-red-700">{errorMsg}</div>
            )}

            <label
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                if (e.dataTransfer.files?.length) addFilesToQueue(e.dataTransfer.files);
              }}
              className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed p-6 text-center transition sm:p-8 ${
                dragOver
                  ? "border-saffron bg-saffron/10"
                  : "border-navy/20 bg-slate-50/70 hover:border-saffron"
              }`}
            >
              <Upload size={26} className="text-navy/60" />
              <span className="text-sm font-semibold text-navy">
                Tap to select or drag &amp; drop photos
              </span>
              <span className="text-xs text-navy/55">
                Auto-resized &amp; WebP compressed for fast mobile loading
              </span>
              <input
                type="file"
                accept="image/*"
                multiple
                onChange={(e) => {
                  if (e.target.files?.length) addFilesToQueue(e.target.files);
                  e.target.value = "";
                }}
                className="hidden"
              />
            </label>

            {/* Staged Previews */}
            {queue.length > 0 && (
              <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-5">
                {queue.map((q) => (
                  <div
                    key={q.id}
                    className="relative aspect-square overflow-hidden rounded-xl bg-slate-100 ring-1 ring-navy/10"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={q.previewUrl}
                      alt={q.file.name}
                      className="size-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => removeQueuedFile(q.id)}
                      aria-label="Remove file"
                      className="absolute right-1 top-1 rounded-full bg-black/70 p-1 text-white"
                    >
                      <X size={13} />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="grid gap-3 md:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-navy/70">Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as GalleryCategory)}
                  className="min-h-[44px] w-full rounded-xl border border-navy/15 bg-white px-3 py-2.5 text-sm outline-none focus:border-navy"
                >
                  {GALLERY_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.en} ({c.pa})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-navy/70">
                  Caption (Punjabi — Optional)
                </label>
                <input
                  type="text"
                  placeholder="ਉਦਾਹਰਨ: ਗੁਰਦੁਆਰਾ ਸਾਹਿਬ"
                  value={titlePa}
                  onChange={(e) => setTitlePa(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-navy/15 px-3 py-2.5 text-sm outline-none focus:border-navy"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-navy/70">
                  Caption (English — Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Gurudwara Sahib"
                  value={titleEn}
                  onChange={(e) => setTitleEn(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-navy/15 px-3 py-2.5 text-sm outline-none focus:border-navy"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={uploading || queue.length === 0}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-navy px-6 py-3 text-sm font-semibold text-gold transition active:scale-95 disabled:opacity-50 sm:w-auto"
            >
              {uploading ? <Loader2 size={18} className="animate-spin" /> : <Upload size={18} />}
              {uploading
                ? "Uploading..."
                : queue.length > 0
                  ? `Upload ${queue.length} Photo(s)`
                  : "Upload to Gallery"}
            </button>
          </form>

          {/* Manage Existing Photos */}
          <section className="space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-navy sm:text-lg">
                  Manage Photos ({visibleImages.length})
                </h2>
                {loadingImages && <Loader2 size={16} className="animate-spin text-navy/60" />}
              </div>

              <div className="flex flex-col gap-2 sm:flex-row">
                <div className="relative">
                  <Search
                    size={15}
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-navy/40"
                  />
                  <input
                    type="search"
                    placeholder="Search caption..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="min-h-[40px] w-full rounded-xl border border-navy/15 bg-white pl-9 pr-3 text-sm outline-none focus:border-navy sm:w-48"
                  />
                </div>
                <select
                  value={filterCat}
                  onChange={(e) => setFilterCat(e.target.value as "all" | GalleryCategory)}
                  className="min-h-[40px] rounded-xl border border-navy/15 bg-white px-3 text-sm outline-none focus:border-navy"
                >
                  <option value="all">All Categories</option>
                  {GALLERY_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.en}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {visibleImages.length === 0 && !loadingImages ? (
              <p className="rounded-2xl bg-white p-8 text-center text-sm text-navy/60 shadow-sm">
                No matching photos found.
              </p>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                {visibleImages.map((img) => (
                  <div
                    key={img.id}
                    className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-navy/10"
                  >
                    <div className="relative aspect-square bg-slate-100">
                      <Image
                        src={img.image_url}
                        alt={img.title_en || img.title_pa || "Gallery photo"}
                        fill
                        sizes="(max-width: 768px) 50vw, 25vw"
                        className="object-cover"
                      />
                      <span className="absolute left-2 top-2 rounded-lg bg-navy/85 px-2 py-0.5 text-[10px] font-semibold uppercase text-gold">
                        {img.category}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-1.5 p-2.5 sm:p-3">
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-navy">
                          {img.title_pa || img.title_en || "—"}
                        </p>
                        {img.title_pa && img.title_en && (
                          <p className="truncate text-[11px] text-navy/60">{img.title_en}</p>
                        )}
                      </div>
                      <div className="flex shrink-0 items-center">
                        <button
                          type="button"
                          onClick={() => startEdit(img)}
                          aria-label="Edit photo"
                          className="rounded-lg p-1.5 text-navy/60 hover:bg-slate-100"
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCopyUrl(img)}
                          aria-label="Copy image URL"
                          className="rounded-lg p-1.5 text-navy/60 hover:bg-slate-100"
                        >
                          {copiedId === img.id ? (
                            <Check size={15} className="text-emerald-600" />
                          ) : (
                            <Copy size={15} />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(img)}
                          disabled={deletingId === img.id}
                          aria-label="Delete photo"
                          className="rounded-lg p-1.5 text-red-600 hover:bg-red-50 disabled:opacity-50"
                        >
                          {deletingId === img.id ? (
                            <Loader2 size={15} className="animate-spin" />
                          ) : (
                            <Trash2 size={15} />
                          )}
                        </button>
                      </div>
                    </div>
                    {editingId === img.id && (
                      <div className="space-y-2 border-t border-navy/10 bg-slate-50 p-2.5">
                        <select
                          value={editCategory}
                          onChange={(e) => setEditCategory(e.target.value as GalleryCategory)}
                          className="w-full rounded-lg border border-navy/15 bg-white px-2 py-1.5 text-xs outline-none focus:border-navy"
                        >
                          {GALLERY_CATEGORIES.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.en} ({c.pa})
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          placeholder="Punjabi caption"
                          value={editTitlePa}
                          onChange={(e) => setEditTitlePa(e.target.value)}
                          className="w-full rounded-lg border border-navy/15 bg-white px-2 py-1.5 text-xs outline-none focus:border-navy"
                        />
                        <input
                          type="text"
                          placeholder="English caption"
                          value={editTitleEn}
                          onChange={(e) => setEditTitleEn(e.target.value)}
                          className="w-full rounded-lg border border-navy/15 bg-white px-2 py-1.5 text-xs outline-none focus:border-navy"
                        />
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => saveEdit(img.id)}
                            disabled={savingEdit}
                            className="flex flex-1 items-center justify-center gap-1 rounded-lg bg-navy py-1.5 text-xs font-semibold text-gold disabled:opacity-50"
                          >
                            {savingEdit ? <Loader2 size={12} className="animate-spin" /> : "Save"}
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="rounded-lg border border-navy/15 bg-white px-2.5 py-1.5 text-xs text-navy/70"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </AdminShell>
  );
}
