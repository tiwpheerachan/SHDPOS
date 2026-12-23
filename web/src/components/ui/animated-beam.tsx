"use client";

// Animated Beam by Dot: https://bydot.co/component/animated-beam

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { motion, useInView, useReducedMotion } from "framer-motion";

// ─── Layout registry ─────────────────────────────────────────────────────────

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface BeamContextValue {
  register: (id: string, node: HTMLElement | null) => void;
  boxes: Record<string, Box>;
  size: { width: number; height: number };
  /** False when offscreen, so pulses stop costing frames */
  inView: boolean;
}

const BeamContext = createContext<BeamContextValue | null>(null);

function useBeamContext(component: string) {
  const ctx = useContext(BeamContext);
  if (!ctx) throw new Error(`<${component}> must be placed inside <BeamCanvas>.`);
  return ctx;
}

const half = (n: number) => Math.round(n * 2) / 2;

function sameBoxes(a: Record<string, Box>, b: Record<string, Box>) {
  const keys = Object.keys(b);
  if (keys.length !== Object.keys(a).length) return false;
  return keys.every((k) => {
    const p = a[k];
    const q = b[k];
    return p && p.x === q.x && p.y === q.y && p.width === q.width && p.height === q.height;
  });
}

export interface BeamCanvasProps {
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
}

/**
 * Positioned container for a beam diagram. Measures every <BeamNode> inside it and re-measures
 * whenever the container or a node resizes or the content changes, so beams follow any responsive
 * layout — a row on desktop can become a stack on mobile and the beams re-route themselves.
 */
export function BeamCanvas({ children, className, style }: BeamCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const nodes = useRef(new Map<string, HTMLElement>());
  const observer = useRef<ResizeObserver | null>(null);
  const frame = useRef(0);
  const [boxes, setBoxes] = useState<Record<string, Box>>({});
  const [size, setSize] = useState({ width: 0, height: 0 });
  const inView = useInView(containerRef, { margin: "120px" });

  // Batched to one read per frame, however many observers fire
  const measure = useCallback(() => {
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      const container = containerRef.current;
      if (!container) return;
      const origin = container.getBoundingClientRect();
      // Undo any CSS scale on an ancestor (e.g. a shrunken thumbnail): SVG coordinates are unscaled
      const scale = container.offsetWidth ? origin.width / container.offsetWidth : 1;
      const next: Record<string, Box> = {};
      nodes.current.forEach((el, id) => {
        const r = el.getBoundingClientRect();
        next[id] = {
          x: half((r.left - origin.left) / scale),
          y: half((r.top - origin.top) / scale),
          width: half(r.width / scale),
          height: half(r.height / scale),
        };
      });
      setBoxes((prev) => (sameBoxes(prev, next) ? prev : next));
      setSize((prev) =>
        prev.width === container.offsetWidth && prev.height === container.offsetHeight
          ? prev
          : { width: container.offsetWidth, height: container.offsetHeight }
      );
    });
  }, []);

  const register = useCallback(
    (id: string, node: HTMLElement | null) => {
      const previous = nodes.current.get(id);
      if (previous && previous !== node) observer.current?.unobserve(previous);
      if (node) {
        nodes.current.set(id, node);
        observer.current?.observe(node);
      } else if (previous) {
        nodes.current.delete(id);
      }
      measure();
    },
    [measure]
  );

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const resize = new ResizeObserver(measure);
    observer.current = resize;
    resize.observe(container);
    nodes.current.forEach((node) => resize.observe(node));
    // Nodes can move without resizing when content around them changes
    const mutations = new MutationObserver(measure);
    mutations.observe(container, { childList: true, subtree: true });
    window.addEventListener("resize", measure);
    document.fonts?.addEventListener("loadingdone", measure);
    measure();
    return () => {
      cancelAnimationFrame(frame.current);
      resize.disconnect();
      mutations.disconnect();
      observer.current = null;
      window.removeEventListener("resize", measure);
      document.fonts?.removeEventListener("loadingdone", measure);
    };
  }, [measure]);

  const value = useMemo(() => ({ register, boxes, size, inView }), [register, boxes, size, inView]);

  return (
    <div ref={containerRef} className={className} style={{ position: "relative", ...style }}>
      <BeamContext.Provider value={value}>{children}</BeamContext.Provider>
    </div>
  );
}

export interface BeamNodeProps {
  /** Name beams use to connect to this node */
  id: string;
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
}

/** Any element a beam can start or end at. Sits above the beams, so lines tuck in behind it. */
export function BeamNode({ id, children, className, style }: BeamNodeProps) {
  const { register } = useBeamContext("BeamNode");
  const ref = useCallback((node: HTMLDivElement | null) => register(id, node), [register, id]);
  return (
    <div ref={ref} className={className} style={{ position: "relative", zIndex: 1, ...style }}>
      {children}
    </div>
  );
}

// ─── Beam ────────────────────────────────────────────────────────────────────

export type BeamVariant = "curve" | "step" | "straight";
export type BeamOrientation = "auto" | "horizontal" | "vertical";

interface PathOptions {
  variant: BeamVariant;
  orientation: BeamOrientation;
  bend: number;
  cornerRadius: number;
}

/** Path between two node centres, plus its end points for the colour gradient */
function beamPath(a: Box, b: Box, { variant, orientation, bend, cornerRadius }: PathOptions) {
  const x1 = a.x + a.width / 2;
  const y1 = a.y + a.height / 2;
  const x2 = b.x + b.width / 2;
  const y2 = b.y + b.height / 2;
  const dx = x2 - x1;
  const dy = y2 - y1;
  // "auto" follows the layout: side-by-side nodes connect horizontally, stacked nodes vertically
  const vertical = orientation === "vertical" || (orientation === "auto" && Math.abs(dy) > Math.abs(dx));
  const ends = { x1, y1, x2, y2 };

  if (variant === "straight" || (vertical ? dx === 0 : dy === 0)) {
    return { d: `M${x1} ${y1} L${x2} ${y2}`, ...ends };
  }

  if (variant === "curve") {
    // S-curve with tangents along the flow direction, like a node editor
    const d = vertical
      ? `M${x1} ${y1} C${x1} ${y1 + dy * bend} ${x2} ${y2 - dy * bend} ${x2} ${y2}`
      : `M${x1} ${y1} C${x1 + dx * bend} ${y1} ${x2 - dx * bend} ${y2} ${x2} ${y2}`;
    return { d, ...ends };
  }

  // Step: out along the flow axis, across at the elbow (placed by `bend`), then in; rounded corners
  const sx = Math.sign(dx) || 1;
  const sy = Math.sign(dy) || 1;
  if (vertical) {
    const mid = y1 + dy * bend;
    const r = Math.min(cornerRadius, Math.abs(mid - y1), Math.abs(y2 - mid), Math.abs(dx) / 2);
    const d = `M${x1} ${y1} L${x1} ${mid - sy * r} Q${x1} ${mid} ${x1 + sx * r} ${mid} L${x2 - sx * r} ${mid} Q${x2} ${mid} ${x2} ${mid + sy * r} L${x2} ${y2}`;
    return { d, ...ends };
  }
  const mid = x1 + dx * bend;
  const r = Math.min(cornerRadius, Math.abs(mid - x1), Math.abs(x2 - mid), Math.abs(dy) / 2);
  const d = `M${x1} ${y1} L${mid - sx * r} ${y1} Q${mid} ${y1} ${mid} ${y1 + sy * r} L${mid} ${y2 - sy * r} Q${mid} ${y2} ${mid + sx * r} ${y2} L${x2} ${y2}`;
  return { d, ...ends };
}

export interface BeamProps {
  /** id of the <BeamNode> the beam starts at */
  from: string;
  /** id of the <BeamNode> the beam ends at */
  to: string;
  variant?: BeamVariant;
  /** Which way curves and steps flow; "auto" picks from where the nodes sit */
  orientation?: BeamOrientation;
  /** Curve tension, or where the step's elbow sits between the nodes (0–1) */
  bend?: number;
  /** Corner radius of step beams, in px */
  cornerRadius?: number;
  /** Seconds for one pulse to travel the beam */
  duration?: number;
  /** Seconds before the first pulse */
  delay?: number;
  /** Pulses travelling the beam at once, evenly spaced */
  pulses?: number;
  /** Pulse length as a fraction of the beam (0–1) */
  pulseLength?: number;
  /** Send pulses from `to` back to `from` */
  reverse?: boolean;
  /** Line width in px */
  thickness?: number;
  colorFrom?: string;
  colorTo?: string;
  /** Colour of the resting line; "currentColor" follows the surrounding text colour */
  trackColor?: string;
  trackOpacity?: number;
  /** Soft light around the pulse */
  glow?: boolean;
  className?: string;
}

/**
 * Animated connector between two <BeamNode>s: a faint track with light pulses running along it.
 * With reduced motion the beam is drawn once, fully lit, without movement.
 */
export function Beam({
  from,
  to,
  variant = "step",
  orientation = "auto",
  bend = 0.5,
  cornerRadius = 12,
  duration = 1.7,
  delay = 0,
  pulses = 1,
  pulseLength = 0.25,
  reverse = false,
  thickness = 1,
  colorFrom = "#FF5A1F",
  colorTo = "#FFC46B",
  trackColor = "currentColor",
  trackOpacity = 0.1,
  glow = false,
  className,
}: BeamProps) {
  const { boxes, size, inView } = useBeamContext("Beam");
  const reduceMotion = useReducedMotion() ?? false;
  const uid = useId().replace(/:/g, "");
  const a = boxes[from];
  const b = boxes[to];
  if (!a || !b || !size.width) return null;

  const { d, x1, y1, x2, y2 } = beamPath(a, b, {
    variant,
    orientation,
    bend: Math.min(1, Math.max(0, bend)),
    cornerRadius,
  });
  const gradientId = `beam-gradient-${uid}`;
  const glowId = `beam-glow-${uid}`;
  const length = Math.min(1, Math.max(0.02, pulseLength));
  const count = Math.max(1, Math.round(pulses));
  // Pulses enter just before the start and leave just past the end
  const start = reverse ? 1 : -length;
  const end = reverse ? -length : 1;

  const pulse = (i: number, glowLayer: boolean) => (
    <motion.path
      key={`${glowLayer ? "glow" : "core"}-${i}`}
      d={d}
      fill="none"
      stroke={`url(#${gradientId})`}
      strokeWidth={glowLayer ? thickness * 3 : thickness}
      strokeLinecap="round"
      opacity={glowLayer ? 0.55 : 1}
      filter={glowLayer ? `url(#${glowId})` : undefined}
      initial={{ pathLength: length, pathOffset: start }}
      animate={{ pathOffset: end }}
      transition={{ duration, delay: delay + (i * duration) / count, ease: "linear", repeat: Infinity }}
    />
  );

  return (
    <svg
      aria-hidden
      className={className}
      width={size.width}
      height={size.height}
      viewBox={`0 0 ${size.width} ${size.height}`}
      style={{ position: "absolute", inset: 0, overflow: "visible", pointerEvents: "none", zIndex: 0 }}
    >
      <defs>
        {/* Colour runs from the pulse's starting node to its destination */}
        <linearGradient id={gradientId} gradientUnits="userSpaceOnUse" x1={x1} y1={y1} x2={x2} y2={y2}>
          <stop offset="0" stopColor={reverse ? colorTo : colorFrom} />
          <stop offset="1" stopColor={reverse ? colorFrom : colorTo} />
        </linearGradient>
        {glow && (
          <filter id={glowId} x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation={thickness * 1.5} />
          </filter>
        )}
      </defs>

      <path d={d} fill="none" stroke={trackColor} strokeOpacity={trackOpacity} strokeWidth={thickness} strokeLinecap="round" />

      {reduceMotion ? (
        <path d={d} fill="none" stroke={`url(#${gradientId})`} strokeWidth={thickness} strokeLinecap="round" opacity={0.9} />
      ) : (
        inView && (
          // Keyed on the timing so changed settings restart the pulses cleanly
          <g key={`${duration}-${delay}-${count}-${length}-${reverse}`}>
            {glow && Array.from({ length: count }, (_, i) => pulse(i, true))}
            {Array.from({ length: count }, (_, i) => pulse(i, false))}
          </g>
        )
      )}
    </svg>
  );
}

// ─── Ready-made workflow ─────────────────────────────────────────────────────

const iconProps = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.75,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  width: "100%",
  height: "100%",
  "aria-hidden": true,
};

/** Built-in icons for the default workflow boxes, and the Dot mark for the hub */
export const BeamIcons = {
  bolt: () => (
    <svg {...iconProps}>
      <path d="M13 2 4 14h7l-1 8 9-12h-7z" />
    </svg>
  ),
  form: () => (
    <svg {...iconProps}>
      <rect x="5" y="3" width="14" height="18" rx="2" />
      <path d="M9 8h6M9 12h6M9 16h4" />
    </svg>
  ),
  clock: () => (
    <svg {...iconProps}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </svg>
  ),
  message: () => (
    <svg {...iconProps}>
      <path d="M4 5h16v11h-9l-5 4v-4H4z" />
    </svg>
  ),
  mail: () => (
    <svg {...iconProps}>
      <rect x="3" y="6" width="18" height="12" rx="1.5" />
      <path d="m3 7 9 6 9-6" />
    </svg>
  ),
  database: () => (
    <svg {...iconProps}>
      <ellipse cx="12" cy="6" rx="7" ry="3" />
      <path d="M5 6v12c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 12c0 1.7 3.1 3 7 3s7-1.3 7-3" />
    </svg>
  ),
  dot: () => (
    <svg viewBox="0 0 88 104" fill="currentColor" width="100%" height="100%" aria-hidden>
      <rect x="48" width="16" height="95" />
      <rect y="104" width="16" height="64" transform="rotate(-90 0 104)" />
      <path d="M16 80H0V60C0 48.9543 8.95431 40 20 40H80V56H20C17.7909 56 16 57.7909 16 60V80Z" />
      <rect x="72" y="88" width="16" height="16" rx="8" />
    </svg>
  ),
};

const DEFAULT_INPUT_ICONS = [BeamIcons.bolt, BeamIcons.form, BeamIcons.clock];
const DEFAULT_OUTPUT_ICONS = [BeamIcons.message, BeamIcons.mail, BeamIcons.database];

/** A logo: an image URL, or any element such as an inline SVG or icon component */
export type BeamLogo = string | ReactNode;

export interface BeamWorkflowProps extends Omit<BeamProps, "from" | "to" | "delay" | "className"> {
  /** Logo in the centre box; defaults to the Dot mark */
  hubLogo?: BeamLogo;
  /** One logo per input box (left, or top when stacked). Empty entries and "" keep the built-in icon. */
  inputLogos?: (BeamLogo | undefined)[];
  /** One logo per output box (right, or bottom when stacked) */
  outputLogos?: (BeamLogo | undefined)[];
  /** Hub logo height in px */
  hubSize?: number;
  /** Other logos' height in px */
  iconSize?: number;
  /** Box background */
  nodeColor?: string;
  nodeBorderColor?: string;
  /** Colour of the built-in icons */
  iconColor?: string;
  /** Colour of the default Dot mark */
  hubColor?: string;
  /** Stack inputs, hub and outputs vertically when narrower than this, in px */
  stackBelow?: number;
  /** Seconds before the first pulses */
  delay?: number;
  className?: string;
  style?: CSSProperties;
}

/**
 * Inputs → hub → outputs, ready to drop in. Every incoming pulse leaves together and reaches the
 * hub at the same moment; the outgoing pulses then leave together and arrive together. Lays out in
 * a row, and stacks vertically in narrow containers, with the beams re-routing to match. Styled
 * inline, so it needs no CSS framework.
 */
export function BeamWorkflow({
  hubLogo,
  inputLogos,
  outputLogos,
  hubSize = 36,
  iconSize = 20,
  nodeColor = "#111114",
  nodeBorderColor = "rgba(255,255,255,0.1)",
  iconColor = "#E4E4E7",
  hubColor = "#FFF9F9",
  stackBelow = 576,
  delay = 0,
  duration = 1.7,
  className,
  style,
  ...beam
}: BeamWorkflowProps) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [stacked, setStacked] = useState(false);

  // Responds to the component's own width, not the window's, so it works in any column or frame
  useEffect(() => {
    const node = rootRef.current;
    if (!node) return;
    const observer = new ResizeObserver(([entry]) => setStacked(entry.contentRect.width < stackBelow));
    observer.observe(node);
    return () => observer.disconnect();
  }, [stackBelow]);

  const inputs = inputLogos?.length ? inputLogos : DEFAULT_INPUT_ICONS.map(() => undefined);
  const outputs = outputLogos?.length ? outputLogos : DEFAULT_OUTPUT_ICONS.map(() => undefined);
  const scale = stacked ? 0.85 : 1;

  const node = (id: string, rawLogo: BeamLogo | undefined, Fallback: () => ReactNode, size: number, ratio: number, color: string) => {
    const logoSize = size * scale;
    // An empty string (e.g. a cleared image control in Framer) keeps the built-in icon
    const logo = typeof rawLogo === "string" && !rawLogo.trim() ? undefined : rawLogo;
    return (
      <BeamNode
        key={id}
        id={id}
        style={{
          width: logoSize * ratio,
          height: logoSize * ratio,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0,
          background: nodeColor,
          border: `1px solid ${nodeBorderColor}`,
          color,
          boxShadow: "0 10px 24px -12px rgba(0,0,0,0.6)",
        }}
      >
        {typeof logo === "string" ? (
          // eslint-disable-next-line @next/next/no-img-element -- any image URL the user passes
          <img src={logo} alt="" style={{ height: logoSize, maxWidth: logoSize * 1.4, objectFit: "contain" }} />
        ) : (
          <span style={{ display: "flex", width: logoSize, height: logoSize }}>{logo ?? <Fallback />}</span>
        )}
      </BeamNode>
    );
  };

  const column: CSSProperties = { display: "flex", flexDirection: stacked ? "row" : "column", gap: 24 };

  return (
    <div ref={rootRef} className={className} style={{ width: "100%", height: "100%", ...style }}>
      <BeamCanvas style={{ width: "100%", height: "100%" }}>
        <div
          style={{
            height: "100%",
            display: "flex",
            flexDirection: stacked ? "column" : "row",
            alignItems: "center",
            justifyContent: "center",
            gap: stacked ? 48 : "clamp(48px, 12%, 144px)",
            padding: "40px 24px",
            boxSizing: "border-box",
          }}
        >
          <div style={column}>
            {inputs.map((logo, i) =>
              node(`input-${i}`, logo, DEFAULT_INPUT_ICONS[i % DEFAULT_INPUT_ICONS.length], iconSize, 2.8, iconColor)
            )}
          </div>
          {node("hub", hubLogo, BeamIcons.dot, hubSize, 2.2, hubColor)}
          <div style={column}>
            {outputs.map((logo, i) =>
              node(`output-${i}`, logo, DEFAULT_OUTPUT_ICONS[i % DEFAULT_OUTPUT_ICONS.length], iconSize, 2.8, iconColor)
            )}
          </div>
        </div>
        {inputs.map((_, i) => (
          <Beam key={`in-${i}`} from={`input-${i}`} to="hub" {...beam} duration={duration} delay={delay} />
        ))}
        {outputs.map((_, i) => (
          <Beam key={`out-${i}`} from="hub" to={`output-${i}`} {...beam} duration={duration} delay={delay + duration} />
        ))}
      </BeamCanvas>
    </div>
  );
}

export default BeamWorkflow;
