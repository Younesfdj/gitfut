"use client";

import { useState } from "react";
import type { Card } from "@/lib/scoring/types";
import PlayerCard from "./PlayerCard";

const ANGLE = 7;
const SPREAD_CLOSED = 0.48;
const SPREAD_OPEN = 0.67;

interface Props {
  cards: Card[];
  onPick: (login: string) => void;
}

export default function CardFan({ cards, onPick }: Props) {
  const [hover, setHover] = useState<number | null>(null);
  const [open, setOpen] = useState(false);
  const center = (cards.length - 1) / 2;

  return (
    <div className="home-card-fan relative flex min-w-0 flex-[1.12] items-center justify-center">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 flex items-center justify-center max-[860px]:hidden"
      >
        <div className="absolute aspect-square w-[min(330px,76%)] rounded-full border border-white/[0.06]" />
        <div
          className="font-display font-black leading-[.8] text-transparent"
          style={{ fontSize: "clamp(170px,22vw,300px)", WebkitTextStroke: "1.4px rgba(255,255,255,.045)" }}
        >
          99
        </div>
      </div>

      <div
        onMouseLeave={() => {
          setOpen(false);
          setHover(null);
        }}
        className="home-card-stage relative w-full"
      >
        {cards.map((card, i) => {
          const off = i - center;
          const hovered = hover === i;
          const rot = open ? 0 : off * ANGLE;
          const tx = (open ? SPREAD_OPEN : SPREAD_CLOSED) * off;
          const ty = hovered ? -0.19 : open ? -0.02 : Math.abs(off) * 0.076;
          const sc = hovered ? 1.05 : 1;
          return (
            <div
              key={card.login}
              onClick={() => onPick(card.login)}
              onMouseEnter={() => {
                setHover(i);
                setOpen(true);
              }}
              onMouseLeave={() => setHover(null)}
              className="home-fan-card absolute left-1/2 top-[18px] origin-bottom cursor-pointer transition-transform duration-[450ms] ease-[cubic-bezier(.2,.8,.2,1)]"
              style={{
                transform: `translateX(-50%) translate(calc(var(--home-card-width) * ${tx}), calc(var(--home-card-width) * ${ty})) rotate(${rot}deg) scale(${sc})`,
                zIndex: hovered ? 60 : 40 - i * 5,
              }}
            >
              <PlayerCard card={card} />
            </div>
          );
        })}
      </div>
    </div>
  );
}
