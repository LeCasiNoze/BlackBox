import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import { motion, useReducedMotion } from "framer-motion";

export function ActiveNavIndicator({ id }: { id: string }) {
  const reducedMotion = useReducedMotion();
  return <motion.span aria-hidden="true" className="nav-active-indicator"
    layoutId={reducedMotion ? undefined : id}
    transition={{ type: "spring", stiffness: 440, damping: 38 }} />;
}

/** Animate the step without remounting its inputs or delaying interaction. */
export function JourneyStep({ step, children, className = "mt-5 space-y-4" }: { step: number; children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const previous = useRef(step);
  const reduced = useReducedMotion();
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const direction = step >= previous.current ? 1 : -1;
    if (step !== previous.current) {
      const panel = element.closest('.client-quote-panel');
      panel?.scrollTo({ top: 0, behavior: 'instant' });
      const heading = element.querySelector<HTMLElement>('h1, h4');
      heading?.setAttribute('tabindex', '-1');
      heading?.focus({ preventScroll: true });
      // Long booking steps can leave the next heading outside the viewport.
      if (!panel && heading) {
        const bounds = heading.getBoundingClientRect();
        if (bounds.top < 16 || bounds.bottom > window.innerHeight - 100) {
          heading.scrollIntoView({ block: 'start', behavior: 'instant' });
        }
      }
    }
    previous.current = step;
    if (reduced) return;
    const animations = Array.from(element.children).map((child, index) => child.animate(
      [{ opacity: 0, transform: `translateX(${direction * 18}px) translateY(6px)` }, { opacity: 1, transform: 'none' }],
      { duration: 420, delay: index * 55, fill: 'backwards', easing: 'cubic-bezier(.22,1,.36,1)' },
    ));
    return () => animations.forEach(animation => animation.cancel());
  }, [step, reduced]);
  return <div ref={ref} className={`journey-step ${className}`}>{children}</div>;
}

/** Reveal fresh view blocks; never transform containers holding fixed overlays. */
export function InterfaceMotion({ scope, identity }: { scope: string; identity: string }) {
  useEffect(() => {
    const root = document.querySelector(scope);
    if (!root) return;
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const animations = new Set<Animation>();
    let observer: IntersectionObserver | undefined;

    const stop = () => {
      observer?.disconnect();
      animations.forEach((animation) => animation.cancel());
      animations.clear();
    };
    const start = () => {
      stop();
      if (preference.matches || !('IntersectionObserver' in window)) return;
      observer = new IntersectionObserver((entries) => {
        let order = 0;
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          observer?.unobserve(entry.target);
          const animation = entry.target.animate(
            [{ opacity: 0, transform: "translateY(12px)" }, { opacity: 1, transform: "none" }],
            { duration: 420, delay: Math.min(order++ * 65, 260), fill: 'backwards', easing: "cubic-bezier(.22,1,.36,1)" },
          );
          animations.add(animation);
          animation.onfinish = () => animations.delete(animation);
        });
      }, { threshold: 0.12 });
      root.querySelectorAll('.admin-section-heading, :scope > section h2').forEach((target) => observer?.observe(target));
    };
    start();
    preference.addEventListener("change", start);
    return () => {
      stop();
      preference.removeEventListener("change", start);
    };
  }, [scope, identity]);
  return null;
}
