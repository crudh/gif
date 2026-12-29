/* eslint-disable @next/next/no-img-element */
import { cn } from "@/lib/utils";
import { useState } from "react";

type Status = "loading" | "loaded" | "error";

export const ImageWithPreview = ({
  src,
  previewSrc,
  alt,
  className,
}: {
  src: string;
  previewSrc: string;
  alt?: string;
  className?: string;
}) => {
  const [status, setStatus] = useState<Status>("loading");

  // The image can finish (or fail) before hydration, when onLoad/onError are not yet attached
  const imageRef = (image: HTMLImageElement | null) => {
    if (image?.complete) setStatus(image.naturalWidth > 0 ? "loaded" : "error");
  };

  return (
    <>
      <img
        src={previewSrc}
        alt={alt}
        className={cn(className, {
          hidden: status !== "loading",
        })}
      />
      <img
        ref={imageRef}
        src={src}
        alt={alt}
        onLoad={() => setStatus("loaded")}
        onError={() => setStatus("error")}
        className={cn(className, {
          hidden: status === "loading",
        })}
      />
    </>
  );
};
