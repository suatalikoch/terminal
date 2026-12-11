import React, { useState, useEffect, useMemo, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid
} from 'recharts';
import {
  Building2,
  MapPin,
  Plus,
  Trash2,
  TrendingUp,
  Wallet,
  Percent,
  Download,
  LocateFixed,
  Search,
  Home,
  Maximize2,
  Minimize2
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { AnimateInView } from './AnimateInView';
import { RoundedBarCursor } from './RoundedBarCursor';
import { LiquidGlassChartTooltip, LiquidGlassLayer } from './LiquidGlass';
import { GlassPopover } from './GlassOverlay';
import { SwipeToDeleteRow, useUndoToast } from './AppleMotion';
import { currencySymbol, formatCurrency } from '../utils/format';
import { convertCurrency, useFxRates } from '../utils/fx';
import { downloadCsv } from '../utils/exportUtils';
import { readStorage } from '../utils/storage';
import { hapticTap } from '../utils/haptics';

import {
  RealEstateTab,
  PropertyAsset,
  RE_STORAGE_KEY,
  DEFAULT_PROPERTIES
} from '../utils/workspaceStats';
export type { RealEstateTab, PropertyAsset };



interface RealEstateViewProps {
  activeTab: RealEstateTab;
  currency?: string;
  onRealEstateChanged?: () => void;
}

export const RealEstateView: React.FC<RealEstateViewProps> = ({
  activeTab,
  currency = 'EUR',
  onRealEstateChanged
}) => {
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';
  const [mapFullscreen, setMapFullscreen] = useState(false);
  const [addPropOpen, setAddPropOpen] = useState(false);
  const curr = currencySymbol(currency);
  const fmt = (n: number) => formatCurrency(n, currency, 0);
  const fmtDec = (n: number) => formatCurrency(n, currency, 2);
  const fxRates = useFxRates();
  const { showUndo } = useUndoToast();

  const [properties, setProperties] = useState<PropertyAsset[]>(() =>
    readStorage<PropertyAsset[]>(RE_STORAGE_KEY, DEFAULT_PROPERTIES)
  );

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);

  // Add Property Form
  const [name, setName] = useState('');
  const [propType, setPropType] = useState<PropertyAsset['type']>('RENTAL');
  const [location, setLocation] = useState('');
  const [lat, setLat] = useState('42.6977');
  const [lng, setLng] = useState('23.3219');
  const [purchasePrice, setPurchasePrice] = useState('');
  const [currentValue, setCurrentValue] = useState('');
  const [mortgageRemaining, setMortgageRemaining] = useState('0');
  const [monthlyRent, setMonthlyRent] = useState('0');
  const [monthlyMortgage, setMonthlyMortgage] = useState('0');
  const [monthlyExpenses, setMonthlyExpenses] = useState('0');
  const [areaSqm, setAreaSqm] = useState('60');
  const [geocoding, setGeocoding] = useState(false);

  const isFirstEffect = useRef(true);
  const onChangedRef = useRef(onRealEstateChanged);
  onChangedRef.current = onRealEstateChanged;

  useEffect(() => {
    localStorage.setItem(RE_STORAGE_KEY, JSON.stringify(properties));
    if (isFirstEffect.current) {
      isFirstEffect.current = false;
      return;
    }
    onChangedRef.current?.();
  }, [properties]);

  const metrics = useMemo(() => {
    let totalValue = 0;
    let totalMortgage = 0;
    let totalPurchase = 0;
    let totalRent = 0;
    let totalCosts = 0;
    let totalNoiAnnual = 0;

    const enriched = properties.map((p) => {
      const srcCurr = p.currency || 'EUR';
      const cv = (v: number) => convertCurrency(v, srcCurr, currency, fxRates);
      const currentValueConv = cv(p.currentValue);
      const purchasePriceConv = cv(p.purchasePrice);
      const mortgageRemainingConv = cv(p.mortgageRemaining);
      const monthlyRentConv = cv(p.monthlyRent);
      const monthlyMortgageConv = cv(p.monthlyMortgage);
      const monthlyExpensesConv = cv(p.monthlyExpenses);

      const equity = currentValueConv - mortgageRemainingConv;
      const equityPct = currentValueConv > 0 ? Math.max(0, Math.min(100, (equity / currentValueConv) * 100)) : 0;
      const gainPct = purchasePriceConv > 0 ? ((currentValueConv - purchasePriceConv) / purchasePriceConv) * 100 : 0;
      const netMonthly = monthlyRentConv - monthlyMortgageConv - monthlyExpensesConv;
      const noiAnnual = (monthlyRentConv - monthlyExpensesConv) * 12;
      const capRate = currentValueConv > 0 && monthlyRentConv > 0 ? (noiAnnual / currentValueConv) * 100 : 0;
      const pricePerSqm = p.areaSqm > 0 ? currentValueConv / p.areaSqm : 0;

      totalValue += currentValueConv;
      totalMortgage += mortgageRemainingConv;
      totalPurchase += purchasePriceConv;
      totalRent += monthlyRentConv;
      totalCosts += monthlyMortgageConv + monthlyExpensesConv;
      totalNoiAnnual += Math.max(0, noiAnnual);

      return {
        ...p,
        purchasePrice: purchasePriceConv,
        currentValue: currentValueConv,
        mortgageRemaining: mortgageRemainingConv,
        monthlyRent: monthlyRentConv,
        monthlyMortgage: monthlyMortgageConv,
        monthlyExpenses: monthlyExpensesConv,
        equity,
        equityPct,
        gainPct,
        netMonthly,
        noiAnnual,
        capRate,
        pricePerSqm
      };
    });

    const totalEquity = totalValue - totalMortgage;
    const netMonthlyCashFlow = totalRent - totalCosts;
    const avgCapRate = totalValue > 0 ? (totalNoiAnnual / totalValue) * 100 : 0;
    const totalAppreciationPct = totalPurchase > 0 ? ((totalValue - totalPurchase) / totalPurchase) * 100 : 0;

    return {
      enriched,
      totalValue,
      totalMortgage,
      totalEquity,
      totalRent,
      totalCosts,
      netMonthlyCashFlow,
      avgCapRate,
      totalAppreciationPct
    };
  }, [properties, currency, fxRates]);

  useEffect(() => {
    if (activeTab !== 're_overview' || !mapInstanceRef.current) return;
    const raf = requestAnimationFrame(() => {
      mapInstanceRef.current?.invalidateSize({ animate: false });
    });
    const t = window.setTimeout(() => {
      mapInstanceRef.current?.invalidateSize({ animate: false });
    }, 120);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(t);
    };
  }, [mapFullscreen, activeTab]);

  // Initialize & sync Leaflet Map when on Overview tab
  useEffect(() => {
    if (activeTab !== 're_overview' || !mapContainerRef.current) return;

    if (!mapInstanceRef.current) {
      const centerLat = properties[0]?.lat ?? 42.6977;
      const centerLng = properties[0]?.lng ?? 23.3219;
      const map = L.map(mapContainerRef.current, {
        center: [centerLat, centerLng],
        zoom: properties.length > 1 ? 6 : 11,
        zoomControl: false,
        attributionControl: true
      });
      L.control.zoom({ position: 'bottomright' }).addTo(map);
      mapInstanceRef.current = map;
      markersLayerRef.current = L.layerGroup().addTo(map);
    }

    const map = mapInstanceRef.current;

    // Swap tile layer for dark/light mode using 100% keyless OpenStreetMap tiles
    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }
    tileLayerRef.current = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19
    }).addTo(map);

    const tilePane = map.getPane('tilePane');
    if (tilePane) {
      tilePane.style.filter = isDark
        ? 'invert(100%) hue-rotate(180deg) brightness(92%) contrast(92%)'
        : 'none';
    }

    // Update markers
    const layer = markersLayerRef.current;
    if (layer) {
      layer.clearLayers();
      const bounds: L.LatLngExpression[] = [];
      metrics.enriched.forEach((p) => {
        if (isNaN(p.lat) || isNaN(p.lng)) return;
        bounds.push([p.lat, p.lng]);

        const markerColor =
          p.type === 'PRIMARY' ? '#6366f1' : p.type === 'RENTAL' ? '#10b981' : p.type === 'COMMERCIAL' ? '#f59e0b' : '#38bdf8';

        const marker = L.circleMarker([p.lat, p.lng], {
          radius: selectedId === p.id ? 11 : 8,
          fillColor: markerColor,
          color: '#ffffff',
          weight: 2.5,
          opacity: 1,
          fillOpacity: 0.92
        });

        marker.bindPopup(
          `<div style="font-family:monospace;min-width:170px;line-height:1.4">
            <div style="font-weight:700;font-size:12px;margin-bottom:2px">${p.name}</div>
            <div style="font-size:10px;opacity:0.7;margin-bottom:6px">${p.location}</div>
            <div style="display:flex;justify-content:space-between;font-size:11px"><span>Value:</span><strong>${fmt(p.currentValue)}</strong></div>
            <div style="display:flex;justify-content:space-between;font-size:11px"><span>Equity:</span><strong style="color:#10b981">${fmt(p.equity)}</strong></div>
            ${p.monthlyRent > 0 ? `<div style="display:flex;justify-content:space-between;font-size:11px"><span>Rent:</span><strong>${fmt(p.monthlyRent)}/mo</strong></div>` : ''}
          </div>`
        );

        marker.on('click', () => setSelectedId(p.id));
        marker.addTo(layer);
      });

      if (bounds.length > 1 && !selectedId) {
        map.fitBounds(L.latLngBounds(bounds), { padding: [40, 40], maxZoom: 12 });
      }
    }
  }, [activeTab, isDark, metrics.enriched, selectedId]);

  // Clean up map on unmount or tab switch away from overview
  useEffect(() => {
    if (activeTab !== 're_overview' && mapInstanceRef.current) {
      mapInstanceRef.current.remove();
      mapInstanceRef.current = null;
      markersLayerRef.current = null;
      tileLayerRef.current = null;
    }
  }, [activeTab]);

  const focusPropertyOnMap = (p: PropertyAsset) => {
    setSelectedId(p.id);
    if (mapInstanceRef.current) {
      mapInstanceRef.current.flyTo([p.lat, p.lng], 13, { duration: 0.7 });
    }
  };

  const handleGeocode = async () => {
    if (!location.trim()) return;
    setGeocoding(true);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&limit=1&q=${encodeURIComponent(location.trim())}`
      );
      const data = await res.json();
      if (Array.isArray(data) && data.length > 0) {
        const hit = data[0];
        setLat(Number(hit.lat).toFixed(4));
        setLng(Number(hit.lon).toFixed(4));
        // Shrink the task: auto-fill normalized City, Country & default property label from postcode/address
        const addr = hit.address || {};
        const city = addr.city || addr.town || addr.village || addr.municipality || addr.suburb || '';
        const country = addr.country || '';
        const formattedLoc = [city, country].filter(Boolean).join(', ');
        if (formattedLoc) {
          setLocation(formattedLoc);
        }
        if (!name.trim()) {
          const autoName = addr.road || addr.neighbourhood || city || hit.display_name?.split(',')[0] || '';
          if (autoName) setName(autoName);
        }
      }
    } catch {
      // ignore geocode failure
    } finally {
      setGeocoding(false);
    }
  };

  const handleAddProperty = (e: React.FormEvent) => {
    e.preventDefault();
    const curVal = Number(currentValue);
    const purPrice = Number(purchasePrice) || curVal;
    const latNum = Number(lat);
    const lngNum = Number(lng);
    if (!name.trim() || !curVal || curVal <= 0 || isNaN(latNum) || isNaN(lngNum)) return;

    setProperties((prev) => [
      ...prev,
      {
        id: `prop-${Date.now()}`,
        name: name.trim(),
        type: propType,
        location: location.trim() || `${latNum.toFixed(2)}, ${lngNum.toFixed(2)}`,
        lat: latNum,
        lng: lngNum,
        purchasePrice: purPrice,
        currentValue: curVal,
        mortgageRemaining: Math.max(0, Number(mortgageRemaining) || 0),
        monthlyRent: Math.max(0, Number(monthlyRent) || 0),
        monthlyMortgage: Math.max(0, Number(monthlyMortgage) || 0),
        monthlyExpenses: Math.max(0, Number(monthlyExpenses) || 0),
        areaSqm: Math.max(1, Number(areaSqm) || 50),
        currency
      }
    ]);
    setName('');
    setLocation('');
    setPurchasePrice('');
    setCurrentValue('');
    setMortgageRemaining('0');
    setMonthlyRent('0');
    setMonthlyMortgage('0');
    setMonthlyExpenses('0');
  };

  const handleExportCsv = () => {
    const headers = ['Name', 'Type', 'Location', 'Lat', 'Lng', 'Purchase Price', 'Current Value', 'Mortgage', 'Equity', 'Monthly Rent', 'Net Monthly'];
    const lines = metrics.enriched.map((p) => [
      `"${p.name}"`,
      p.type,
      `"${p.location}"`,
      p.lat,
      p.lng,
      p.purchasePrice,
      p.currentValue,
      p.mortgageRemaining,
      p.equity,
      p.monthlyRent,
      p.netMonthly
    ]);
    downloadCsv('real-estate-portfolio.csv', headers, lines);
  };

  // ─── OVERVIEW & INTERACTIVE MAP TAB ────────────────────────────────────────
  if (activeTab === 're_overview') {
    const isNetPos = metrics.netMonthlyCashFlow >= 0;
    return (
      <div className="space-y-4">
        {/* Mobile-Only Apple Maps Real Estate Hero + Half-Card Peek Strip */}
        <div className="md:hidden px-1 pt-1 space-y-3">
          <div>
            <h1 className="text-[1.75rem] leading-tight font-bold tracking-tight text-slate-900 dark:text-white">
              Real Estate
            </h1>
            <div className="text-[2rem] leading-none font-bold font-mono tracking-tight text-slate-900 dark:text-white tabular-nums privacy-mask mt-2">
              {fmt(metrics.totalEquity)}
            </div>
            <div className="text-xs font-mono text-slate-500 dark:text-zinc-400 mt-1 privacy-mask">
              Net Equity &bull; {properties.length} {properties.length === 1 ? 'property' : 'properties'} &bull; {metrics.avgCapRate.toFixed(1)}% cap
            </div>
          </div>

          <div className="apple-scroll-peek -mx-3 px-3 flex items-stretch gap-2.5 overflow-x-auto no-scrollbar pb-0.5">
            <div className="w-[44vw] min-w-[152px] shrink-0 p-3.5 rounded-2xl bg-white dark:bg-[#101217] border border-slate-200/80 dark:border-[#1e222d]">
              <div className="text-[0.625rem] font-mono uppercase text-slate-500 dark:text-zinc-400">Total Value</div>
              <div className="text-base font-bold font-mono text-slate-900 dark:text-white mt-1 tabular-nums privacy-mask">
                {fmt(metrics.totalValue)}
              </div>
            </div>
            <div className="w-[44vw] min-w-[152px] shrink-0 p-3.5 rounded-2xl bg-white dark:bg-[#101217] border border-slate-200/80 dark:border-[#1e222d]">
              <div className="text-[0.625rem] font-mono uppercase text-slate-500 dark:text-zinc-400">Monthly Cash Flow</div>
              <div className={`text-base font-bold font-mono mt-1 tabular-nums privacy-mask ${isNetPos ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500'}`}>
                {isNetPos ? '+' : ''}{fmtDec(metrics.netMonthlyCashFlow)}
              </div>
            </div>
            <div className="w-[44vw] min-w-[152px] shrink-0 p-3.5 rounded-2xl bg-white dark:bg-[#101217] border border-slate-200/80 dark:border-[#1e222d]">
              <div className="text-[0.625rem] font-mono uppercase text-slate-500 dark:text-zinc-400">Mortgage Debt</div>
              <div className="text-base font-bold font-mono text-indigo-600 dark:text-indigo-400 mt-1 tabular-nums privacy-mask">
                {fmt(metrics.totalMortgage)}
              </div>
            </div>
          </div>
        </div>

        {/* Desktop KPI Row (Unchanged) */}
        <div className="hidden md:grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-4 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs">
            <div className="flex items-center justify-between text-[0.625rem] font-mono uppercase text-slate-500 dark:text-zinc-400">
              <span>Total Property Value</span>
              <Building2 className="w-3.5 h-3.5 text-indigo-500" />
            </div>
            <div className="text-xl font-bold font-mono text-slate-900 dark:text-white mt-1.5 privacy-mask">
              {fmt(metrics.totalValue)}
            </div>
            <div className="text-[0.6875rem] font-mono text-emerald-600 dark:text-emerald-400 mt-0.5">
              {metrics.totalAppreciationPct >= 0 ? '+' : ''}{metrics.totalAppreciationPct.toFixed(1)}% vs purchase
            </div>
          </div>

          <div className="p-4 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs">
            <div className="flex items-center justify-between text-[0.625rem] font-mono uppercase text-slate-500 dark:text-zinc-400">
              <span>Net Property Equity</span>
              <Home className="w-3.5 h-3.5 text-indigo-500" />
            </div>
            <div className="text-xl font-bold font-mono text-indigo-600 dark:text-indigo-400 mt-1.5 privacy-mask">
              {fmt(metrics.totalEquity)}
            </div>
            <div className="text-[0.6875rem] font-mono text-slate-400 mt-0.5 privacy-mask">
              Debt: {fmt(metrics.totalMortgage)}
            </div>
          </div>

          <div className="p-4 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs">
            <div className="flex items-center justify-between text-[0.625rem] font-mono uppercase text-slate-500 dark:text-zinc-400">
              <span>Monthly Net Cash Flow</span>
              <Wallet className="w-3.5 h-3.5 text-emerald-500" />
            </div>
            <div className={`text-xl font-bold font-mono mt-1.5 privacy-mask ${isNetPos ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500'}`}>
              {isNetPos ? '+' : ''}{fmtDec(metrics.netMonthlyCashFlow)}
            </div>
            <div className="text-[0.6875rem] font-mono text-slate-400 mt-0.5 privacy-mask">
              Rent: {fmt(metrics.totalRent)}/mo
            </div>
          </div>

          <div className="p-4 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs">
            <div className="flex items-center justify-between text-[0.625rem] font-mono uppercase text-slate-500 dark:text-zinc-400">
              <span>Portfolio Cap Rate</span>
              <Percent className="w-3.5 h-3.5 text-amber-500" />
            </div>
            <div className="text-xl font-bold font-mono text-slate-900 dark:text-white mt-1.5">
              {metrics.avgCapRate.toFixed(2)}%
            </div>
            <div className="text-[0.6875rem] font-mono text-slate-400 mt-0.5">{properties.length} owned properties</div>
          </div>
        </div>

        {/* Interactive Map + Owned Properties Sidebar */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div
            className={
              mapFullscreen
                ? 'fixed inset-0 z-[60] bg-white dark:bg-[#101217] flex flex-col'
                : 'lg:col-span-8 rounded-xl overflow-hidden bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs flex flex-col'
            }
          >
            <div
              className={`px-4 py-3 border-b border-slate-200 dark:border-[#1e222d] flex items-center justify-between gap-2 ${
                mapFullscreen ? 'ios-safe-topbar' : ''
              }`}
            >
              <div className="flex items-center space-x-2 min-w-0">
                <MapPin className="w-4 h-4 text-indigo-500 shrink-0" />
                <h2 className="text-xs sm:text-sm font-semibold uppercase tracking-tight text-slate-900 dark:text-white truncate">
                  Owned Properties Map
                </h2>
              </div>
              <div className="flex items-center space-x-2 sm:space-x-3 shrink-0">
                <div className="hidden sm:flex items-center space-x-3 text-[0.625rem] font-mono text-slate-500 dark:text-zinc-400">
                  <span className="flex items-center space-x-1"><span className="w-2 h-2 rounded-full bg-indigo-500" /><span>Primary</span></span>
                  <span className="flex items-center space-x-1"><span className="w-2 h-2 rounded-full bg-emerald-500" /><span>Rental</span></span>
                  <span className="flex items-center space-x-1"><span className="w-2 h-2 rounded-full bg-amber-500" /><span>Commercial</span></span>
                </div>
                <button
                  type="button"
                  onClick={() => setMapFullscreen((prev) => !prev)}
                  title={mapFullscreen ? 'Exit Fullscreen' : 'Fullscreen Map'}
                  aria-label={mapFullscreen ? 'Exit Fullscreen' : 'Fullscreen Map'}
                  className="h-7 w-7 flex items-center justify-center rounded-lg bg-slate-100 dark:bg-[#141824] hover:bg-slate-200 dark:hover:bg-[#1a1f2b] border border-slate-200 dark:border-[#242838] text-slate-700 dark:text-zinc-200 transition active:scale-95 cursor-pointer"
                >
                  {mapFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>
            <div className={mapFullscreen ? 'w-full flex-1 min-h-0 relative z-10' : 'w-full h-[260px] sm:h-[380px] relative z-10'}>
              <div ref={mapContainerRef} className="w-full h-full" />
            </div>
          </div>

          <div className="lg:col-span-4 space-y-3 max-h-[430px] overflow-y-auto pr-1">
            {metrics.enriched.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => focusPropertyOnMap(p)}
                className={`w-full text-left p-3.5 rounded-xl border transition cursor-pointer space-y-2 ${
                  selectedId === p.id
                    ? 'bg-indigo-50/70 dark:bg-indigo-950/30 border-indigo-400 dark:border-indigo-700'
                    : 'bg-white dark:bg-[#101217] border-slate-200 dark:border-[#1e222d] hover:border-slate-300 dark:hover:border-[#2b3242]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 dark:text-white truncate">{p.name}</div>
                    <div className="text-[0.625rem] font-mono text-slate-500 dark:text-zinc-400 flex items-center space-x-1 mt-0.5">
                      <MapPin className="w-3 h-3 text-indigo-500 shrink-0" />
                      <span className="truncate">{p.location}</span>
                    </div>
                  </div>
                  <LocateFixed className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                </div>

                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="font-bold text-slate-900 dark:text-white privacy-mask">{fmt(p.currentValue)}</span>
                  <span className="text-indigo-600 dark:text-indigo-400 font-semibold privacy-mask">
                    Eq: {fmt(p.equity)} ({p.equityPct.toFixed(0)}%)
                  </span>
                </div>

                <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-[#1a1e28] overflow-hidden">
                  <div className="h-full rounded-full bg-indigo-500 animate-progress" style={{ width: `${p.equityPct}%` }} />
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // ─── PROPERTIES & ADD ASSET TAB ────────────────────────────────────────────
  if (activeTab === 're_properties') {
    return (
      <div className="space-y-4">
        {/* Mobile-Only iOS Large Title + Floating Liquid Glass + Button */}
        <div className="md:hidden px-1 pt-1 flex items-end justify-between gap-3">
          <div>
            <h1 className="text-[1.75rem] leading-tight font-bold tracking-tight text-slate-900 dark:text-white">
              Properties
            </h1>
            <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
              {metrics.enriched.length} assets &bull; Swipe left to delete
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              hapticTap();
              setAddPropOpen(true);
            }}
            aria-label="Add Property"
            className="relative h-10 w-10 rounded-full flex items-center justify-center text-indigo-600 dark:text-indigo-400 shadow-[0_8px_22px_-6px_rgba(0,0,0,0.28)] cursor-pointer active:scale-[0.94] transition-transform overflow-hidden shrink-0"
          >
            <LiquidGlassLayer variant="dock" className="rounded-full" />
            <Plus className="relative z-10 w-5 h-5" />
          </button>
        </div>

        <GlassPopover
          open={addPropOpen}
          onClose={() => setAddPropOpen(false)}
          title="Add Real Estate Asset"
          contentClassName="space-y-3 max-h-[65dvh] overflow-y-auto"
        >
          <form
            onSubmit={(e) => {
              handleAddProperty(e);
              setAddPropOpen(false);
            }}
            className="space-y-2.5"
          >
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Property name (e.g. Beach Apartment)"
              className="w-full px-3 py-2.5 rounded-xl text-xs border border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-white/5 text-slate-900 dark:text-white"
              required
            />
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="City / Address"
              className="w-full px-3 py-2.5 rounded-xl text-xs border border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-white/5 text-slate-900 dark:text-white"
              required
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                min="0"
                value={currentValue}
                onChange={(e) => setCurrentValue(e.target.value)}
                placeholder={`Value (${curr.trim()})`}
                className="px-3 py-2.5 rounded-xl text-xs font-mono border border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-white/5 text-slate-900 dark:text-white"
                required
              />
              <input
                type="number"
                min="0"
                value={mortgageRemaining}
                onChange={(e) => setMortgageRemaining(e.target.value)}
                placeholder={`Mortgage (${curr.trim()})`}
                className="px-3 py-2.5 rounded-xl text-xs font-mono border border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-white/5 text-slate-900 dark:text-white"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                min="0"
                value={monthlyRent}
                onChange={(e) => setMonthlyRent(e.target.value)}
                placeholder={`Rent/mo (${curr.trim()})`}
                className="px-3 py-2.5 rounded-xl text-xs font-mono border border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-white/5 text-slate-900 dark:text-white"
              />
              <input
                type="number"
                min="0"
                value={monthlyExpenses}
                onChange={(e) => setMonthlyExpenses(e.target.value)}
                placeholder={`Expenses/mo (${curr.trim()})`}
                className="px-3 py-2.5 rounded-xl text-xs font-mono border border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-white/5 text-slate-900 dark:text-white"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-indigo-500 text-white text-sm font-semibold active:scale-[0.98] transition cursor-pointer"
            >
              Add Property
            </button>
          </form>
        </GlassPopover>

        <form
          onSubmit={handleAddProperty}
          className="hidden md:block p-4 sm:p-5 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs space-y-3"
        >
          <h3 className="text-xs sm:text-sm font-semibold uppercase tracking-tight text-slate-900 dark:text-white flex items-center space-x-2">
            <Plus className="w-4 h-4 text-indigo-500" />
            <span>Add Real Estate Asset</span>
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Property name (e.g. Beach Apartment)"
              className="px-3 py-2 rounded-lg text-xs border border-slate-200 dark:border-[#242838] bg-slate-50 dark:bg-[#141720] text-slate-900 dark:text-white"
              required
            />
            <select
              value={propType}
              onChange={(e) => setPropType(e.target.value as PropertyAsset['type'])}
              className="px-2.5 py-2 rounded-lg text-xs font-mono border border-slate-200 dark:border-[#242838] bg-slate-50 dark:bg-[#141720] text-slate-900 dark:text-white"
            >
              <option value="PRIMARY">Primary Residence</option>
              <option value="RENTAL">Rental Property</option>
              <option value="COMMERCIAL">Commercial</option>
              <option value="LAND">Land / Plot</option>
            </select>
            <div className="flex space-x-1.5">
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="City / Address"
                className="flex-1 min-w-0 px-3 py-2 rounded-lg text-xs border border-slate-200 dark:border-[#242838] bg-slate-50 dark:bg-[#141720] text-slate-900 dark:text-white"
              />
              <button
                type="button"
                onClick={handleGeocode}
                disabled={geocoding}
                title="Find coordinates on map"
                className="px-2.5 py-2 rounded-lg border border-slate-200 dark:border-[#242838] bg-slate-100 dark:bg-[#1a1e28] text-xs font-mono hover:bg-slate-200 dark:hover:bg-[#242838] cursor-pointer shrink-0"
              >
                <Search className="w-3.5 h-3.5 text-indigo-500" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <input
                type="number"
                step="any"
                value={lat}
                onChange={(e) => setLat(e.target.value)}
                placeholder="Lat"
                className="px-2 py-2 rounded-lg text-xs font-mono border border-slate-200 dark:border-[#242838] bg-slate-50 dark:bg-[#141720] text-slate-900 dark:text-white"
                required
              />
              <input
                type="number"
                step="any"
                value={lng}
                onChange={(e) => setLng(e.target.value)}
                placeholder="Lng"
                className="px-2 py-2 rounded-lg text-xs font-mono border border-slate-200 dark:border-[#242838] bg-slate-50 dark:bg-[#141720] text-slate-900 dark:text-white"
                required
              />
            </div>

            <input
              type="number"
              min="1"
              value={purchasePrice}
              onChange={(e) => setPurchasePrice(e.target.value)}
              placeholder={`Purchase Price (${curr.trim()})`}
              className="px-3 py-2 rounded-lg text-xs font-mono border border-slate-200 dark:border-[#242838] bg-slate-50 dark:bg-[#141720] text-slate-900 dark:text-white"
            />
            <input
              type="number"
              min="1"
              value={currentValue}
              onChange={(e) => setCurrentValue(e.target.value)}
              placeholder={`Current Value (${curr.trim()})`}
              className="px-3 py-2 rounded-lg text-xs font-mono border border-slate-200 dark:border-[#242838] bg-slate-50 dark:bg-[#141720] text-slate-900 dark:text-white"
              required
            />
            <input
              type="number"
              min="0"
              value={mortgageRemaining}
              onChange={(e) => setMortgageRemaining(e.target.value)}
              placeholder={`Mortgage Left (${curr.trim()})`}
              className="px-3 py-2 rounded-lg text-xs font-mono border border-slate-200 dark:border-[#242838] bg-slate-50 dark:bg-[#141720] text-slate-900 dark:text-white"
            />
            <input
              type="number"
              min="1"
              value={areaSqm}
              onChange={(e) => setAreaSqm(e.target.value)}
              placeholder="Area (m²)"
              className="px-3 py-2 rounded-lg text-xs font-mono border border-slate-200 dark:border-[#242838] bg-slate-50 dark:bg-[#141720] text-slate-900 dark:text-white"
            />

            <input
              type="number"
              min="0"
              value={monthlyRent}
              onChange={(e) => setMonthlyRent(e.target.value)}
              placeholder={`Monthly Rent (${curr.trim()})`}
              className="px-3 py-2 rounded-lg text-xs font-mono border border-slate-200 dark:border-[#242838] bg-slate-50 dark:bg-[#141720] text-slate-900 dark:text-white"
            />
            <input
              type="number"
              min="0"
              value={monthlyMortgage}
              onChange={(e) => setMonthlyMortgage(e.target.value)}
              placeholder={`Mortgage/mo (${curr.trim()})`}
              className="px-3 py-2 rounded-lg text-xs font-mono border border-slate-200 dark:border-[#242838] bg-slate-50 dark:bg-[#141720] text-slate-900 dark:text-white"
            />
            <input
              type="number"
              min="0"
              value={monthlyExpenses}
              onChange={(e) => setMonthlyExpenses(e.target.value)}
              placeholder={`Expenses/mo (${curr.trim()})`}
              className="px-3 py-2 rounded-lg text-xs font-mono border border-slate-200 dark:border-[#242838] bg-slate-50 dark:bg-[#141720] text-slate-900 dark:text-white"
            />
            <button
              type="submit"
              className="px-3.5 py-2 rounded-lg bg-indigo-500 hover:bg-indigo-600 text-white text-xs font-semibold transition cursor-pointer"
            >
              Add Property
            </button>
          </div>
        </form>

        <div className="rounded-xl overflow-hidden bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs">
          <div className="p-4 border-b border-slate-200 dark:border-[#1e222d] flex items-center justify-between">
            <h2 className="text-xs sm:text-sm font-semibold uppercase tracking-tight text-slate-900 dark:text-white">
              Owned Properties Ledger ({metrics.enriched.length})
            </h2>
            <button
              type="button"
              onClick={handleExportCsv}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#242838] bg-slate-50 dark:bg-[#141720] hover:bg-slate-100 dark:hover:bg-[#1a1f2b] text-xs font-mono inline-flex items-center space-x-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>CSV</span>
            </button>
          </div>

          {/* Mobile Card List (iOS Swipe-to-Delete) */}
          <div className="sm:hidden divide-y divide-slate-100 dark:divide-[#1a1d26]">
            {metrics.enriched.map((p) => (
              <SwipeToDeleteRow
                key={p.id}
                onDelete={() => {
                  const idx = properties.findIndex((item) => item.id === p.id);
                  const removed = idx >= 0 ? properties[idx] : null;
                  setProperties((prev) => prev.filter((item) => item.id !== p.id));
                  if (removed) {
                    showUndo(`Removed ${removed.name}`, () => {
                      setProperties((prev) => {
                        if (prev.some((x) => x.id === removed.id)) return prev;
                        const copy = [...prev];
                        copy.splice(Math.min(idx, copy.length), 0, removed);
                        return copy;
                      });
                    });
                  }
                }}
              >
                <div className="px-3.5 py-3 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[0.8125rem] font-semibold text-slate-900 dark:text-white truncate">{p.name}</div>
                    <div className="text-[0.6875rem] font-mono text-slate-500 dark:text-zinc-400 truncate mt-0.5">
                      {p.location} &bull; Eq <span className="text-indigo-500 privacy-mask">{fmt(p.equity)}</span>
                    </div>
                  </div>
                  <div className="text-right font-mono shrink-0">
                    <div className="text-[0.8125rem] font-bold text-slate-900 dark:text-white tabular-nums privacy-mask">{fmt(p.currentValue)}</div>
                    <div className={`text-[0.6875rem] font-semibold tabular-nums privacy-mask ${p.netMonthly >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500'}`}>
                      {p.netMonthly >= 0 ? '+' : ''}{fmt(p.netMonthly)}/mo
                    </div>
                  </div>
                </div>
              </SwipeToDeleteRow>
            ))}
          </div>

          <div className="hidden sm:block overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 dark:bg-[#0b0c10] text-slate-500 dark:text-zinc-400 text-[0.625rem] font-mono uppercase border-b border-slate-200 dark:border-[#1e222d]">
                  <th className="py-2.5 px-4">Property</th>
                  <th className="py-2.5 px-4">Location</th>
                  <th className="py-2.5 px-4 text-right">Area</th>
                  <th className="py-2.5 px-4 text-right">Value</th>
                  <th className="py-2.5 px-4 text-right">Price/m²</th>
                  <th className="py-2.5 px-4 text-right">Equity</th>
                  <th className="py-2.5 px-4 text-right">Net/mo</th>
                  <th className="py-2.5 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#1a1d26]">
                {metrics.enriched.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50 dark:hover:bg-[#141720]">
                    <td className="py-2.5 px-4 font-semibold text-slate-900 dark:text-white">{p.name}</td>
                    <td className="py-2.5 px-4 font-mono text-slate-500 dark:text-zinc-400">{p.location}</td>
                    <td className="py-2.5 px-4 text-right font-mono">{p.areaSqm} m²</td>
                    <td className="py-2.5 px-4 text-right font-mono font-bold text-slate-900 dark:text-white privacy-mask">{fmt(p.currentValue)}</td>
                    <td className="py-2.5 px-4 text-right font-mono">{fmt(p.pricePerSqm)}</td>
                    <td className="py-2.5 px-4 text-right font-mono font-semibold text-indigo-600 dark:text-indigo-400 privacy-mask">{fmt(p.equity)}</td>
                    <td className={`py-2.5 px-4 text-right font-mono font-bold privacy-mask ${p.netMonthly >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500'}`}>
                      {p.netMonthly >= 0 ? '+' : ''}{fmt(p.netMonthly)}
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => setProperties((prev) => prev.filter((item) => item.id !== p.id))}
                        className="p-1 text-slate-400 hover:text-rose-500 transition cursor-pointer"
                        title="Delete property"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  // ─── RENTAL CASH FLOW & YIELD TAB ──────────────────────────────────────────
  const isCashflowPos = metrics.netMonthlyCashFlow >= 0;
  return (
    <div className="space-y-4">
      {/* Mobile-Only Apple Maps Rental Cash Flow Hero + Half-Card Peek Strip */}
      <div className="md:hidden px-1 pt-1 space-y-3">
        <div>
          <h1 className="text-[1.75rem] leading-tight font-bold tracking-tight text-slate-900 dark:text-white">
            Rental Cash Flow
          </h1>
          <div className={`text-[2rem] leading-none font-bold font-mono tracking-tight tabular-nums privacy-mask mt-2 ${isCashflowPos ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500'}`}>
            {isCashflowPos ? '+' : ''}{fmtDec(metrics.netMonthlyCashFlow)}
            <span className="text-sm font-normal text-slate-400 dark:text-zinc-500"> / mo</span>
          </div>
          <div className="text-xs font-mono text-slate-500 dark:text-zinc-400 mt-1">
            Avg Cap Rate: <span className="font-semibold text-indigo-600 dark:text-indigo-400">{metrics.avgCapRate.toFixed(2)}%</span>
          </div>
        </div>

        <div className="apple-scroll-peek -mx-3 px-3 flex items-stretch gap-2.5 overflow-x-auto no-scrollbar pb-0.5">
          <div className="w-[44vw] min-w-[152px] shrink-0 p-3.5 rounded-2xl bg-white dark:bg-[#101217] border border-slate-200/80 dark:border-[#1e222d]">
            <div className="text-[0.625rem] font-mono uppercase text-slate-500 dark:text-zinc-400">Gross Rent</div>
            <div className="text-base font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-1 tabular-nums privacy-mask">
              {fmt(metrics.totalRent)}/mo
            </div>
          </div>
          <div className="w-[44vw] min-w-[152px] shrink-0 p-3.5 rounded-2xl bg-white dark:bg-[#101217] border border-slate-200/80 dark:border-[#1e222d]">
            <div className="text-[0.625rem] font-mono uppercase text-slate-500 dark:text-zinc-400">Mortgage &amp; Costs</div>
            <div className="text-base font-bold font-mono text-rose-500 mt-1 tabular-nums privacy-mask">
              {fmt(metrics.totalCosts)}/mo
            </div>
          </div>
          <div className="w-[44vw] min-w-[152px] shrink-0 p-3.5 rounded-2xl bg-white dark:bg-[#101217] border border-slate-200/80 dark:border-[#1e222d]">
            <div className="text-[0.625rem] font-mono uppercase text-slate-500 dark:text-zinc-400">Properties</div>
            <div className="text-base font-bold font-mono text-slate-900 dark:text-white mt-1 tabular-nums">
              {metrics.enriched.length}
            </div>
          </div>
        </div>
      </div>

      <div className="md:p-5 md:rounded-xl md:bg-white md:dark:bg-[#101217] md:border md:border-slate-200 md:dark:border-[#1e222d] md:shadow-xs space-y-3">
        <h2 className="text-xs sm:text-sm font-semibold uppercase tracking-tight text-slate-900 dark:text-white flex items-center space-x-2">
          <TrendingUp className="w-4 h-4 text-indigo-500" />
          <span>Monthly Rent vs Mortgage &amp; Expenses</span>
        </h2>
        <AnimateInView minHeightClass="h-64" className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={metrics.enriched.map((p) => ({
                name: p.name,
                rent: p.monthlyRent,
                costs: p.monthlyMortgage + p.monthlyExpenses
              }))}
              margin={{ top: 8, right: 0, left: 0, bottom: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#1a1d26' : '#e2e8f0'} vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 10, fill: '#94a3b8' }} axisLine={false} tickLine={false} tickFormatter={(v) => `${curr}${v}`} />
              <Tooltip
                wrapperStyle={{ pointerEvents: 'none', zIndex: 20 }}
                cursor={<RoundedBarCursor isDark={isDark} />}
                content={(p: any) => <LiquidGlassChartTooltip {...p} valueFormatter={(v) => fmtDec(v)} />}
              />
              <Bar dataKey="rent" name="Gross Rent" fill="#10b981" radius={[4, 4, 0, 0]} isAnimationActive animationDuration={650} animationEasing="ease-out" />
              <Bar dataKey="costs" name="Mortgage + Expenses" fill="#6366f1" radius={[4, 4, 0, 0]} isAnimationActive animationDuration={650} animationEasing="ease-out" />
            </BarChart>
          </ResponsiveContainer>
        </AnimateInView>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {metrics.enriched.map((p) => (
          <div key={p.id} className="p-4 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-slate-900 dark:text-white">{p.name}</span>
              <span className="text-xs font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                Cap Rate: {p.capRate.toFixed(2)}%
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2 text-xs font-mono pt-2 border-t border-slate-100 dark:border-[#1e222d]">
              <div>
                <div className="text-[0.625rem] text-slate-400">Rent</div>
                <div className="font-bold text-emerald-600 dark:text-emerald-400 privacy-mask">{fmt(p.monthlyRent)}</div>
              </div>
              <div>
                <div className="text-[0.625rem] text-slate-400">Costs</div>
                <div className="font-bold text-rose-500 privacy-mask">{fmt(p.monthlyMortgage + p.monthlyExpenses)}</div>
              </div>
              <div>
                <div className="text-[0.625rem] text-slate-400">Annual NOI</div>
                <div className="font-bold text-slate-900 dark:text-white privacy-mask">{fmt(p.noiAnnual)}</div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
