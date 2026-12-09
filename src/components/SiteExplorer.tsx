import React, { useState } from 'react';
import { ArrowRight, Compass, Info, Layers, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import { LUNAR_SITE_PRESETS } from '../data/lunarSites';
import { DataProvenanceCategory, LunarSitePreset } from '../types/simulation';

interface SiteExplorerProps {
  activeSiteId: string;
  onSelectSite: (siteId: string) => void;
  onProceedToDashboard: () => void;
}

function getCategoryStyle(cat: DataProvenanceCategory) {
  switch (cat) {
    case 'Measured':
      return 'text-emerald-400';
    case 'Derived':
      return 'text-cyan-300';
    case 'Analogous':
      return 'text-amber-300';
    case 'Hypothetical':
    default:
      return 'text-slate-300';
  }
}

export const SiteExplorer: React.FC<SiteExplorerProps> = ({
  activeSiteId,
  onSelectSite,
  onProceedToDashboard,
}) => {
  const [hoveredCoords, setHoveredCoords] = useState<{
    lat: number;
    lon: number;
    estElevM: number;
  } | null>(null);
  const [psrImgError, setPsrImgError] = useState(false);

  // Interactive Map Zoom, Pan & Scientific Overlays
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });

  const [overlays, setOverlays] = useState({
    elevation: true,
    thermal: true,
    illumination: true,
    psr: true,
  });

  const selectedSite: LunarSitePreset =
    LUNAR_SITE_PRESETS.find((s) => s.id === activeSiteId) ?? LUNAR_SITE_PRESETS[0];

  const handleSvgMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width) * 100;
    const ny = ((e.clientY - rect.top) / rect.height) * 100;
    const dx = nx - 50;
    const dy = ny - 50;
    const dist = Math.min(48, Math.sqrt(dx * dx + dy * dy));
    const lat = Number((-90 + (dist / 48) * 12).toFixed(2));
    const lon = Number((((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360).toFixed(1));
    // Illustrative crater-bowl elevation profile relative to South Pole datum
    const estElevM =
      dist < 13 ? Math.round(-4100 + dist * 290) : Math.round(900 - (dist - 15) * 45);
    setHoveredCoords({ lat, lon, estElevM });

    if (dragging) {
      setPan({
        x: Math.max(-120, Math.min(120, e.clientX - dragStart.x)),
        y: Math.max(-80, Math.min(80, e.clientY - dragStart.y)),
      });
    }
  };

  const resetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  return (
    <div className="mx-auto max-w-[1440px] px-4 sm:px-6 py-8 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-800 pb-6">
        <div>
          <p className="font-mono text-xs tracking-wider text-cyan-400 mb-2">
            LUNAR SITE EXPLORER · DATA PROVENANCE &amp; TOPOGRAPHIC CONTEXT
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
            Lunar Environments &amp; Source Provenance Registry
          </h1>
          <p className="mt-2 max-w-3xl text-sm text-slate-400">
            Every preset explicitly classifies parameter provenance as Measured, Derived, Analogous,
            or Hypothetical. Measurements from analog locations (such as LCROSS Cabeus) are never
            presented as local site assays.
          </p>
        </div>

        <button
          type="button"
          onClick={onProceedToDashboard}
          className="inline-flex items-center gap-2 rounded border border-cyan-400/50 bg-cyan-500 px-5 py-2.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400 transition-colors whitespace-nowrap shrink-0"
        >
          <span>Simulate Selected Site</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Interactive Zoom/Pan Lunar Coordinate Map */}
        <div className="lg:col-span-7 bg-[#0B101B] border border-slate-800 rounded p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Compass className="h-4 w-4 text-cyan-400" aria-hidden="true" />
              <h2 className="font-display text-sm font-semibold text-white">
                Interactive South Pole Schematic &amp; Environmental Overlay Map
              </h2>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(3, Number((z + 0.35).toFixed(2))))}
                aria-label="Zoom in map"
                className="rounded border border-slate-700 bg-[#07090E] p-1.5 text-slate-300 hover:border-cyan-400/50"
              >
                <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(1, Number((z - 0.35).toFixed(2))))}
                aria-label="Zoom out map"
                className="rounded border border-slate-700 bg-[#07090E] p-1.5 text-slate-300 hover:border-cyan-400/50"
              >
                <ZoomOut className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={resetView}
                aria-label="Reset map view"
                className="rounded border border-slate-700 bg-[#07090E] px-2 py-1 text-[11px] font-mono text-slate-300 hover:border-cyan-400/50 inline-flex items-center gap-1"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                <span>{zoom.toFixed(1)}×</span>
              </button>
            </div>
          </div>

          {/* Layer Overlay Toggles */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1 text-slate-400 mr-1">
              <Layers className="h-3.5 w-3.5" aria-hidden="true" />
              Overlays:
            </span>
            {(
              [
                ['elevation', 'LOLA Elevation Contours'],
                ['thermal', 'Diviner Thermal Field'],
                ['illumination', 'Solar Illumination Arc'],
                ['psr', 'PSR Boundaries'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                aria-pressed={overlays[key]}
                onClick={() => setOverlays((o) => ({ ...o, [key]: !o[key] }))}
                className={`px-2.5 py-1 rounded border text-[11px] transition-colors ${
                  overlays[key]
                    ? 'border-cyan-500/40 bg-cyan-500/15 text-cyan-200'
                    : 'border-slate-800 bg-[#07090E] text-slate-400'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div
            className="relative aspect-[16/10] w-full bg-[#07090E] border border-slate-800 rounded overflow-hidden"
            onMouseDown={(e) => {
              setDragging(true);
              setDragStart({ x: e.clientX - pan.x, y: e.clientY - pan.y });
            }}
            onMouseUp={() => setDragging(false)}
            onMouseLeave={() => {
              setDragging(false);
              setHoveredCoords(null);
            }}
          >
            <svg
              viewBox="0 0 100 62"
              className="h-full w-full cursor-crosshair select-none"
              onMouseMove={handleSvgMouseMove}
              role="img"
              aria-label="Interactive zoomable lunar site coordinate map"
            >
              <defs>
                <radialGradient id="thermalField" cx="48%" cy="52%" r="48%">
                  <stop offset="0%" stopColor="#0284C7" stopOpacity="0.28" />
                  <stop offset="35%" stopColor="#0F172A" stopOpacity="0.15" />
                  <stop offset="75%" stopColor="#D97706" stopOpacity="0.14" />
                  <stop offset="100%" stopColor="#07090E" stopOpacity="0" />
                </radialGradient>
                <linearGradient id="illumArc" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#FBBF24" stopOpacity="0.04" />
                  <stop offset="65%" stopColor="#FBBF24" stopOpacity="0.16" />
                  <stop offset="100%" stopColor="#F59E0B" stopOpacity="0.22" />
                </linearGradient>
              </defs>

              <g
                transform={`translate(${50 + pan.x * 0.15}, ${31 + pan.y * 0.15}) scale(${zoom}) translate(-50, -31)`}
              >
                <rect width="100" height="62" fill="#07090E" />

                {overlays.thermal && <rect width="100" height="62" fill="url(#thermalField)" />}
                {overlays.illumination && (
                  <ellipse cx="66" cy="28" rx="30" ry="20" fill="url(#illumArc)" />
                )}

                {/* Elevation Contours (LOLA-informed schematic) */}
                {overlays.elevation && (
                  <g fill="none" stroke="#1E293B" strokeWidth="0.28">
                    <circle cx="50" cy="31" r="10" />
                    <circle cx="50" cy="31" r="16" strokeDasharray="1 0.8" />
                    <circle cx="50" cy="31" r="23" />
                    <circle cx="50" cy="31" r="31" strokeDasharray="1.5 1" />
                    <line x1="50" y1="0" x2="50" y2="62" strokeWidth="0.2" />
                    <line x1="0" y1="31" x2="100" y2="31" strokeWidth="0.2" />
                  </g>
                )}

                {/* PSR Boundary */}
                {overlays.psr && (
                  <g>
                    <ellipse
                      cx="48"
                      cy="33"
                      rx="7.8"
                      ry="6.5"
                      fill="#020617"
                      stroke="#38BDF8"
                      strokeOpacity="0.45"
                      strokeWidth="0.35"
                    />
                    <text
                      x="48"
                      y="33.5"
                      textAnchor="middle"
                      fill="#38BDF8"
                      opacity="0.7"
                      fontSize="1.9"
                      fontFamily="monospace"
                    >
                      PSR &lt;50 K
                    </text>
                  </g>
                )}

                {/* Site Markers */}
                {LUNAR_SITE_PRESETS.map((site) => {
                  const cx = site.mapPosition.x;
                  const cy = (site.mapPosition.y / 100) * 62;
                  const isSelected = site.id === selectedSite.id;
                  return (
                    <g
                      key={site.id}
                      onClick={(ev) => {
                        ev.stopPropagation();
                        onSelectSite(site.id);
                      }}
                      className="cursor-pointer"
                    >
                      {isSelected && (
                        <circle
                          cx={cx}
                          cy={cy}
                          r="3.2"
                          fill="none"
                          stroke="#22D3EE"
                          strokeWidth="0.45"
                        />
                      )}
                      <circle
                        cx={cx}
                        cy={cy}
                        r={isSelected ? '1.7' : '1.3'}
                        fill={
                          site.category === 'psr_interior'
                            ? '#38BDF8'
                            : site.category === 'equatorial_mare'
                              ? '#F59E0B'
                              : site.category === 'custom'
                                ? '#A78BFA'
                                : '#22D3EE'
                        }
                        stroke="#07090E"
                        strokeWidth="0.35"
                      />
                      <text
                        x={cx + 2.4}
                        y={cy + 0.7}
                        fill={isSelected ? '#F8FAFC' : '#94A3B8'}
                        fontSize="2.2"
                        fontFamily="sans-serif"
                        fontWeight={isSelected ? '600' : '400'}
                      >
                        {site.name}
                      </text>
                    </g>
                  );
                })}
              </g>
            </svg>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 text-xs font-mono tabular-nums text-slate-400">
            <span>
              {hoveredCoords
                ? `Cursor: ${hoveredCoords.lat}° lat, ${hoveredCoords.lon}° lon · Est. Elev ${hoveredCoords.estElevM} m`
                : 'Drag to pan · Use controls to zoom · Click marker to load preset'}
            </span>
            <span className="text-[11px] text-slate-400">
              Schematic Polar Projection (Equatorial Mare shown off-pole)
            </span>
          </div>
        </div>

        {/* Selected Site Briefing */}
        <div className="lg:col-span-5 bg-[#0B101B] border border-slate-800 rounded overflow-hidden">
          <div className="relative aspect-[16/9] w-full bg-[#111827]">
            {!psrImgError ? (
              <img
                src="/src/assets/images/lunar_psr_crater_1796735940244.jpg"
                alt="Lunar polar crater rim and shadowed interior basin"
                width={1200}
                height={896}
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                onError={() => setPsrImgError(true)}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="h-full w-full flex flex-col items-center justify-center gap-1.5 bg-gradient-to-br from-[#0B101B] via-[#111827] to-[#07090E] px-6 pb-8 text-center">
                <Compass className="h-5 w-5 text-slate-400" aria-hidden="true" />
                <span className="text-xs font-mono text-slate-400">
                  Lunar polar crater rim and shadowed interior basin
                </span>
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-[#0B101B] via-transparent to-transparent" />
            <div className="absolute bottom-3 left-4 right-4 flex items-baseline justify-between gap-2">
              <h2 className="font-display text-lg font-bold text-white">{selectedSite.name}</h2>
              <span className="font-mono text-xs tabular-nums text-cyan-300">
                {selectedSite.coordinates.lat}°, {selectedSite.coordinates.lon}° ·{' '}
                {selectedSite.coordinates.elevationM} m
              </span>
            </div>
          </div>

          <div className="p-5 space-y-4">
            <div className="flex items-center justify-between gap-2 text-xs font-mono">
              <span className="text-slate-400">{selectedSite.regionLabel}</span>
              <span className={getCategoryStyle(selectedSite.dataStatusSummary)}>
                Primary Class: {selectedSite.dataStatusSummary}
              </span>
            </div>

            <p className="text-sm text-slate-300 leading-relaxed">{selectedSite.description}</p>

            <div className="grid grid-cols-2 gap-3 border-y border-slate-800 py-3 font-mono tabular-nums text-xs">
              <div>
                <span className="text-slate-400 block">Mean Temp / Swing</span>
                <span className="text-slate-100 font-semibold">
                  {selectedSite.defaults.surfaceTempK} K (±{selectedSite.defaults.diurnalAmplitudeK}{' '}
                  K)
                </span>
              </div>
              <div>
                <span className="text-slate-400 block">Illumination / k</span>
                <span className="text-slate-100 font-semibold">
                  {selectedSite.defaults.illuminationPct}% ·{' '}
                  {selectedSite.defaults.thermalConductivityWmK} W/mK
                </span>
              </div>
              <div>
                <span className="text-slate-400 block">Assumed Ice (Ci)</span>
                <span className="text-cyan-300 font-semibold">
                  {(selectedSite.defaults.iceConcentration * 100).toFixed(1)}% wt
                </span>
              </div>
              <div>
                <span className="text-slate-400 block">Bound O₂ / Ilmenite</span>
                <span className="text-amber-300 font-semibold">
                  {(selectedSite.defaults.chemicallyBoundOxygenFraction * 100).toFixed(0)}% ·{' '}
                  {selectedSite.defaults.ilmeniteFractionPct}% FeTiO₃
                </span>
              </div>
            </div>

            <div className="rounded border border-slate-800 bg-[#07090E] p-3 text-xs text-slate-400 space-y-1">
              <div className="flex items-center gap-1.5 font-medium text-slate-200">
                <Info className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                <span>Site Limitations</span>
              </div>
              <p className="leading-relaxed">{selectedSite.uncertaintyNote}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Site Cards Selector */}
      <section aria-label="Lunar site presets">
        <h2 className="sr-only">Lunar Site Selection</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-4">
          {LUNAR_SITE_PRESETS.map((site) => {
            const isSelected = site.id === selectedSite.id;
            return (
              <button
                key={site.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => onSelectSite(site.id)}
                className={`text-left rounded border p-4 transition-colors flex flex-col justify-between ${
                  isSelected
                    ? 'border-cyan-400 bg-cyan-500/10'
                    : 'border-slate-800 bg-[#0B101B] hover:border-slate-700'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 font-mono text-[11px] mb-1">
                    <span className="text-slate-400">
                      {site.coordinates.lat}°, {site.coordinates.lon}°
                    </span>
                    <span className={getCategoryStyle(site.dataStatusSummary)}>
                      {site.dataStatusSummary}
                    </span>
                  </div>
                  <h3 className="font-display text-sm font-semibold text-white">{site.name}</h3>
                  <p className="mt-1 text-xs text-slate-400 line-clamp-2">{site.regionLabel}</p>
                </div>
                <div className="mt-3 pt-2.5 border-t border-slate-800/80 grid grid-cols-2 gap-2 font-mono text-[11px] tabular-nums">
                  <div>
                    <span className="text-slate-400 block">Temp</span>
                    <span className="text-slate-200">{site.defaults.surfaceTempK} K</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Illum</span>
                    <span className="text-slate-200">{site.defaults.illuminationPct}%</span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Data Provenance & Scientific Citation Table */}
      <div className="bg-[#0B101B] border border-slate-800 rounded p-5 space-y-4">
        <div>
          <h2 className="font-display text-base font-semibold text-white">
            Parameter Data Provenance — {selectedSite.name}
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Distinguishing Measured site observations, Derived model products, Analogous location
            references, and Hypothetical assumptions.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400 font-mono">
                <th className="py-2 pr-4 font-medium">Parameter Group</th>
                <th className="py-2 pr-4 font-medium">Category</th>
                <th className="py-2 pr-4 font-medium">Source &amp; Measurement Location</th>
                <th className="py-2 pr-4 font-medium">Period / Resolution</th>
                <th className="py-2 font-medium">Reference &amp; Confidence Note</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {selectedSite.provenance.map((row) => (
                <tr key={row.parameterGroup} className="align-top text-slate-300">
                  <td className="py-3 pr-4 font-medium text-white">{row.parameterGroup}</td>
                  <td
                    className={`py-3 pr-4 font-mono font-semibold ${getCategoryStyle(row.category)}`}
                  >
                    {row.category}
                  </td>
                  <td className="py-3 pr-4">
                    <div className="text-slate-200">{row.sourceName}</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      {row.measurementLocation}
                    </div>
                  </td>
                  <td className="py-3 pr-4 font-mono text-[11px] text-slate-400">
                    <div>{row.observationPeriod}</div>
                    <div className="text-slate-400 mt-0.5">{row.spatialResolution}</div>
                  </td>
                  <td className="py-3 text-slate-400">
                    <div className="text-slate-300">{row.scientificReference}</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">{row.confidenceNote}</div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
