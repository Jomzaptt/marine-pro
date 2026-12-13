import React, { useMemo } from 'react';
import { GeoPoint } from '../types/taxonomy';

interface BathymetricGaugeProps {
  depthMin: number;
  depthMax: number;
}

const ZONES = [
  { label: '透光', range: '0–200M', min: 0, max: 200 },
  { label: '暮光', range: '200–1000M', min: 200, max: 1000 },
  { label: '午夜', range: '1000–4000M', min: 1000, max: 4000 },
  { label: '深渊', range: '4000–6000M', min: 4000, max: 6000 },
  { label: '海沟', range: '6000–11000M', min: 6000, max: 11000 },
];

function depthToPiecewisePct(d: number): number {
  const clamped = Math.max(0, Math.min(11000, d));
  for (let i = 0; i < ZONES.length; i++) {
    const z = ZONES[i];
    if (clamped <= z.max || i === ZONES.length - 1) {
      const local = (clamped - z.min) / (z.max - z.min);
      return (i * 20 + local * 20);
    }
  }
  return 0;
}

export const BathymetricGauge: React.FC<BathymetricGaugeProps> = ({ depthMin, depthMax }) => {
  const startPct = depthToPiecewisePct(depthMin);
  const endPct = Math.max(startPct + 2.5, depthToPiecewisePct(depthMax));

  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between">
        <span className="dna-eyebrow text-[var(--dna-muted)]">BATHYMETRY · 垂直水深带</span>
        <span className="dna-mono text-xs font-medium text-[var(--dna-ink)]">
          {depthMin} – {depthMax} M
        </span>
      </div>

      {/* Architectural Piecewise Bathymetric Bar (0px sharp geometry, zero gradient) */}
      <div className="relative h-6 w-full border border-[var(--dna-border-solid)] bg-[var(--dna-surface-2)]">
        {/* Zone Tick Dividers */}
        {[20, 40, 60, 80].map((pct) => (
          <div
            key={pct}
            style={{ left: `${pct}%` }}
            className="absolute top-0 bottom-0 w-px bg-[var(--dna-border-solid)]"
          />
        ))}
        {/* Active Depth Band */}
        <div
          style={{
            left: `${startPct}%`,
            width: `${Math.min(100 - startPct, endPct - startPct)}%`,
          }}
          className="absolute top-1 bottom-1 bg-[var(--dna-accent)]"
        />
      </div>

      <div className="grid grid-cols-5 text-[10px] dna-mono text-[var(--dna-muted)]">
        {ZONES.map((z) => {
          const active = depthMax >= z.min && depthMin <= z.max;
          return (
            <div
              key={z.label}
              className={active ? 'text-[var(--dna-accent-text)] font-semibold' : ''}
            >
              <div>{z.label}</div>
              <div className="opacity-75">{z.min}m</div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

interface SizeComparatorProps {
  sizeCm: number;
  sizeLabelZh?: string;
}

export const SizeComparator: React.FC<SizeComparatorProps> = ({ sizeCm, sizeLabelZh }) => {
  const refObj = useMemo(() => {
    if (sizeCm < 0.2) return { name: '砂粒 (1 mm)', cm: 0.1 };
    if (sizeCm < 2) return { name: '拇指甲 (1.5 cm)', cm: 1.5 };
    if (sizeCm < 45) return { name: '人手掌 (18 cm)', cm: 18 };
    if (sizeCm < 450) return { name: '潜水员 (175 cm)', cm: 175 };
    return { name: '大型巴士 (12 m)', cm: 1200 };
  }, [sizeCm]);

  const maxVal = Math.max(sizeCm, refObj.cm);
  const spPct = Math.max(3, Math.round((sizeCm / maxVal) * 100));
  const refPct = Math.max(3, Math.round((refObj.cm / maxVal) * 100));

  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-3">
        <span className="dna-eyebrow text-[var(--dna-muted)] shrink-0 whitespace-nowrap">SCALE · 体型参照</span>
        <span className="text-xs text-[var(--dna-ink)] truncate text-right">
          {sizeLabelZh || `${sizeCm} cm`}
        </span>
      </div>
      <div className="space-y-1 text-[11px] dna-mono">
        <div className="flex items-center gap-2">
          <span className="w-16 shrink-0 text-[var(--dna-accent-text)]">本物种</span>
          <div className="flex-1 h-2 bg-[var(--dna-surface-2)]">
            <div style={{ width: `${spPct}%` }} className="h-full bg-[var(--dna-accent)]" />
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-16 shrink-0 text-[var(--dna-muted)] truncate">{refObj.name.split(' ')[0]}</span>
          <div className="flex-1 h-2 bg-[var(--dna-surface-2)]">
            <div style={{ width: `${refPct}%` }} className="h-full bg-[var(--dna-ink)] opacity-45" />
          </div>
        </div>
      </div>
    </div>
  );
};

interface OceanDistributionMapProps {
  points: GeoPoint[];
}

// Minimal low-poly continent silhouettes in 360x180 equirectangular projection (x = lng+180, y = 90-lat)
const CONTINENT_POLYGONS = [
  // North America
  '25,22 72,18 112,28 104,54 88,72 78,80 65,64 42,45',
  // South America
  '96,84 128,92 142,110 124,144 110,148 102,114',
  // Eurasia
  '172,24 228,18 312,24 345,38 315,66 286,78 255,68 228,62 192,52 170,44',
  // Africa
  '164,56 206,56 226,78 214,124 192,126 182,92 162,76',
  // Australia
  '292,108 332,108 336,130 302,132',
  // Antarctica
  '10,166 350,166 350,178 10,178',
];

export const OceanDistributionMap: React.FC<OceanDistributionMapProps> = ({ points }) => {
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between">
        <span className="dna-eyebrow text-[var(--dna-muted)]">GBIF OCCURRENCES · 全球观测点</span>
        <span className="dna-mono text-xs text-[var(--dna-muted)]">
          {String(points.length).padStart(2, '0')} PTS
        </span>
      </div>
      {/* 0px Pure Rectangular Map Plate */}
      <div className="dna-media-frame w-full aspect-[2/1] relative overflow-hidden bg-[#ECE5D5]">
        <svg viewBox="0 0 360 180" className="w-full h-full">
          {/* Latitude / Longitude Graticules */}
          {[60, 120, 180, 240, 300].map((x) => (
            <line key={`mx-${x}`} x1={x} y1={0} x2={x} y2={180} stroke="#CFC2AA" strokeWidth="0.6" />
          ))}
          {[45, 90, 135].map((y) => (
            <line
              key={`my-${y}`}
              x1={0}
              y1={y}
              x2={360}
              y2={y}
              stroke="#CFC2AA"
              strokeWidth={y === 90 ? '0.9' : '0.6'}
              strokeDasharray={y === 90 ? '3 2' : undefined}
            />
          ))}

          {/* Simplified Continent Masses */}
          {CONTINENT_POLYGONS.map((pts, idx) => (
            <polygon
              key={idx}
              points={pts}
              fill="#D9CEB8"
              stroke="#B8A88E"
              strokeWidth="0.7"
            />
          ))}

          {/* Marine Observation Coordinates */}
          {points.map((pt, i) => {
            const cx = Math.max(2, Math.min(358, pt.lng + 180));
            const cy = Math.max(2, Math.min(178, 90 - pt.lat));
            return (
              <g key={i}>
                <circle cx={cx} cy={cy} r={3.4} fill="#8C3A23" opacity={0.25} />
                <circle cx={cx} cy={cy} r={1.8} fill="#8C3A23" />
              </g>
            );
          })}
        </svg>
        {points.length === 0 && (
          <div className="absolute inset-0 flex items-center justify-center text-xs dna-mono text-[var(--dna-muted)]">
            暂无公开坐标记录
          </div>
        )}
      </div>
    </div>
  );
};
