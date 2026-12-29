import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import type { Place } from './placeSearch';
import { fetchFrames, forgetOldImages, frameUrl, getImage, noCoverageUrl, radarArea, type RadarFrame, type RadarKind } from './radar';

interface Loaded {
  kind: RadarKind;
  frames: RadarFrame[];
  newestIndex: number;
}

const AT_ONCE = 2;
const REFRESH_MS = 6 * 60_000;

// The radar images around a place. Only the newest one is loaded, until loadAll asks for the rest.
export function useRadar(place: Place, kind: RadarKind) {
  const area = useMemo(() => radarArea(place), [place]);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [images, setImages] = useState<Record<string, string>>({}); // by the time of the frame, with its kind
  const [noCoverage, setNoCoverage] = useState<string | null>(null);
  const [hasFailed, setHasFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const newestRun = useRef(0);
  const keyOf = (from: Loaded, frame: RadarFrame) => `${from.kind} ${from.frames[from.newestIndex].time} ${frame.time}`;

  const loadImage = useCallback(async (from: Loaded, frame: RadarFrame) => {
    const uri = await getImage(frameUrl(from.kind, frame, area), frame.isProjection ? from.frames[from.newestIndex].time : '');
    setImages((known) => ({ ...known, [keyOf(from, frame)]: uri }));
  }, [area]);

  useEffect(() => {
    newestRun.current += 1;
    const run = newestRun.current;
    const load = async () => {
      try {
        const next = { kind, ...await fetchFrames(kind) };
        await loadImage(next, next.frames[next.newestIndex]);
        if (run !== newestRun.current) return;
        setLoaded(next);
        setHasFailed(false);
      } catch {
        if (run === newestRun.current) setHasFailed(true);
      }
    };
    void load();
    const timer = setInterval(() => void load(), REFRESH_MS);
    return () => {
      clearInterval(timer);
      newestRun.current += 1;
    };
  }, [kind, loadImage, attempt]);

  useEffect(() => {
    forgetOldImages();
    getImage(noCoverageUrl(area)).then(setNoCoverage, () => undefined);
  }, [area]);

  const current = loaded?.kind === kind ? loaded : null;
  const loadAll = useCallback(async () => {
    if (!current) return;
    const waiting = [...current.frames];
    const work = async () => {
      // A missing image leaves a gap, and the others still show.
      for (let frame = waiting.shift(); frame; frame = waiting.shift()) await loadImage(current, frame).catch(() => undefined);
    };
    await Promise.all(Array.from({ length: AT_ONCE }, work));
  }, [current, loadImage]);

  const frames = current?.frames ?? [];
  return {
    area, frames, newestIndex: current?.newestIndex ?? 0, noCoverage, hasFailed, loadAll,
    images: current ? frames.map((frame) => images[keyOf(current, frame)] ?? null) : [],
    retry: () => { setHasFailed(false); setAttempt((count) => count + 1); },
  };
}
