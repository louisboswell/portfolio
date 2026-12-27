import Image, { type ImageLoaderProps } from "next/image";

import type { SanityImage } from "@/lib/sanity";

export function sanityLoader({ src, width, quality }: ImageLoaderProps) {
  return `${src}?w=${width}&q=${quality ?? 80}&fit=max&auto=format`;
}

/** The part of the picture to keep in view when it is cropped. */
function focus({ hotspot }: SanityImage) {
  return hotspot ? `${hotspot.x * 100}% ${hotspot.y * 100}%` : "50% 50%";
}

export function Artwork({ image }: { image: SanityImage }) {
  return (
    <figure className="mx-auto w-full max-w-md px-5 sm:px-0">
      <div className="relative aspect-[3/2] overflow-hidden bg-muted">
        <Image
          loader={sanityLoader}
          src={image.url}
          alt={image.alt ?? ""}
          fill
          priority
          sizes="(min-width: 40rem) 28rem, 100vw"
          className="object-cover"
          style={{ objectPosition: focus(image) }}
        />
      </div>
      {image.caption && (
        <figcaption className="mt-3 text-center text-sm text-muted-foreground">
          {image.caption}
        </figcaption>
      )}
    </figure>
  );
}

export function Portrait({ image, name }: { image: SanityImage; name: string }) {
  return (
    <Image
      loader={sanityLoader}
      src={image.url}
      alt={image.alt ?? name}
      width={72}
      height={72}
      className="size-18 rounded-full object-cover"
      style={{ objectPosition: focus(image) }}
    />
  );
}
