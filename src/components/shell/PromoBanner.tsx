"use client";

import { useEffect, useState } from "react";
import { Clock } from "lucide-react";

// ---------------------------------------------------------------------------
// Magica's red promo banner. Purely cosmetic for parity with the reference.
// The countdown is a local decrementing timer (resets on reload) — there's no
// real offer behind it.
// ---------------------------------------------------------------------------

function format(total: number) {
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(h)}h ${pad(m)}m ${pad(s)}s`;
}

export function PromoBanner() {
  const [seconds, setSeconds] = useState(9 * 3600 + 22 * 60 + 3);

  useEffect(() => {
    const id = setInterval(
      () => setSeconds((s) => (s > 0 ? s - 1 : 0)),
      1000,
    );
    return () => clearInterval(id);
  }, []);

  return (
    <div className="nf-promo">
      <span className="nf-promo__text">
        Pay once, get a <b>LIFETIME</b> deal forever — <b>for only $499</b>
        <span className="nf-promo__timer">
          <Clock size={14} /> {format(seconds)}
        </span>
      </span>
      <button className="nf-promo__cta">Click here</button>
    </div>
  );
}
