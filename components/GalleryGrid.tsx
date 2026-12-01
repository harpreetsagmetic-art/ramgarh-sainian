"use client";

import type { Locale } from "@/lib/i18n";
import {
  GALLERY_CATEGORIES,
  type GalleryCategory,
  type GalleryImage,
} from "@/lib/supabase";
import {
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import Image from "next/image";
import { useEffect, useMemo, useState } from "react";
import { TransformComponent, TransformWrapper } from "react-zoom-pan-pinch";

export default function GalleryGrid({
  images,
  locale,
  emptyLabel,
}: {
  images: GalleryImage[];
  locale: Locale;
  emptyLabel: string;
}) {
  const [filter, setFilter] = useState<"all" | GalleryCategory>("all");
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const filtered = useMemo(
    () => (filter === "all" ? images : images.filter((i) => i.category === filter)),
    [filter, images],
  );

  const active = activeIndex !== null ? filtered[activeIndex] ?? null : null;

  useEffect(() => {
    if (activeIndex === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setActiveIndex(null);
      else if (e.key === "ArrowRight") {
        setActiveIndex((prev) =>
          prev === null ? null : (prev + 1) % filtered.length,
        );
      } else if (e.key === "ArrowLeft") {
        setActiveIndex((prev) =>
          prev === null ? null : (prev - 1 + filtered.length) % filtered.length,
        );
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [activeIndex, filtered.length]);

  const catLabel = (id: GalleryCategory) => {
    const found = GALLERY_CATEGORIES.find((c) => c.id === id);
    return found ? found[locale] : id;
  };

  const titleOf = (img: GalleryImage) =>
    locale === "pa"
      ? img.title_pa || img.title_en
      : img.title_en || img.title_pa;

  if (images.length === 0) {
    return (
      <div className="rounded-3xl bg-white p-10 text-center shadow-sm">
        <p className="text-navy/70">{emptyLabel}</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Category Filter Tabs */}
      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => {
            setFilter("all");
            setActiveIndex(null);
          }}
          className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
            filter === "all"
              ? "bg-navy text-gold shadow"
              : "bg-white text-navy/80 ring-1 ring-navy/10 hover:bg-navy/5"
          }`}
        >
          {locale === "pa" ? "ਸਭ" : "All"} ({images.length})
        </button>
        {GALLERY_CATEGORIES.map((c) => {
          const count = images.filter((i) => i.category === c.id).length;
          if (count === 0) return null;
          return (
            <button
              key={c.id}
              onClick={() => {
                setFilter(c.id);
                setActiveIndex(null);
              }}
              className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
                filter === c.id
                  ? "bg-navy text-gold shadow"
                  : "bg-white text-navy/80 ring-1 ring-navy/10 hover:bg-navy/5"
              }`}
            >
              {c[locale]} ({count})
            </button>
          );
        })}
      </div>

      {/* Responsive Grid */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
        {filtered.map((img, idx) => {
          const caption = titleOf(img);
          return (
            <button
              key={img.id}
              type="button"
              onClick={() => setActiveIndex(idx)}
              className="group relative aspect-square overflow-hidden rounded-2xl bg-navy/10 text-left shadow-sm ring-1 ring-navy/10 transition hover:shadow-md focus:outline-none focus:ring-2 focus:ring-saffron"
            >
              <Image
                src={img.image_url}
                alt={caption || catLabel(img.category)}
                fill
                sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
                className="object-cover transition duration-300 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-linear-to-t from-navy/80 via-transparent to-transparent opacity-80 transition group-hover:opacity-100" />
              <span className="absolute right-2.5 top-2.5 flex size-8 items-center justify-center rounded-full bg-navy/70 text-white opacity-0 backdrop-blur-xs transition group-hover:opacity-100">
                <ZoomIn size={16} />
              </span>
              <div className="absolute inset-x-0 bottom-0 p-3">
                <span className="inline-block rounded-md bg-gold/90 px-2 py-0.5 text-[10px] font-bold text-navy">
                  {catLabel(img.category)}
                </span>
                {caption && (
                  <p className="mt-1 line-clamp-1 text-xs font-medium text-white sm:text-sm">
                    {caption}
                  </p>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {/* Full-Screen Zoom & Pan Lightbox */}
      {active && activeIndex !== null && (
        <div
          className="fixed inset-0 z-50 flex flex-col bg-black/95 text-white"
          role="dialog"
          aria-modal="true"
        >
          <TransformWrapper
            key={active.id}
            initialScale={1}
            minScale={1}
            maxScale={5}
            centerOnInit
            doubleClick={{ mode: "toggle", step: 2 }}
          >
            {({ zoomIn, zoomOut, resetTransform }) => (
              <>
                {/* Top Controls */}
                <div className="z-10 flex items-center justify-between px-4 py-3">
                  <span className="text-xs font-medium text-white/75">
                    {activeIndex + 1} / {filtered.length} · {catLabel(active.category)}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => zoomOut()}
                      aria-label="Zoom out"
                      className="rounded-full bg-white/10 p-2 hover:bg-white/20"
                    >
                      <ZoomOut size={18} />
                    </button>
                    <button
                      type="button"
                      onClick={() => zoomIn()}
                      aria-label="Zoom in"
                      className="rounded-full bg-white/10 p-2 hover:bg-white/20"
                    >
                      <ZoomIn size={18} />
                    </button>
                    <button
                      type="button"
                      onClick={() => resetTransform()}
                      aria-label="Reset zoom"
                      className="rounded-full bg-white/10 p-2 hover:bg-white/20"
                    >
                      <RotateCcw size={18} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveIndex(null)}
                      aria-label="Close"
                      className="ml-2 rounded-full bg-white/15 p-2 hover:bg-white/30"
                    >
                      <X size={20} />
                    </button>
                  </div>
                </div>

                {/* Zoomable Image Canvas */}
                <div className="relative flex flex-1 items-center justify-center overflow-hidden">
                  <TransformComponent
                    wrapperStyle={{ width: "100%", height: "100%" }}
                    contentStyle={{
                      width: "100%",
                      height: "100%",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={active.image_url}
                      alt={titleOf(active) || catLabel(active.category)}
                      className="max-h-[82vh] max-w-[94vw] select-none object-contain"
                    />
                  </TransformComponent>

                  {filtered.length > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          setActiveIndex(
                            (activeIndex - 1 + filtered.length) % filtered.length,
                          )
                        }
                        aria-label="Previous photo"
                        className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full bg-black/60 p-2.5 text-white hover:bg-black/80"
                      >
                        <ChevronLeft size={24} />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setActiveIndex((activeIndex + 1) % filtered.length)
                        }
                        aria-label="Next photo"
                        className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-black/60 p-2.5 text-white hover:bg-black/80"
                      >
                        <ChevronRight size={24} />
                      </button>
                    </>
                  )}
                </div>

                {/* Caption */}
                <div className="px-4 py-3 text-center">
                  {titleOf(active) && (
                    <p className="text-sm font-medium text-white">{titleOf(active)}</p>
                  )}
                  <p className="mt-0.5 text-[11px] text-white/50">
                    {locale === "pa"
                      ? "ਜ਼ੂਮ ਕਰਨ ਲਈ ਡਬਲ-ਟੈਪ ਜਾਂ ਪਿੰਚ ਕਰੋ"
                      : "Double-tap or pinch to zoom"}
                  </p>
                </div>
              </>
            )}
          </TransformWrapper>
        </div>
      )}
    </div>
  );
}
