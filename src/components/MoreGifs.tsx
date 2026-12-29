"use client";

import {
  startTransition,
  useActionState,
  useEffect,
  useRef,
  useState,
} from "react";
import type { Gif, GifsResult } from "@/types/Gif";
import { useIntersectionObserver } from "@/hooks/useIntersectionObserver";
import { GifPreview } from "@/components/GifPreview";
import { Loading } from "./Loading";
import { toast } from "sonner";

export const MoreGifs = ({
  searchTerm,
  initialResult,
  onMoreGifs,
}: {
  searchTerm?: string;
  initialResult: GifsResult;
  onMoreGifs: (next?: string) => Promise<GifsResult>;
}) => {
  const [next, setNext] = useState<string | undefined>(initialResult.next);
  const onLoadMoreRef = useRef<() => void>(null);

  const [gifs, onLoadMore, isPending] = useActionState<Gif[]>(
    async (previousState) => {
      try {
        const newGifsResult = await onMoreGifs(next);

        setNext(newGifsResult.next);
        return [...previousState, ...newGifsResult.gifs];
      } catch {
        toast.error("Failed to load more!", {
          description: "No more GIFs could be loaded",
          duration: 300000,
          action: {
            label: "Try again",
            onClick: () => onLoadMoreRef.current?.(),
          },
        });

        return previousState;
      }
    },
    [],
  );

  useEffect(() => {
    onLoadMoreRef.current = onLoadMore;
  }, [onLoadMore]);

  const intersectionRef = useIntersectionObserver<HTMLDivElement>(
    () => {
      if (isPending || !next) return;

      startTransition(onLoadMore);
    },
    {
      // Start loading before the user reaches the bottom
      rootMargin: "800px 0px",
      // Check again after each batch, since it might not have filled the screen.
      // A failed load keeps the same array, so it is not retried in a loop.
      observeKey: gifs,
    },
  );

  return (
    <>
      {gifs.map((gif, index) => (
        <GifPreview
          key={`${gif.id}-${index}`}
          gif={gif}
          searchTerm={searchTerm}
        />
      ))}
      <div ref={intersectionRef} className="flex justify-center w-full p-8">
        <Loading isLoading={isPending} />
      </div>
    </>
  );
};
