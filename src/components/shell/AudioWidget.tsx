"use client";

// ---------------------------------------------------------------------------
// The dark floating equalizer widget pinned bottom-right in Magica.
// Cosmetic only — animated purple bars for visual parity with the reference.
// ---------------------------------------------------------------------------

export function AudioWidget() {
  return (
    <div className="nf-audio" title="Audio">
      <div className="nf-audio__bars">
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className="nf-audio__bar" style={{ animationDelay: `${i * 0.15}s` }} />
        ))}
      </div>
    </div>
  );
}
