import { useEffect, useState, useCallback } from "react";
import { api } from "../services/dataSource";

const MAX_ITEMS = 50;
const EOF = [0x45, 0x4f, 0x46];

export type LivePodEvent = {
  id: number;
  at: number;
  type: "data" | "eof";
  size: number;
  payloadHex: string;
};

function isEofChunk(chunk: Uint8Array): boolean {
  return (
    chunk.length === EOF.length &&
    chunk[0] === EOF[0] &&
    chunk[1] === EOF[1] &&
    chunk[2] === EOF[2]
  );
}

function toHex(chunk: Uint8Array): string {
  return Array.from(chunk)
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

export function usePodData() {
  const [chunks, setChunks] = useState<Uint8Array[]>([]);
  const [liveEvents, setLiveEvents] = useState<LivePodEvent[]>([]);

  useEffect(() => {
    let nextId = 1;

    const unsubscribe = api.pod.onData((chunk) => {
      setChunks((prev) => {
        const next = [...prev, chunk];
        return next.slice(-MAX_ITEMS);
      });

      const event: LivePodEvent = {
        id: nextId++,
        at: Date.now(),
        type: isEofChunk(chunk) ? "eof" : "data",
        size: chunk.length,
        payloadHex: toHex(chunk),
      };

      setLiveEvents((prev) => {
        const next = [...prev, event];
        return next.slice(-MAX_ITEMS);
      });
    });

    return unsubscribe;
  }, []);

  const clear = useCallback(() => {
    setChunks([]);
    setLiveEvents([]);
  }, []);

  return {
    chunks,
    clear,
    liveEvents,
  };
}

export function useLiveEvents(_podState?: string) {
  const { liveEvents, clear } = usePodData();

  return {
    liveEvents,
    clearEvents: clear,
  };
}