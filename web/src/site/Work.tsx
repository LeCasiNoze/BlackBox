import * as React from "react";
import { Play, X } from "lucide-react";

import { BeforeAfter } from "../components/BeforeAfter";
import { MediaDialog } from "../components/MediaDialog";

const PAIRS = [
  { id: "208", car: "Peugeot 208 GT", title: "Habitacle couvert de boue", before: "/showcase/peugeot_208_muddy_before.webp", after: "/showcase/peugeot_208_clean_after.webp" },
  { id: "crossfire-hood", car: "Chrysler Crossfire", title: "Capot noir poli miroir", before: "/showcase/chrysler_crossfire_hood_before.webp", after: "/showcase/chrysler_crossfire_hood_after.webp" },
  { id: "crossfire-driver", car: "Chrysler Crossfire", title: "Poste de conduite en cuir rouge", before: "/showcase/chrysler_crossfire_interior_driver_before.webp", after: "/showcase/chrysler_crossfire_interior_driver_after.webp" },
  { id: "crossfire-pass", car: "Chrysler Crossfire", title: "Côté passager, cuir et moquettes", before: "/showcase/chrysler_crossfire_interior_pass_before.webp", after: "/showcase/chrysler_crossfire_interior_pass_after.webp" },
  { id: "golf-front", car: "Volkswagen Golf 7 GTI", title: "Volant cuir et sièges tartan", before: "/showcase/vw_golf_gti_front_before.webp", after: "/showcase/vw_golf_gti_front_after.webp" },
  { id: "golf-rear", car: "Volkswagen Golf 7 GTI", title: "Places arrière", before: "/showcase/vw_golf_gti_rear_before.webp", after: "/showcase/vw_golf_gti_rear_after.webp" },
];

const REELS = [
  { id: 2, title: "Chevrolet Corvette C8", copy: "Prélavage, polissage et protection" },
  { id: 1, title: "Chrysler Crossfire", copy: "Jantes, cuir et carrosserie noire" },
  { id: 3, title: "Volkswagen Golf 7 GTI", copy: "Mousse, polissage et habitacle" },
];

function ReelCard({ reel, onOpen }: { reel: (typeof REELS)[number]; onOpen: () => void }) {
  const video = React.useRef<HTMLVideoElement>(null);
  React.useEffect(() => {
    const element = video.current;
    if (!element || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) void element.play().catch(() => undefined);
      else element.pause();
    }, { threshold: 0.4 });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return (
    <button className="reel" onClick={onOpen} type="button">
      <video aria-hidden="true" loop muted playsInline poster={`/reel-${reel.id}.webp`} preload="none" ref={video} src={`/reel-${reel.id}-loop.mp4`} tabIndex={-1} />
      <span className="reel-play"><Play aria-hidden="true" fill="currentColor" /></span>
      <span className="reel-copy"><strong>{reel.title}</strong>{reel.copy}</span>
    </button>
  );
}

export function Work() {
  const [selected, setSelected] = React.useState(0);
  const [reel, setReel] = React.useState<(typeof REELS)[number] | null>(null);
  const pair = PAIRS[selected];

  function choose(index: number) {
    if (!document.startViewTransition) return setSelected(index);
    document.startViewTransition(() => setSelected(index));
  }

  return (
    <section aria-labelledby="work-title" className="site-section" id="realisations">
      <div className="site-wrap">
        <div className="section-head">
          <h2 id="work-title">Avant, après</h2>
          <p className="lead">Des voitures passées par l'atelier. Faites glisser la barre pour comparer.</p>
        </div>
        <div className="work">
          <div className="work-stage"><BeforeAfter after={pair.after} before={pair.before} key={pair.id} label={`${pair.car}, ${pair.title}`} /></div>
          <ul className="work-list">
            {PAIRS.map((item, index) => (
              <li key={item.id}>
                <button aria-pressed={index === selected} onClick={() => choose(index)} type="button">
                  <img alt="" height="72" loading="lazy" src={item.after} width="56" />
                  <span><strong>{item.title}</strong>{item.car}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
        <div className="reels">
          {REELS.map((item) => <ReelCard key={item.id} onOpen={() => setReel(item)} reel={item} />)}
        </div>
      </div>
      {reel && (
        <MediaDialog label={reel.title} onClose={() => setReel(null)}>
          <div className="showcase-video">
            <div className="media-toolbar">
              <h3>{reel.title}</h3>
              <button aria-label="Fermer" className="icon-btn" onClick={() => setReel(null)} type="button"><X /></button>
            </div>
            <video autoPlay controls playsInline poster={`/reel-${reel.id}.webp`} src={`/reel-${reel.id}.mp4`} />
          </div>
        </MediaDialog>
      )}
    </section>
  );
}
