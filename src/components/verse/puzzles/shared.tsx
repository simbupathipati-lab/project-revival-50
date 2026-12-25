import { useEffect, useState } from "react";

export function usePuzzleClock(paused: boolean, reset = 0) {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => { setSeconds(0); }, [reset]);
  useEffect(() => {
    if (paused) return;
    const i = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(i);
  }, [paused]);
  return seconds;
}

export function PuzzleHud({ items }: { items: [string, string | number][] }) {
  return (
    <div className="hud">
      {items.map(([title, value]) => (
        <div key={title}>
          <small>{title}</small>
          <strong {...(title === "SCORE" ? { "data-testid": "game-score" } : {})}>{value}</strong>
        </div>
      ))}
    </div>
  );
}
