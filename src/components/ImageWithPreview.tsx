/* eslint-disable @next/next/no-img-element */
import { cn } from "@/lib/utils";
import { useState } from "react";

type Status = "loading" | "loaded" | "error";

export const ImageWithPreview = ({
  src,
  previewSrc,
  alt,
  aspectRatio,
  className,
}: {
  src: string;
  previewSrc: string;
  alt?: string;
  aspectRatio: number;
  className?: string;
}) => {
  const [status, setStatus] = useState<Status>("loading");

  // The image can finish (or fail) before hydration, when onLoad/onError are not yet attached
  const imageRef = (image: HTMLImageElement | null) => {
    if (image?.complete) setStatus(image.naturalWidth > 0 ? "loaded" : "error");
  };

  // Reserves the space before anything has loaded, and keeps the box the same
  // when switching between images whose dimensions are rounded differently
  const style = { aspectRatio };

  return (
    <>
      <img
        src={previewSrc}
        alt={alt}
        style={style}
        className={cn(className, {
          hidden: status !== "loading",
        })}
      />
      <img
        ref={imageRef}
        src={src}
        alt={alt}
        style={style}
        onLoad={() => setStatus("loaded")}
        onError={() => setStatus("error")}
        className={cn(className, {
          hidden: status === "loading",
        })}
      />
    </>
  );
};
