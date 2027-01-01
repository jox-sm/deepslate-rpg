import Image from "next/image";
import { cn } from "@/lib/utils";

interface FittedImageProps {
  src: string;
  alt: string;
  className?: string;
  containerClassName?: string;
  aspectRatio?: string;
  fit?: "cover" | "contain" | "fill";
  priority?: boolean;
  quality?: number;
  showOverlay?: boolean;
  sizes?: string;
  /** Supabase URL of the ~10KB WebP shown under the full image while it loads. */
  tinyImageUrl?: string;
}

export function FittedImage({
  src,
  alt,
  className,
  containerClassName,
  aspectRatio = "4/3",
  fit = "cover",
  priority = false,
  quality = 85,
  showOverlay = false,
  tinyImageUrl,
  sizes = "(max-width: 768px) 100vw, 50vw",
}: FittedImageProps) {
  const fitClass =
    fit === "cover"
      ? "object-cover"
      : fit === "contain"
        ? "object-contain"
        : "object-fill";

  // A CSS background starts downloading as soon as the card mounts — it is
  // not gated by next/image's IntersectionObserver, so the tiny preview wins
  // the race against the full image when the user scrolls in.
  const previewStyle = tinyImageUrl
    ? {
        backgroundImage: `url(${JSON.stringify(tinyImageUrl)})`,
        backgroundSize: "cover" as const,
        backgroundPosition: "center" as const,
      }
    : {};

  return (
    <div
      className={cn("relative w-full overflow-hidden bg-bg-surface", containerClassName)}
      style={{ aspectRatio, ...previewStyle }}
    >
      {tinyImageUrl && (
        <div aria-hidden className="pointer-events-none absolute inset-0 backdrop-blur-sm" />
      )}
      <Image
        src={src}
        alt={alt}
        fill
        className={cn(fitClass, className)}
        sizes={sizes}
        priority={priority}
        quality={quality}
      />
      {showOverlay && (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent"
        />
      )}
    </div>
  );
}
