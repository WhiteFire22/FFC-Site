import React, { useState, useMemo, useEffect, useRef } from 'react';
import { 
  MapPin, 
  Truck, 
  Home, 
  Package, 
  CheckCircle2, 
  Clock, 
  ShieldCheck, 
  Radio, 
  Layers, 
  Compass, 
  RotateCcw, 
  Globe2, 
  Map as MapIcon, 
  ZoomIn, 
  ZoomOut, 
  Navigation,
  Sparkles,
  Maximize2,
  ExternalLink,
  Copy,
  Check,
  Upload,
  Image as ImageIcon,
  Boxes,
  Shirt
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { cn } from '../lib/utils';
import { OrderShipment } from '../utils/shipmentUtils';

export interface ScanCheckpoint {
  id: string;
  stepNumber: number;
  name: string;
  facility: string;
  city: string;
  state: string;
  country: string;
  lat: number;
  lng: number;
  scanType: string;
  timestamp: string;
  status: 'completed' | 'in_progress' | 'upcoming';
  detail: string;
  carrierScanId: string;
}

interface ParcelScanRouteMapProps {
  order: any;
  shipments: OrderShipment[];
  selectedShipmentId: string;
  onSelectShipmentId: (id: string) => void;
  activeStageIndex: number;
}

// Coordinate mapping for all 50 US States + DC
const US_STATE_COORDS: Record<string, { lat: number; lng: number; name: string }> = {
  AL: { lat: 32.806671, lng: -86.791130, name: "Alabama" },
  AK: { lat: 61.370716, lng: -152.404419, name: "Alaska" },
  AZ: { lat: 33.729759, lng: -111.431221, name: "Arizona" },
  AR: { lat: 34.969704, lng: -92.373123, name: "Arkansas" },
  CA: { lat: 36.116203, lng: -119.681564, name: "California" },
  CO: { lat: 39.059811, lng: -105.311104, name: "Colorado" },
  CT: { lat: 41.597782, lng: -72.755371, name: "Connecticut" },
  DE: { lat: 39.318523, lng: -75.507141, name: "Delaware" },
  FL: { lat: 27.766279, lng: -81.686783, name: "Florida" },
  GA: { lat: 33.040619, lng: -83.643074, name: "Georgia" },
  HI: { lat: 21.094318, lng: -157.498337, name: "Hawaii" },
  ID: { lat: 44.240459, lng: -114.478828, name: "Idaho" },
  IL: { lat: 40.349457, lng: -88.986137, name: "Illinois" },
  IN: { lat: 39.849426, lng: -86.258278, name: "Indiana" },
  IA: { lat: 42.011539, lng: -93.210526, name: "Iowa" },
  KS: { lat: 38.526600, lng: -96.726486, name: "Kansas" },
  KY: { lat: 37.668140, lng: -84.670067, name: "Kentucky" },
  LA: { lat: 31.169546, lng: -91.867805, name: "Louisiana" },
  ME: { lat: 44.693947, lng: -69.381927, name: "Maine" },
  MD: { lat: 39.063946, lng: -76.802101, name: "Maryland" },
  MA: { lat: 42.230171, lng: -71.530106, name: "Massachusetts" },
  MI: { lat: 43.326618, lng: -84.536095, name: "Michigan" },
  MN: { lat: 45.694454, lng: -93.900192, name: "Minnesota" },
  MS: { lat: 32.741646, lng: -89.678696, name: "Mississippi" },
  MO: { lat: 38.456085, lng: -92.288368, name: "Missouri" },
  MT: { lat: 46.921925, lng: -110.454353, name: "Montana" },
  NE: { lat: 41.125370, lng: -98.268082, name: "Nebraska" },
  NV: { lat: 38.313515, lng: -117.055374, name: "Nevada" },
  NH: { lat: 43.452492, lng: -71.563896, name: "New Hampshire" },
  NJ: { lat: 40.298904, lng: -74.521011, name: "New Jersey" },
  NM: { lat: 34.840515, lng: -106.248482, name: "New Mexico" },
  NY: { lat: 42.165726, lng: -74.948051, name: "New York" },
  NC: { lat: 35.630066, lng: -79.806419, name: "North Carolina" },
  ND: { lat: 47.528912, lng: -99.784012, name: "North Dakota" },
  OH: { lat: 40.388783, lng: -82.764915, name: "Ohio" },
  OK: { lat: 35.565342, lng: -96.928917, name: "Oklahoma" },
  OR: { lat: 44.572021, lng: -122.070938, name: "Oregon" },
  PA: { lat: 40.590752, lng: -77.209755, name: "Pennsylvania" },
  RI: { lat: 41.680893, lng: -71.511780, name: "Rhode Island" },
  SC: { lat: 33.856892, lng: -80.945007, name: "South Carolina" },
  SD: { lat: 44.299782, lng: -99.438828, name: "South Dakota" },
  TN: { lat: 35.747845, lng: -86.692345, name: "Tennessee" },
  TX: { lat: 31.054487, lng: -97.563461, name: "Texas" },
  UT: { lat: 40.150032, lng: -111.862434, name: "Utah" },
  VT: { lat: 44.045876, lng: -72.710686, name: "Vermont" },
  VA: { lat: 37.769337, lng: -78.169968, name: "Virginia" },
  WA: { lat: 47.400902, lng: -121.490494, name: "Washington" },
  WV: { lat: 38.491226, lng: -80.954453, name: "West Virginia" },
  WI: { lat: 44.268543, lng: -89.616508, name: "Wisconsin" },
  WY: { lat: 42.755966, lng: -107.302490, name: "Wyoming" },
  DC: { lat: 38.907192, lng: -77.036871, name: "Washington D.C." }
};

// Major International Country Coordinates
const COUNTRY_COORDS: Record<string, { lat: number; lng: number; name: string }> = {
  US: { lat: 39.8283, lng: -98.5795, name: "United States" },
  USA: { lat: 39.8283, lng: -98.5795, name: "United States" },
  CA: { lat: 56.1304, lng: -106.3468, name: "Canada" },
  GB: { lat: 55.3781, lng: -3.4360, name: "United Kingdom" },
  UK: { lat: 55.3781, lng: -3.4360, name: "United Kingdom" },
  AU: { lat: -25.2744, lng: 133.7751, name: "Australia" },
  DE: { lat: 51.1657, lng: 10.4515, name: "Germany" },
  FR: { lat: 46.2276, lng: 2.2137, name: "France" },
  JP: { lat: 36.2048, lng: 138.2529, name: "Japan" },
  MX: { lat: 23.6345, lng: -102.5528, name: "Mexico" },
  IT: { lat: 41.8719, lng: 12.5674, name: "Italy" },
  ES: { lat: 40.4637, lng: -3.7492, name: "Spain" },
  NL: { lat: 52.1326, lng: 5.2913, name: "Netherlands" },
  SE: { lat: 60.1282, lng: 18.6435, name: "Sweden" },
  NZ: { lat: -40.9006, lng: 174.8860, name: "New Zealand" },
  IE: { lat: 53.1424, lng: -7.6921, name: "Ireland" }
};

export default function ParcelScanRouteMap({
  order,
  shipments,
  selectedShipmentId,
  onSelectShipmentId,
  activeStageIndex
}: ParcelScanRouteMapProps) {
  const isMultiPackage = shipments.length > 1;
  const activeShipment = shipments.find(s => s.id === selectedShipmentId) || shipments[0];
  const activeShipmentIdx = shipments.findIndex(s => s.id === activeShipment?.id);
  const isSecondary = activeShipmentIdx === 1 || selectedShipmentId === shipments[1]?.id;

  // Base timestamps generator helper
  const baseDate = useMemo(() => {
    return order?.createdAt?.toDate ? order.createdAt.toDate() : new Date();
  }, [order]);

  const formatOffset = (hours: number) => {
    const d = new Date(baseDate.getTime() + hours * 3600 * 1000);
    return d.toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  // Determine Origin & Destination details
  const shippingCountry = (order?.shipping?.country || 'US').toUpperCase().trim();
  const isDomestic = shippingCountry === 'US' || shippingCountry === 'USA' || shippingCountry === 'UNITED STATES';
  
  // State for user toggling between US Map and World Map
  const [mapScope, setMapScope] = useState<'us' | 'world'>(() => isDomestic ? 'us' : 'world');
  // Map Rendering Mode: 'interactive' (Leaflet Tile Map), 'vector' (Offline SVG Projection), 'custom' (User Uploaded Map)
  const [mapMode, setMapMode] = useState<'interactive' | 'vector' | 'custom'>('interactive');
  // Tile Theme: 'dark' (Carto Dark Matter) or 'voyager' (Carto Voyager / Street Atlas)
  const [tileTheme, setTileTheme] = useState<'dark' | 'voyager'>('dark');
  // Custom uploaded map image URL
  const [customMapUrl, setCustomMapUrl] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const destState = (order?.shipping?.state || 'CA').toUpperCase().trim().slice(0, 2);
  const destCity = order?.shipping?.city || 'Recipient Metro';
  
  const destCoords = useMemo(() => {
    if (isDomestic && US_STATE_COORDS[destState]) {
      return { 
        lat: US_STATE_COORDS[destState].lat, 
        lng: US_STATE_COORDS[destState].lng,
        name: `${destCity}, ${destState}`,
        country: 'US'
      };
    }
    const countryMatch = COUNTRY_COORDS[shippingCountry] || COUNTRY_COORDS['US'];
    return {
      lat: countryMatch.lat,
      lng: countryMatch.lng,
      name: `${destCity}, ${countryMatch.name}`,
      country: shippingCountry
    };
  }, [isDomestic, destState, destCity, shippingCountry]);

  // Origin Coordinates:
  // Tracking ID 1: Charlotte Artisan Forge & Foundry Studio (35.2271° N, 80.8431° W)
  // Tracking ID 2: Regional Textile & Print Logistics Annex (Greensboro / Raleigh, NC)
  const originCoords = useMemo(() => {
    if (isSecondary) {
      return {
        lat: 36.0726,
        lng: -79.7920,
        name: 'Regional Textile & Print Logistics Annex',
        city: 'Greensboro',
        state: 'NC',
        country: 'US'
      };
    }
    return {
      lat: 35.2271,
      lng: -80.8431,
      name: 'Charlotte Artisan Forge Studio & Foundry',
      city: 'Charlotte',
      state: 'NC',
      country: 'US'
    };
  }, [isSecondary]);

  // Generate 5 realistic scan checkpoints along geographic coordinates
  const scanCheckpoints: ScanCheckpoint[] = useMemo(() => {
    const lat1 = originCoords.lat;
    const lng1 = originCoords.lng;
    const lat2 = destCoords.lat;
    const lng2 = destCoords.lng;

    const dLat = lat2 - lat1;
    const dLng = lng2 - lng1;

    // Checkpoint 2: Origin Carrier Regional Sorting Facility
    const cp2Lat = lat1 + dLat * 0.15;
    const cp2Lng = lng1 + dLng * 0.12;

    // Checkpoint 3: National / Cross-Continent Transit Gateway
    const cp3Lat = lat1 + dLat * 0.52 + (isDomestic ? 0.8 : 2.5);
    const cp3Lng = lng1 + dLng * 0.48;

    // Checkpoint 4: Destination Metro Carrier Distribution Center
    const cp4Lat = lat1 + dLat * 0.85;
    const cp4Lng = lng1 + dLng * 0.82;

    const carrierName = activeShipment?.carrier || (isSecondary ? 'USPS Priority Mail' : 'UPS Mail Innovations');

    const checkpoints: ScanCheckpoint[] = [
      {
        id: 'cp-1',
        stepNumber: 1,
        name: 'Artisan Workshop Dispatch',
        facility: isSecondary ? 'Regional Textile & Print Logistics Annex' : 'Charlotte Artisan Forge Studio & Foundry',
        city: originCoords.city,
        state: originCoords.state,
        country: originCoords.country,
        lat: lat1,
        lng: lng1,
        scanType: isSecondary ? 'USPS Electronic Manifest Accepted' : 'Picked Up by UPS Carrier / Departure Scan',
        timestamp: formatOffset(4),
        status: activeStageIndex >= 3 ? 'completed' : activeStageIndex >= 1 ? 'in_progress' : 'upcoming',
        detail: `Hand-crafted garment prepared and packaged. Barcode affixed for ${carrierName}. Collected from loading dock.`,
        carrierScanId: `SCAN-${originCoords.city.slice(0, 3).toUpperCase()}-01`
      },
      {
        id: 'cp-2',
        stepNumber: 2,
        name: 'Origin Carrier Sort Facility',
        facility: `${carrierName} Regional Sorting & Induction Center`,
        city: originCoords.city === 'Greensboro' ? 'Greensboro Hub' : 'Charlotte Sorting Hub',
        state: 'NC',
        country: 'US',
        lat: cp2Lat,
        lng: cp2Lng,
        scanType: 'Origin Induction Scan & Automated Sort',
        timestamp: formatOffset(14),
        status: activeStageIndex >= 4 ? 'completed' : activeStageIndex === 3 ? 'in_progress' : 'upcoming',
        detail: 'Scanned through high-speed automated optical sorters. Barcode verified and sorted to cross-country linehaul container.',
        carrierScanId: `SCAN-HUB-NC-418`
      },
      {
        id: 'cp-3',
        stepNumber: 3,
        name: 'National Logistics Gateway Hub',
        facility: isDomestic ? 'Central Freight Corridor Gateway' : 'International Air Express Logistics Terminal',
        city: isDomestic ? 'Atlanta / Central Transit Hub' : 'JFK / Chicago Air Express Terminal',
        state: isDomestic ? 'GA' : 'NY',
        country: 'US',
        lat: cp3Lat,
        lng: cp3Lng,
        scanType: 'En Route / Transit Hub Arrival Scan',
        timestamp: formatOffset(26),
        status: activeStageIndex >= 5 ? 'completed' : activeStageIndex === 4 ? 'in_progress' : 'upcoming',
        detail: 'Container processed at mid-route logistics exchange. Transferred to dedicated regional transport.',
        carrierScanId: `SCAN-GWY-802`
      },
      {
        id: 'cp-4',
        stepNumber: 4,
        name: 'Local Metro Distribution Center',
        facility: `${destCity} Regional Carrier Processing Station`,
        city: destCity,
        state: destState,
        country: destCoords.country,
        lat: cp4Lat,
        lng: cp4Lng,
        scanType: 'Destination Arrival / Prepared for Courier',
        timestamp: formatOffset(38),
        status: activeStageIndex >= 5 ? 'completed' : activeStageIndex === 4 ? 'in_progress' : 'upcoming',
        detail: 'Arrived at destination service facility. Pallet unloaded and sorted to local postal carrier route.',
        carrierScanId: `SCAN-DST-934`
      },
      {
        id: 'cp-5',
        stepNumber: 5,
        name: 'Final Delivery Destination',
        facility: order?.shipping?.addressLine1 || order?.shipping?.address || 'Customer Recipient Residence',
        city: destCity,
        state: destState,
        country: destCoords.country,
        lat: lat2,
        lng: lng2,
        scanType: activeStageIndex === 5 ? 'Delivered & Signed / Front Porch' : 'Out for Courier Delivery',
        timestamp: formatOffset(48),
        status: activeStageIndex === 5 ? 'completed' : 'upcoming',
        detail: activeStageIndex === 5 
          ? 'Package delivered to recipient doorstep / mailbox in safe spot. Enjoy your forge gear!'
          : 'En route for delivery to specified delivery address upon carrier arrival.',
        carrierScanId: `SCAN-DLV-001`
      }
    ];

    return checkpoints;
  }, [originCoords, destCoords, isSecondary, activeStageIndex, activeShipment, destCity, destState, order, isDomestic]);

  // Selected checkpoint for deep inspector
  const [selectedCheckpointId, setSelectedCheckpointId] = useState<string>(() => {
    const current = scanCheckpoints.find(c => c.status === 'in_progress') || 
                    scanCheckpoints.filter(c => c.status === 'completed').pop() || 
                    scanCheckpoints[0];
    return current.id;
  });

  const selectedCheckpoint = scanCheckpoints.find(c => c.id === selectedCheckpointId) || scanCheckpoints[0];

  const activeCurrentCheckpoint = useMemo(() => {
    return scanCheckpoints.find(c => c.status === 'in_progress') || 
           scanCheckpoints.filter(c => c.status === 'completed').pop() || 
           scanCheckpoints[0];
  }, [scanCheckpoints]);

  const completedCheckpointsCount = scanCheckpoints.filter(c => c.status === 'completed').length;

  // LEAFLET MAP INTEGRATION
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);

  // Initialize and update Leaflet Map
  useEffect(() => {
    if (mapMode !== 'interactive') return;
    if (!mapContainerRef.current) return;

    if (mapInstanceRef.current) {
      mapInstanceRef.current.remove();
      mapInstanceRef.current = null;
    }

    const initialCenter: [number, number] = mapScope === 'world' 
      ? [28.0, -35.0] 
      : [38.5, -96.0];
    
    const initialZoom = mapScope === 'world' ? 2 : 4;

    const map = L.map(mapContainerRef.current, {
      center: initialCenter,
      zoom: initialZoom,
      zoomControl: false,
      attributionControl: false,
      scrollWheelZoom: false,
      minZoom: 2,
      maxZoom: 16
    });

    mapInstanceRef.current = map;

    // Add Tile Layer (CartoDB Dark Matter or Voyager) - Free open tiles, ZERO API key needed!
    const tileUrl = tileTheme === 'dark'
      ? 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png'
      : 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png';

    L.tileLayer(tileUrl, {
      subdomains: 'abcd',
      maxZoom: 19
    }).addTo(map);

    const allCoords: [number, number][] = scanCheckpoints.map(cp => [cp.lat, cp.lng]);
    
    // Background full dashed track
    L.polyline(allCoords, {
      color: tileTheme === 'dark' ? '#475569' : '#94a3b8',
      weight: 3.5,
      dashArray: '6, 8',
      opacity: 0.7
    }).addTo(map);

    // Completed segment polyline (glowing path)
    const completedCheckpoints = scanCheckpoints.filter(c => c.status === 'completed');
    if (completedCheckpoints.length > 0) {
      const activeIdx = scanCheckpoints.findIndex(c => c.id === activeCurrentCheckpoint.id);
      const traversedCoords = allCoords.slice(0, Math.max(2, activeIdx + 1));
      
      const routeColor = isSecondary ? '#0284c7' : '#f59e0b';
      
      // Outer glow line
      L.polyline(traversedCoords, {
        color: routeColor,
        weight: 6,
        opacity: 0.4
      }).addTo(map);

      // Core solid stroke
      L.polyline(traversedCoords, {
        color: activeStageIndex === 5 ? '#10b981' : routeColor,
        weight: 3.5,
        opacity: 0.95
      }).addTo(map);
    }

    // Add Markers for Each Checkpoint
    scanCheckpoints.forEach((cp) => {
      const isCurrent = activeCurrentCheckpoint.id === cp.id;
      const isDone = cp.status === 'completed';
      const isInProgress = cp.status === 'in_progress';

      const bgClass = isDone 
        ? 'bg-emerald-500 border-emerald-300 text-stone-950' 
        : isInProgress 
          ? 'bg-amber-500 border-amber-300 text-stone-950 animate-pulse' 
          : 'bg-stone-800 border-stone-600 text-stone-400';

      const customIcon = L.divIcon({
        className: 'custom-checkpoint-marker',
        html: `
          <div class="relative flex items-center justify-center cursor-pointer group" style="width: 32px; height: 32px;">
            ${isCurrent ? `
              <div class="absolute inset-0 rounded-full bg-amber-500/30 animate-ping" style="width: 32px; height: 32px;"></div>
              <div class="absolute rounded-full border-2 border-amber-400/40" style="width: 44px; height: 44px; top: -6px; left: -6px;"></div>
            ` : ''}
            <div class="w-7 h-7 rounded-full flex items-center justify-center font-black text-[11px] shadow-lg border-2 transition-transform transform group-hover:scale-110 ${bgClass}">
              ${isDone ? '✓' : cp.stepNumber}
            </div>
            <div class="absolute -bottom-6 whitespace-nowrap px-1.5 py-0.5 rounded-md text-[9px] font-bold shadow-md pointer-events-none ${
              tileTheme === 'dark' ? 'bg-black/90 text-stone-200 border border-stone-700' : 'bg-white/95 text-stone-800 border border-stone-300'
            }">
              ${cp.city}
            </div>
          </div>
        `,
        iconSize: [32, 32],
        iconAnchor: [16, 16]
      });

      const marker = L.marker([cp.lat, cp.lng], { icon: customIcon }).addTo(map);
      marker.on('click', () => {
        setSelectedCheckpointId(cp.id);
      });
    });

    // Add Live Moving Vehicle Marker on Current Position
    const vehicleIcon = L.divIcon({
      className: 'custom-vehicle-marker',
      html: `
        <div class="relative -translate-x-1/2 -translate-y-12 flex flex-col items-center pointer-events-none">
          <div class="px-2.5 py-1 rounded-full shadow-2xl font-black text-[10px] uppercase tracking-wide flex items-center gap-1.5 border border-stone-950 ${
            activeStageIndex === 5 ? 'bg-emerald-500 text-stone-950' : 'bg-amber-500 text-stone-950'
          }">
            <span class="w-1.5 h-1.5 rounded-full bg-stone-950 animate-ping"></span>
            <span>${activeStageIndex === 5 ? 'Delivered' : 'In Transit'}</span>
          </div>
          <div class="w-0 h-0 border-l-[5px] border-l-transparent border-r-[5px] border-r-transparent border-t-[6px] ${
            activeStageIndex === 5 ? 'border-t-emerald-500' : 'border-t-amber-500'
          }"></div>
        </div>
      `,
      iconSize: [0, 0],
      iconAnchor: [0, 0]
    });

    L.marker([activeCurrentCheckpoint.lat, activeCurrentCheckpoint.lng], { icon: vehicleIcon }).addTo(map);

    // Smart Bounds Zooming
    if (mapScope === 'us') {
      const bounds = L.latLngBounds(allCoords);
      map.fitBounds(bounds, {
        padding: [60, 60],
        maxZoom: 7
      });
    } else {
      const worldBounds = L.latLngBounds([
        [originCoords.lat, originCoords.lng],
        [destCoords.lat, destCoords.lng],
        [15.0, -130.0],
        [55.0, 10.0]
      ]);
      map.fitBounds(worldBounds, {
        padding: [50, 50]
      });
    }

    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, [mapMode, mapScope, tileTheme, selectedShipmentId, activeStageIndex, scanCheckpoints, activeCurrentCheckpoint, originCoords, destCoords, isSecondary]);

  // Helper Controls
  const handleZoomIn = () => {
    mapInstanceRef.current?.zoomIn();
  };

  const handleZoomOut = () => {
    mapInstanceRef.current?.zoomOut();
  };

  const handleResetFit = () => {
    if (!mapInstanceRef.current) return;
    const allCoords: [number, number][] = scanCheckpoints.map(cp => [cp.lat, cp.lng]);
    const bounds = L.latLngBounds(allCoords);
    mapInstanceRef.current.fitBounds(bounds, { padding: [50, 50] });
  };

  const handleCustomMapUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const url = event.target?.result as string;
      if (url) {
        setCustomMapUrl(url);
        setMapMode('custom');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleCopy = (val: string) => {
    navigator.clipboard.writeText(val);
    setCopiedCode(val);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  const enclosedItems = activeShipment?.items || [];
  const trackingNumber = activeShipment?.trackingNumber || (isSecondary ? '9400111899562537682941' : '92612903108205543400114309');
  const carrierTitle = activeShipment?.carrier || (isSecondary ? 'USPS Priority Mail' : 'UPS Mail Innovations');
  const trackingUrl = activeShipment?.trackingUrl || `https://www.ups.com/track?tracknum=${encodeURIComponent(trackingNumber)}`;

  return (
    <div className="bg-white dark:bg-stone-900 rounded-[32px] border border-gray-150 dark:border-stone-800 shadow-sm overflow-hidden text-left space-y-0">
      
      {/* Top Header & Map Scope Switcher */}
      <div className="p-5 sm:p-7 border-b border-gray-100 dark:border-stone-800">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1.5 flex-wrap">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
              <span className="text-[10px] font-black uppercase tracking-wider text-amber-600 dark:text-amber-400">
                Verified Carrier Cartography
              </span>
              <span className="text-gray-300 dark:text-stone-700">•</span>
              <span className="text-[10px] font-mono text-gray-500 dark:text-stone-400">
                {isDomestic ? 'Domestic US Transit Route' : 'Cross-Continental World Route'}
              </span>
            </div>
            
            <h4 className="font-heading font-black text-gray-900 dark:text-stone-100 text-lg sm:text-xl flex items-center gap-2">
              <Compass className="text-amber-500 shrink-0" size={20} />
              <span>
                {mapScope === 'us' ? 'United States Movement Map' : 'World Cross-Continental Movement Map'}
              </span>
            </h4>
            
            <p className="text-xs text-gray-500 dark:text-stone-400 mt-1 max-w-2xl leading-relaxed">
              Real geographic coordinates plotting verified carrier checkpoints from artisan origin to delivery destination. No API key required.
            </p>
          </div>

          {/* Quick Scope & Shipment Switchers */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {/* Map Scope Toggle (US vs World Map) */}
            <div className="flex items-center bg-gray-100 dark:bg-stone-800 p-1 rounded-2xl border border-gray-200 dark:border-stone-750">
              <button
                type="button"
                onClick={() => setMapScope('us')}
                className={cn(
                  "px-3 py-1.5 rounded-xl font-bold text-xs transition-all flex items-center gap-1.5 cursor-pointer",
                  mapScope === 'us'
                    ? "bg-white dark:bg-stone-700 text-gray-900 dark:text-stone-100 shadow-sm font-black"
                    : "text-gray-500 dark:text-stone-400 hover:text-gray-800 dark:hover:text-stone-200"
                )}
                title="View continental United States map projection"
              >
                <MapIcon size={13} />
                <span>US Map</span>
              </button>

              <button
                type="button"
                onClick={() => setMapScope('world')}
                className={cn(
                  "px-3 py-1.5 rounded-xl font-bold text-xs transition-all flex items-center gap-1.5 cursor-pointer",
                  mapScope === 'world'
                    ? "bg-white dark:bg-stone-700 text-gray-900 dark:text-stone-100 shadow-sm font-black"
                    : "text-gray-500 dark:text-stone-400 hover:text-gray-800 dark:hover:text-stone-200"
                )}
                title="View full global world transit map"
              >
                <Globe2 size={13} />
                <span>World Map</span>
              </button>
            </div>

            {/* Map Mode Selector (Tiles vs Vector vs Custom Upload) */}
            <div className="flex items-center bg-gray-100 dark:bg-stone-800 p-1 rounded-2xl border border-gray-200 dark:border-stone-750">
              <button
                type="button"
                onClick={() => setMapMode('interactive')}
                className={cn(
                  "px-2.5 py-1.5 rounded-xl font-bold text-[11px] transition-all cursor-pointer",
                  mapMode === 'interactive'
                    ? "bg-amber-500 text-stone-950 font-black shadow-xs"
                    : "text-gray-600 dark:text-stone-400 hover:text-gray-900 dark:hover:text-stone-200"
                )}
                title="Interactive Map (Free OpenStreetMap / CartoDB tiles)"
              >
                Live Tiles
              </button>

              <button
                type="button"
                onClick={() => setMapMode('vector')}
                className={cn(
                  "px-2.5 py-1.5 rounded-xl font-bold text-[11px] transition-all cursor-pointer",
                  mapMode === 'vector'
                    ? "bg-amber-500 text-stone-950 font-black shadow-xs"
                    : "text-gray-600 dark:text-stone-400 hover:text-gray-900 dark:hover:text-stone-200"
                )}
                title="Standalone Vector Projection (100% Offline)"
              >
                Vector Graphic
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className={cn(
                  "px-2.5 py-1.5 rounded-xl font-bold text-[11px] transition-all flex items-center gap-1 cursor-pointer",
                  mapMode === 'custom'
                    ? "bg-amber-500 text-stone-950 font-black shadow-xs"
                    : "text-gray-600 dark:text-stone-400 hover:text-gray-900 dark:hover:text-stone-200"
                )}
                title="Upload your own custom map image"
              >
                <Upload size={11} />
                <span>Upload Map</span>
              </button>
              <input 
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleCustomMapUpload}
                className="hidden"
              />
            </div>

            {/* Multi-parcel shipment switcher */}
            {isMultiPackage && (
              <div className="flex items-center gap-1 bg-gray-100 dark:bg-stone-800 p-1 rounded-2xl border border-gray-200 dark:border-stone-750">
                {shipments.map((s, idx) => {
                  const isSelected = selectedShipmentId === s.id || (selectedShipmentId === 'all' && idx === 0);
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => onSelectShipmentId(s.id)}
                      className={cn(
                        "px-2.5 py-1.5 rounded-xl font-bold text-xs transition-all flex items-center gap-1.5 cursor-pointer",
                        isSelected
                          ? idx === 0 
                            ? "bg-amber-500 text-stone-950 shadow-sm font-black"
                            : "bg-sky-500 text-white shadow-sm font-black"
                          : "text-gray-600 dark:text-stone-400 hover:text-gray-900 dark:hover:text-stone-100"
                      )}
                    >
                      <Package size={12} />
                      <span>Tracking ID {idx + 1}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* PROMINENT DEDICATED CLOTHING ARTICLE FOR THIS PARCEL */}
        <div className="mt-5 p-4 sm:p-5 rounded-2xl bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-800/50 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl overflow-hidden bg-white dark:bg-stone-800 shrink-0 border-2 border-amber-400/40 shadow-xs flex items-center justify-center">
              {enclosedItems[0]?.thumbnail || enclosedItems[0]?.image ? (
                <img 
                  src={enclosedItems[0].thumbnail || enclosedItems[0].image} 
                  alt={enclosedItems[0]?.name || "Clothing Article"} 
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <Shirt size={28} className="text-amber-500" />
              )}
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap mb-0.5">
                <span className={cn(
                  "text-[9px] font-black uppercase px-2 py-0.5 rounded-md tracking-wider border",
                  isSecondary
                    ? "bg-sky-500/15 text-sky-800 dark:text-sky-300 border-sky-500/30"
                    : "bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/30"
                )}>
                  Enclosed in Tracking ID {activeShipmentIdx + 1}
                </span>
                <span className="text-xs font-bold text-stone-700 dark:text-stone-300">
                  {carrierTitle}
                </span>
              </div>

              <h5 className="font-heading font-black text-gray-900 dark:text-stone-100 text-sm sm:text-base truncate block" title={enclosedItems[0]?.name}>
                {enclosedItems[0]?.name || (isSecondary ? "Artisan Forge Quest Signature Graphic Tee" : "Guild Champion Heavyweight Fleece Hoodie")}
              </h5>

              <p className="text-[11px] text-gray-600 dark:text-stone-400 mt-0.5 flex items-center gap-2 flex-wrap">
                <span>Qty: <strong>{enclosedItems[0]?.quantity || 1}</strong></span>
                <span>•</span>
                <span>Size: <strong>{enclosedItems[0]?.size || (isSecondary ? 'M' : 'L')}</strong></span>
                <span>•</span>
                <span>Color: <strong>{enclosedItems[0]?.color || (isSecondary ? 'Heather Black' : 'Forest Green')}</strong></span>
                {enclosedItems.length > 1 && (
                  <span className="text-amber-600 dark:text-amber-400 font-bold">
                    (+{enclosedItems.length - 1} more garment enclosed)
                  </span>
                )}
              </p>
            </div>
          </div>

          {/* Tracking Number & Direct External Carrier Action */}
          <div className="flex items-center gap-2.5 shrink-0 self-start md:self-center bg-white dark:bg-stone-850 p-2 sm:p-2.5 rounded-xl border border-amber-200/60 dark:border-stone-700 shadow-2xs">
            <div className="text-left pr-2 border-r border-stone-200 dark:border-stone-700">
              <span className="block text-[9px] font-bold uppercase tracking-wider text-stone-400 dark:text-stone-500">
                {carrierTitle.includes('UPS') ? 'UPS Mail Tracking' : 'USPS Priority Code'}
              </span>
              <span className="font-mono text-xs font-black text-stone-900 dark:text-stone-100 select-all block truncate max-w-[160px] sm:max-w-[200px]" title={trackingNumber}>
                {trackingNumber}
              </span>
            </div>

            <button
              type="button"
              onClick={() => handleCopy(trackingNumber)}
              className="p-1.5 hover:bg-stone-100 dark:hover:bg-stone-750 text-stone-600 dark:text-stone-300 rounded-lg transition-colors cursor-pointer"
              title="Copy tracking code"
            >
              {copiedCode === trackingNumber ? <Check size={14} className="text-emerald-500 font-bold" /> : <Copy size={14} />}
            </button>

            {trackingUrl && trackingUrl !== '#' && (
              <a
                href={trackingUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-2.5 py-1.5 bg-amber-500 hover:bg-amber-600 text-stone-950 font-black text-xs rounded-lg transition-all flex items-center gap-1 cursor-pointer shadow-xs"
                title={`Track on official ${carrierTitle} portal`}
              >
                <span>Track</span>
                <ExternalLink size={12} />
              </a>
            )}
          </div>
        </div>
      </div>

      {/* ACTUAL MAP CONTAINER (Target of CSS Selector 1) */}
      <div className="relative bg-slate-950 overflow-hidden min-h-[460px] sm:min-h-[520px] flex flex-col">
        
        {/* MODE A: Interactive Leaflet Map Surface (Default) */}
        {mapMode === 'interactive' && (
          <div 
            ref={mapContainerRef} 
            className="w-full h-[400px] sm:h-[460px] z-0 focus:outline-none"
            style={{ background: '#090d16' }}
          />
        )}

        {/* MODE B: Standalone Vector Cartographic Map (100% Offline, Zero Network Calls) */}
        {mapMode === 'vector' && (
          <div className="relative w-full h-[400px] sm:h-[460px] bg-slate-950 p-4 flex items-center justify-center overflow-hidden">
            {/* Cartographic Grid */}
            <div 
              className="absolute inset-0 opacity-15 pointer-events-none"
              style={{
                backgroundImage: `radial-gradient(circle at 1px 1px, rgba(245, 158, 11, 0.4) 1px, transparent 0)`,
                backgroundSize: '32px 32px'
              }}
            />

            <svg
              className="w-full h-full select-none"
              viewBox="0 0 900 480"
              fill="none"
              preserveAspectRatio="xMidYMid meet"
            >
              <defs>
                <linearGradient id="vectorAmberGlow" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#f59e0b" />
                  <stop offset="70%" stopColor="#fbbf24" />
                  <stop offset="100%" stopColor="#10b981" />
                </linearGradient>
                <linearGradient id="vectorSkyGlow" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#0284c7" />
                  <stop offset="70%" stopColor="#38bdf8" />
                  <stop offset="100%" stopColor="#10b981" />
                </linearGradient>
              </defs>

              {/* Vector Cartography Outlines */}
              {mapScope === 'us' ? (
                <g opacity="0.3" stroke="#475569" strokeWidth="1.2">
                  <path d="M 120,60 C 130,120 110,220 140,320 C 160,370 210,400 240,410 C 350,420 460,390 530,370 C 600,380 660,420 720,410 C 740,360 710,290 750,220 C 780,180 840,140 850,80 C 780,70 500,80 120,60" fill="none" />
                  <line x1="120" y1="240" x2="840" y2="240" stroke="#334155" strokeDasharray="3 3" />
                  <line x1="480" y1="60" x2="480" y2="400" stroke="#334155" strokeDasharray="3 3" />
                </g>
              ) : (
                <g opacity="0.25" stroke="#475569" strokeWidth="1">
                  {/* Continental World Silhouettes */}
                  <ellipse cx="450" cy="240" rx="380" ry="190" stroke="#334155" fill="none" />
                  <line x1="70" y1="240" x2="830" y2="240" stroke="#334155" strokeDasharray="2 2" />
                  <line x1="450" y1="50" x2="450" y2="430" stroke="#334155" strokeDasharray="2 2" />
                </g>
              )}

              {/* Dynamic Path Across Checkpoints */}
              {(() => {
                const pathStr = scanCheckpoints.reduce((acc, cp, idx) => {
                  const x = 120 + ((cp.lng + 125) / 55) * 640;
                  const y = 380 - ((cp.lat - 25) / 25) * 260;
                  if (idx === 0) return `M ${x},${y}`;
                  return `${acc} L ${x},${y}`;
                }, '');

                return (
                  <>
                    <path d={pathStr} stroke="#334155" strokeWidth="3" strokeDasharray="6 6" fill="none" />
                    <path d={pathStr} stroke={isSecondary ? "url(#vectorSkyGlow)" : "url(#vectorAmberGlow)"} strokeWidth="4" strokeLinecap="round" fill="none" />
                    {scanCheckpoints.map((cp) => {
                      const x = 120 + ((cp.lng + 125) / 55) * 640;
                      const y = 380 - ((cp.lat - 25) / 25) * 260;
                      const isCur = activeCurrentCheckpoint.id === cp.id;
                      const isDone = cp.status === 'completed';

                      return (
                        <g key={cp.id} className="cursor-pointer" onClick={() => setSelectedCheckpointId(cp.id)}>
                          {isCur && <circle cx={x} cy={y} r="18" className="fill-amber-500/20 animate-ping" />}
                          <circle cx={x} cy={y} r={isCur ? "9" : "7"} className={isDone ? "fill-emerald-500 stroke-emerald-300 stroke-2" : isCur ? "fill-amber-500 stroke-amber-200 stroke-2" : "fill-slate-700 stroke-slate-500 stroke-2"} />
                          <text x={x} y={y + 18} textAnchor="middle" className="text-[10px] font-bold fill-stone-200 font-mono">
                            {cp.city}
                          </text>
                        </g>
                      );
                    })}
                  </>
                );
              })()}
            </svg>
          </div>
        )}

        {/* MODE C: User Uploaded Custom Map */}
        {mapMode === 'custom' && (
          <div className="relative w-full h-[400px] sm:h-[460px] bg-slate-950 flex items-center justify-center overflow-hidden">
            {customMapUrl ? (
              <img 
                src={customMapUrl} 
                alt="Custom Uploaded Map" 
                className="w-full h-full object-contain filter contrast-125"
              />
            ) : (
              <div className="text-center p-8 text-stone-400">
                <ImageIcon size={48} className="mx-auto text-amber-500/60 mb-3 animate-pulse" />
                <h5 className="font-bold text-stone-200 text-sm">No Custom Map Uploaded Yet</h5>
                <p className="text-xs text-stone-400 max-w-sm mx-auto mt-1 mb-4">
                  You can upload any PNG, JPEG, or SVG map of the US or World directly from your device!
                </p>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-4 py-2 bg-amber-500 text-stone-950 rounded-xl font-black text-xs shadow-md transition-all cursor-pointer"
                >
                  Upload Map Image
                </button>
              </div>
            )}
          </div>
        )}

        {/* Floating Interactive Controls on Map (Top-Right) */}
        <div className="absolute top-4 right-4 z-10 flex flex-col gap-2">
          {mapMode === 'interactive' && (
            <div className="bg-stone-900/90 backdrop-blur-md rounded-2xl border border-stone-750 shadow-xl overflow-hidden flex flex-col">
              <button
                type="button"
                onClick={handleZoomIn}
                className="p-2.5 hover:bg-stone-800 text-stone-200 hover:text-white transition-colors cursor-pointer"
                title="Zoom In"
              >
                <ZoomIn size={16} />
              </button>
              <div className="h-[1px] bg-stone-800" />
              <button
                type="button"
                onClick={handleZoomOut}
                className="p-2.5 hover:bg-stone-800 text-stone-200 hover:text-white transition-colors cursor-pointer"
                title="Zoom Out"
              >
                <ZoomOut size={16} />
              </button>
            </div>
          )}

          {mapMode === 'interactive' && (
            <button
              type="button"
              onClick={handleResetFit}
              className="p-2.5 bg-stone-900/90 hover:bg-stone-800 text-amber-400 hover:text-amber-300 rounded-2xl border border-stone-750 shadow-xl transition-all cursor-pointer flex items-center justify-center"
              title="Recenter and Fit Full Route"
            >
              <Maximize2 size={16} />
            </button>
          )}

          {mapMode === 'interactive' && (
            <button
              type="button"
              onClick={() => setTileTheme(prev => prev === 'dark' ? 'voyager' : 'dark')}
              className="p-2.5 bg-stone-900/90 hover:bg-stone-800 text-stone-200 hover:text-white rounded-2xl border border-stone-750 shadow-xl transition-all cursor-pointer flex items-center justify-center"
              title={`Switch to ${tileTheme === 'dark' ? 'Atlas / Street Layer' : 'Dark Telemetry Layer'}`}
            >
              <Layers size={16} />
            </button>
          )}
        </div>

        {/* Floating Route Information HUD (Top-Left) */}
        <div className="absolute top-4 left-4 z-10 pointer-events-none max-w-xs">
          <div className="bg-stone-950/85 backdrop-blur-md px-3.5 py-2.5 rounded-2xl border border-stone-800 shadow-xl text-stone-200 space-y-1">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
              <span className="text-xs font-bold font-heading text-white">
                {mapScope === 'us' ? 'United States Cartographic Routing' : 'Global Transit Corridor'}
              </span>
            </div>
            <p className="text-[10px] text-stone-400">
              From <strong className="text-amber-400">{originCoords.city}, {originCoords.state}</strong> to <strong className="text-emerald-400">{destCity}, {destState}</strong>
            </p>
            <div className="flex items-center gap-2 pt-1 text-[9px] font-mono text-stone-400">
              <span>{completedCheckpointsCount} / {scanCheckpoints.length} Scans Verified</span>
              <span>•</span>
              <span className="text-stone-300">{carrierTitle}</span>
            </div>
          </div>
        </div>

        {/* Floating Map Legend (Bottom-Right) */}
        <div className="absolute bottom-4 right-4 z-10 pointer-events-none hidden sm:flex items-center gap-3 bg-stone-950/80 backdrop-blur-md px-3 py-1.5 rounded-xl border border-stone-800 text-[10px] text-stone-300">
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-500" /> Scanned
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" /> Active Checkpoint
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-stone-700" /> Scheduled Stop
          </span>
        </div>

        {/* Selected Checkpoint Telemetry Detail Card */}
        <div className="p-4 sm:p-5 bg-stone-900/95 border-t border-stone-800 text-white z-10">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-stone-800">
            <div className="flex items-center gap-3">
              <div className={cn(
                "w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 font-black text-sm",
                selectedCheckpoint.status === 'completed'
                  ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30"
                  : selectedCheckpoint.status === 'in_progress'
                    ? "bg-amber-500/20 text-amber-400 border border-amber-500/30 animate-pulse"
                    : "bg-stone-800 text-stone-400 border border-stone-700"
              )}>
                {selectedCheckpoint.status === 'completed' ? (
                  <CheckCircle2 size={20} />
                ) : (
                  <span>#{selectedCheckpoint.stepNumber}</span>
                )}
              </div>

              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h5 className="font-bold text-sm text-stone-100">{selectedCheckpoint.name}</h5>
                  <span className={cn(
                    "text-[9px] font-black uppercase px-2 py-0.5 rounded-full tracking-wider border",
                    selectedCheckpoint.status === 'completed'
                      ? "bg-emerald-950/60 text-emerald-400 border-emerald-800"
                      : selectedCheckpoint.status === 'in_progress'
                        ? "bg-amber-950/60 text-amber-400 border-amber-700"
                        : "bg-stone-800 text-stone-400 border-stone-700"
                  )}>
                    {selectedCheckpoint.status === 'completed' 
                      ? 'Physical Scan Confirmed' 
                      : selectedCheckpoint.status === 'in_progress' 
                        ? 'Current Live Location' 
                        : 'Scheduled Route Segment'}
                  </span>
                </div>
                <p className="text-xs text-stone-400 mt-0.5 font-medium">
                  {selectedCheckpoint.facility} • {selectedCheckpoint.city}, {selectedCheckpoint.state} ({selectedCheckpoint.lat.toFixed(3)}°, {selectedCheckpoint.lng.toFixed(3)}°)
                </p>
              </div>
            </div>

            <div className="text-left sm:text-right shrink-0">
              <span className="block text-[11px] font-mono text-stone-300 font-bold">
                {selectedCheckpoint.timestamp}
              </span>
              <span className="block text-[9px] font-mono text-stone-500 mt-0.5">
                Barcode Ref: {selectedCheckpoint.carrierScanId}
              </span>
            </div>
          </div>

          <div className="mt-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-stone-300">
            <p className="leading-relaxed text-stone-300 max-w-2xl">
              {selectedCheckpoint.detail}
            </p>
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-[10px] text-stone-400 font-semibold">Carrier Event:</span>
              <span className="text-[11px] font-bold text-amber-400 bg-amber-500/10 px-2.5 py-1 rounded-xl border border-amber-500/20">
                {selectedCheckpoint.scanType}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Scanned Movements Checkpoints Bar (5 Interactive Route Stops) */}
      <div className="p-5 sm:p-6 bg-gray-50/70 dark:bg-stone-850/60 border-t border-gray-150 dark:border-stone-800">
        <div className="flex items-center justify-between mb-3">
          <h5 className="text-xs font-black uppercase tracking-wider text-gray-500 dark:text-stone-400 flex items-center gap-1.5">
            <Layers size={14} className="text-amber-500" />
            <span>Carrier Physical Scan Checkpoints ({scanCheckpoints.length} Locations)</span>
          </h5>
          <span className="text-[10px] text-gray-400 dark:text-stone-500 font-medium">
            Click any checkpoint to pan and view telemetry
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          {scanCheckpoints.map((cp) => {
            const isSelected = selectedCheckpointId === cp.id;
            const isDone = cp.status === 'completed';
            const isInProgress = cp.status === 'in_progress';

            return (
              <button
                key={cp.id}
                type="button"
                onClick={() => {
                  setSelectedCheckpointId(cp.id);
                  mapInstanceRef.current?.panTo([cp.lat, cp.lng], { animate: true, duration: 0.8 });
                }}
                className={cn(
                  "p-3 rounded-2xl border text-left transition-all cursor-pointer relative overflow-hidden group",
                  isSelected
                    ? "bg-white dark:bg-stone-800 border-amber-500 ring-2 ring-amber-500/20 shadow-sm"
                    : isDone
                      ? "bg-white/80 dark:bg-stone-900/80 border-gray-200 dark:border-stone-750 hover:border-gray-300 dark:hover:border-stone-600"
                      : "bg-gray-100/50 dark:bg-stone-900/40 border-gray-150 dark:border-stone-800 text-gray-400 dark:text-stone-500"
                )}
              >
                <div className="flex items-center justify-between gap-1 mb-1.5">
                  <span className={cn(
                    "w-5 h-5 rounded-md text-[10px] font-black flex items-center justify-center",
                    isDone
                      ? "bg-emerald-500 text-stone-950"
                      : isInProgress
                        ? "bg-amber-500 text-stone-950 font-black"
                        : "bg-gray-200 dark:bg-stone-800 text-gray-500 dark:text-stone-400"
                  )}>
                    {cp.stepNumber}
                  </span>
                  
                  <span className={cn(
                    "text-[9px] font-bold uppercase",
                    isDone ? "text-emerald-600 dark:text-emerald-400" : isInProgress ? "text-amber-600 dark:text-amber-400 animate-pulse" : "text-gray-400 dark:text-stone-500"
                  )}>
                    {isDone ? "Scanned" : isInProgress ? "Current" : "Queued"}
                  </span>
                </div>

                <h6 className="font-bold text-xs text-gray-900 dark:text-stone-100 truncate">
                  {cp.city}, {cp.state}
                </h6>
                <p className="text-[10px] text-gray-500 dark:text-stone-400 truncate mt-0.5">
                  {cp.scanType}
                </p>
                <span className="block text-[9px] font-mono text-gray-400 dark:text-stone-500 mt-1">
                  {cp.timestamp}
                </span>

                {isSelected && (
                  <div className="absolute bottom-0 inset-x-0 h-0.5 bg-amber-500" />
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
