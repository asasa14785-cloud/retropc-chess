import { useCallback, useEffect, useRef, useState } from "react";
import EngineWorker from "../engine/worker?worker&inline";
import type { EngineRequest, EngineResponse } from "../engine/worker";

export interface EngineMove {
  from: string;
  to: string;
  promotion?: string;
  san: string;
  engine: string;
  depth: number;
  score: number;
}

export interface EngineInfo {
  depth: number;
  score: number;
  nodes: number;
  pv: string;
  time: number;
}

export type EngineLevel = 1 | 2 | 3;

export const LEVELS: Record<EngineLevel, { name: string; blurb: string; elo: string }> = {
  1: { name: "NOVICE", blurb: "Shallow search, plays fast and loose.", elo: "~900" },
  2: { name: "CLUB", blurb: "Four ply search with quiescence.", elo: "~1500" },
  3: { name: "MASTER", blurb: "Deep iterative search, full budget.", elo: "~1900" },
};

export function useEngine() {
  const workerRef = useRef<Worker | null>(null);
  const pending = useRef<((m: EngineMove | null) => void) | null>(null);
  const [engineName, setEngineName] = useState("BOOTING");
  const [ready, setReady] = useState(false);
  const [thinking, setThinking] = useState(false);
  const [info, setInfo] = useState<EngineInfo | null>(null);

  useEffect(() => {
    let worker: Worker;
    try {
      worker = new EngineWorker();
    } catch {
      setEngineName("UNAVAILABLE");
      return;
    }
    workerRef.current = worker;

    worker.onmessage = (e: MessageEvent<EngineResponse>) => {
      const msg = e.data;
      switch (msg.type) {
        case "uciok":
          setEngineName(msg.engine.toUpperCase());
          setReady(true);
          break;
        case "readyok":
          setReady(true);
          break;
        case "info":
          setInfo({
            depth: msg.depth,
            score: msg.score,
            nodes: msg.nodes,
            pv: msg.pv,
            time: msg.time,
          });
          break;
        case "bestmove":
          setThinking(false);
          pending.current?.({
            from: msg.from,
            to: msg.to,
            promotion: msg.promotion,
            san: msg.san,
            engine: msg.engine,
            depth: msg.depth,
            score: msg.score,
          });
          pending.current = null;
          break;
        case "error":
          setThinking(false);
          pending.current?.(null);
          pending.current = null;
          break;
      }
    };

    worker.onerror = () => {
      setEngineName("UNAVAILABLE");
      setThinking(false);
      pending.current?.(null);
      pending.current = null;
    };

    const post = (m: EngineRequest) => worker.postMessage(m);
    post({ type: "uci" });
    post({ type: "isready" });

    return () => {
      worker.terminate();
      workerRef.current = null;
    };
  }, []);

  const analyse = useCallback(
    (fen: string, level: EngineLevel): Promise<EngineMove | null> =>
      new Promise((resolve) => {
        const worker = workerRef.current;
        if (!worker) {
          resolve(null);
          return;
        }
        pending.current?.(null);
        pending.current = resolve;
        setThinking(true);
        setInfo(null);
        worker.postMessage({ type: "position", fen } satisfies EngineRequest);
        worker.postMessage({ type: "go", skill: level } satisfies EngineRequest);
      }),
    [],
  );

  const cancel = useCallback(() => {
    workerRef.current?.postMessage({ type: "stop" } satisfies EngineRequest);
    if (pending.current) {
      pending.current(null);
      pending.current = null;
    }
    setThinking(false);
  }, []);

  return { engineName, ready, thinking, info, analyse, cancel };
}
