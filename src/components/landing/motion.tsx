"use client";

import { useEffect } from "react";

/**
 * Vida de las landings con muy poco JS: con IntersectionObserver marca `data-in` en lo que entra en pantalla
 * (`[data-reveal]` aparece una vez; `[data-play]` deja correr sus bucles solo mientras se ve).
 * Pone `.lp-js` en <html> SOLO si hay JS y no se pidió menos movimiento: sin él, todo se ve quieto y completo.
 */
export function LandingMotion() {
  useEffect(() => {
    if (!("IntersectionObserver" in window) || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const root = document.documentElement;
    const once = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) { e.target.setAttribute("data-in", ""); once.unobserve(e.target); }
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.12 });
    const play = new IntersectionObserver((entries) => {
      for (const e of entries) e.target.toggleAttribute("data-in", e.isIntersecting);
    });
    // Lo que ya se ve al cargar no se esconde (sin parpadeo): solo se anima lo que está por debajo.
    for (const el of document.querySelectorAll("[data-reveal]")) {
      if (el.getBoundingClientRect().top < innerHeight * 0.92) el.setAttribute("data-in", "");
      else once.observe(el);
    }
    for (const el of document.querySelectorAll("[data-play]")) play.observe(el);
    root.classList.add("lp-js");
    return () => { once.disconnect(); play.disconnect(); root.classList.remove("lp-js"); };
  }, []);
  return null;
}
