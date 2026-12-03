'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';

/**
 * Scrolling banner strip that pauses while it is pressed or touched (hover pausing is handled in CSS by the caller),
 * and also while it is off-screen or the tab is hidden, so its transform animation never runs unseen.
 */
export function Marquee({ className, children }: { className: string; children: ReactNode }) {
  const [held, setHeld] = useState(false);
  const [unseen, setUnseen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let onScreen = true;
    const update = () => setUnseen(!onScreen || document.visibilityState !== 'visible');
    const io = new IntersectionObserver(([e]) => {
      onScreen = e.isIntersecting;
      update();
    });
    io.observe(el);
    document.addEventListener('visibilitychange', update);
    return () => {
      io.disconnect();
      document.removeEventListener('visibilitychange', update);
    };
  }, []);
  const release = () => setHeld(false);
  return (
    <div ref={ref} className={className} data-held={held || unseen || undefined} onPointerDown={() => setHeld(true)} onPointerUp={release} onPointerCancel={release} onPointerLeave={release} aria-hidden="true">
      {children}
    </div>
  );
}
