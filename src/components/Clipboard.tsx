"use client";

import { useState } from "react";
import { handleShared } from "@/actions";
import { IconClipboard } from "@/icons/IconClipboard";
import type { Gif } from "@/types/Gif";
import { toast } from "sonner";

export const Clipboard = ({
  gif,
  searchTerm,
}: {
  gif: Gif;
  searchTerm?: string;
}) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(gif.shareUrl);
    } catch (error) {
      console.error("Failed to copy", error);
      toast.error("Couldn't copy", {
        description: "The GIF link could not be copied to the clipboard",
      });
      return;
    }

    setCopied(true);
    setTimeout(() => setCopied(false), 1000);
    toast("Copied!", {
      description: "The GIF link is now in the clipboard",
      icon: <IconClipboard />,
    });

    try {
      await handleShared(gif.slug, searchTerm);
    } catch (error) {
      console.error("Failed to register share", error);
    }
  };

  const conditionalClipboardStyles = copied
    ? "transition ease-in duration-500 ring-yellow-400"
    : "ring-black";

  return (
    <button
      type="button"
      aria-label="Copy gif share link to clipboard"
      className={`absolute w-8 h-8 p-1 bg-black rounded-lg bottom-2 right-2 ring-2 ring-inset hover:cursor-pointer ${conditionalClipboardStyles}`}
      onClick={handleCopy}
    >
      <IconClipboard />
    </button>
  );
};
