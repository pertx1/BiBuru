"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

/**
 * Botón fijo abajo en el móvil: aparece cuando el hero (`#lp-hero`) ya no se ve y se esconde al llegar al cierre (`#lp-final`),
 * que ya tiene su propio botón. La página deja hueco debajo del pie para que no tape nada. Sin JS no existe (está el del hero).
 */
export function StickyCta({ href, label }: { href: string; label: string }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const hero = document.getElementById("lp-hero");
    const final = document.getElementById("lp-final");
    if (!hero || !("IntersectionObserver" in window)) return;
    let pastHero = false, atEnd = false;
    const update = () => setShow(pastHero && !atEnd);
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.target === hero) pastHero = !e.isIntersecting && e.boundingClientRect.top < 0;
        else atEnd = e.isIntersecting;
      }
      update();
    });
    io.observe(hero);
    if (final) io.observe(final);
    return () => io.disconnect();
  }, []);
  return (
    <div className="lp-sticky fixed inset-x-0 bottom-0 z-30 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:hidden" data-show={show ? "" : undefined} aria-hidden={!show}>
      <div className="glass mx-auto flex max-w-md items-center gap-3 rounded-full p-1.5 pl-5">
        <span className="min-w-0 flex-1 text-base font-medium leading-tight">Gratis, sin tarjeta</span>
        <Link href={href} tabIndex={show ? 0 : -1} className="key-primary press inline-flex min-h-12 items-center rounded-full px-5 text-base font-semibold">{label}</Link>
      </div>
    </div>
  );
}
