import type { SVGProps } from "react";

const Svg = (p: SVGProps<SVGSVGElement>) => (
  <svg
    width="20"
    height="20"
    viewBox="0 0 20 20"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    {...p}
  />
);

export const SoundOn = () => (
  <Svg>
    <path d="M3 8v4h3l4 3.5v-11L6 8H3Z" fill="currentColor" stroke="none" />
    <path d="M13 7.2a4 4 0 0 1 0 5.6M15.4 4.8a7.4 7.4 0 0 1 0 10.4" />
  </Svg>
);
export const SoundOff = () => (
  <Svg>
    <path d="M3 8v4h3l4 3.5v-11L6 8H3Z" fill="currentColor" stroke="none" />
    <path d="m13 8 4 4m0-4-4 4" />
  </Svg>
);
export const Wall = () => (
  <Svg>
    <path d="M3 7V3h4M17 7V3h-4M3 13v4h4M17 13v4h-4" />
  </Svg>
);
export const Star = ({ on }: { on: boolean }) => (
  <Svg strokeWidth="1.6">
    <path
      d="m10 2.6 2.2 4.7 5.1.6-3.8 3.5 1 5.1L10 14l-4.5 2.5 1-5.1L2.7 7.9l5.1-.6L10 2.6Z"
      fill={on ? "currentColor" : "none"}
    />
  </Svg>
);
export const Swap = () => (
  <Svg>
    <path d="M4 7h12l-3.5-3.5M16 13H4l3.5 3.5" />
  </Svg>
);
export const Shoe = () => (
  <Svg strokeWidth="1.8">
    <circle cx="11" cy="3.4" r="1.7" fill="currentColor" stroke="none" />
    <path d="M10.6 7.2 9 11.4l3 2.6.8 4M9 11.4 7.6 14 5 17.4M10.6 7.2l-3.2 1.4-.9 2.7M10.6 7.2l2 2.3 2.6.7" />
  </Svg>
);
export const Close = () => (
  <Svg>
    <path d="m5 5 10 10M15 5 5 15" />
  </Svg>
);
// mark from simple-icons (cc0)
export const GitHub = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M12 .3a12 12 0 0 0-3.8 23.4c.6.1.8-.3.8-.6v-2c-3.3.7-4-1.6-4-1.6-.6-1.4-1.4-1.8-1.4-1.8-1-.7.1-.7.1-.7 1.2 0 1.9 1.2 1.9 1.2 1 1.8 2.8 1.3 3.5 1 0-.8.4-1.3.7-1.6-2.7-.3-5.5-1.3-5.5-6 0-1.2.5-2.3 1.3-3.1-.2-.4-.6-1.6 0-3.2 0 0 1-.3 3.4 1.2a11.5 11.5 0 0 1 6 0c2.3-1.5 3.3-1.2 3.3-1.2.6 1.6.2 2.8 0 3.2.9.8 1.3 1.9 1.3 3.2 0 4.6-2.8 5.6-5.5 5.9.5.4.9 1 .9 2.2v3.3c0 .3.1.7.8.6A12 12 0 0 0 12 .3" />
  </svg>
);
