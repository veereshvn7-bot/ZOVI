import React, { useState } from 'react';
import { Check, LocateFixed, MapPin, Plus, Trash2, X } from 'lucide-react';
import type { LocationSettings, SavedAddress } from '../types';
import { PRESET_AREAS, checkDeliveryServiceability } from '../utils/location';

interface AddressModalProps {
  isOpen: boolean;
  onClose: () => void;
  addresses: SavedAddress[];
  selectedId: string;
  locationSettings?: LocationSettings | null;
  onSelect: (id: string) => void;
  onAddAddress: (addr: Omit<SavedAddress, 'id'>) => void;
  onDeleteAddress: (id: string) => void;
}

export const AddressModal: React.FC<AddressModalProps> = ({
  isOpen,
  onClose,
  addresses,
  selectedId,
  locationSettings,
  onSelect,
  onAddAddress,
  onDeleteAddress,
}) => {
  const [showForm, setShowForm] = useState(false);
  const [label, setLabel] = useState<'Home' | 'Work' | 'Other'>('Home');
  const [line1, setLine1] = useState('');
  const [landmark, setLandmark] = useState('');
  const [lat, setLat] = useState<number | undefined>(PRESET_AREAS[0].lat);
  const [lng, setLng] = useState<number | undefined>(PRESET_AREAS[0].lng);
  const [selectedArea, setSelectedArea] = useState(PRESET_AREAS[0].name);
  const [gpsBusy, setGpsBusy] = useState(false);
  const [gpsMsg, setGpsMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const activeZones = locationSettings?.zones.filter((z) => z.active) ?? [];
  const primaryZone = activeZones[0] ?? null;

  const handleUseGps = () => {
    if (!navigator.geolocation) {
      setGpsMsg('GPS not available on this device. Choose an area below.');
      return;
    }
    setGpsBusy(true);
    setGpsMsg(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const nextLat = Number(pos.coords.latitude.toFixed(6));
        const nextLng = Number(pos.coords.longitude.toFixed(6));
        setLat(nextLat);
        setLng(nextLng);
        setSelectedArea('GPS');
        setGpsBusy(false);
        setGpsMsg(`GPS pinned (${nextLat.toFixed(4)}, ${nextLng.toFixed(4)})`);
      },
      () => {
        setGpsBusy(false);
        setGpsMsg('Could not access GPS. Allow permission or choose an area below.');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!line1.trim()) return;
    onAddAddress({
      label,
      line1: line1.trim(),
      landmark: landmark.trim() || (selectedArea !== 'GPS' ? selectedArea : 'Bengaluru'),
      lat,
      lng,
    });
    setLine1('');
    setLandmark('');
    setGpsMsg(null);
    setShowForm(false);
  };

  const draftCheck = checkDeliveryServiceability(lat, lng, locationSettings);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="address-modal-title"
    >
      <div className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl max-h-[90vh] flex flex-col overflow-hidden shadow-xl">
        <div className="p-5 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h2 id="address-modal-title" className="text-lg font-extrabold text-[#1C1C1C]">
              Select Delivery Location
            </h2>
            {locationSettings?.enforced && primaryZone && (
              <p className="text-[11px] font-medium text-[#696969] mt-0.5 tabular-nums">
                Delivering within {primaryZone.radiusKm} km of {primaryZone.name}
                {activeZones.length > 1 ? ` + ${activeZones.length - 1} more` : ''}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close address selector"
            className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-slate-500 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-3">
          {addresses.map((addr) => {
            const active = addr.id === selectedId;
            const check = checkDeliveryServiceability(addr.lat, addr.lng, locationSettings);
            return (
              <div
                key={addr.id}
                className={`p-4 rounded-xl border flex items-start justify-between gap-3 transition-colors ${
                  active
                    ? check.serviceable
                      ? 'border-[#E23744] bg-[#FFF5F6]'
                      : 'border-amber-400 bg-amber-50/70'
                    : 'border-slate-200 bg-white'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    onSelect(addr.id);
                    onClose();
                  }}
                  className="flex-1 text-left flex items-start gap-3 min-w-0"
                >
                  <MapPin
                    className={`w-5 h-5 shrink-0 mt-0.5 ${
                      !check.serviceable
                        ? 'text-[#DC2626]'
                        : active
                          ? 'text-[#E23744]'
                          : 'text-slate-500'
                    }`}
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-[#1C1C1C]">{addr.label}</span>
                      {active && <Check className="w-4 h-4 text-[#E23744]" />}
                    </div>
                    <p className="text-xs text-[#494949] mt-0.5">{addr.line1}</p>
                    <p className="text-[11px] text-[#696969] mt-0.5">{addr.landmark}</p>
                    {locationSettings?.enforced && primaryZone && (
                      <p
                        className={`text-[11px] font-bold mt-1 tabular-nums ${
                          check.serviceable ? 'text-[#24963F]' : 'text-[#DC2626]'
                        }`}
                      >
                        {check.missingCoordinates
                          ? 'Location pin missing · Please re-add with GPS/Area'
                          : check.serviceable
                            ? `${check.distanceKm} km away · Within ${check.nearestZone?.radiusKm} km zone`
                            : `${check.distanceKm} km away · Outside ${check.nearestZone?.radiusKm} km limit`}
                      </p>
                    )}
                  </div>
                </button>
                {addresses.length > 1 && (
                  <button
                    type="button"
                    onClick={() => onDeleteAddress(addr.id)}
                    aria-label={`Delete ${addr.label} address`}
                    className="min-w-[40px] min-h-[40px] flex items-center justify-center text-slate-400 hover:text-[#E23744] rounded-lg"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            );
          })}

          {showForm ? (
            <form onSubmit={handleSave} className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-3">
              <div className="flex items-center gap-2">
                {(['Home', 'Work', 'Other'] as const).map((lbl) => (
                  <button
                    key={lbl}
                    type="button"
                    onClick={() => setLabel(lbl)}
                    className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold border ${
                      label === lbl
                        ? 'bg-[#1C1C1C] border-[#1C1C1C] text-white'
                        : 'bg-white border-slate-200 text-[#494949]'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={handleUseGps}
                disabled={gpsBusy}
                className="w-full min-h-[42px] px-3 rounded-xl border border-emerald-300 bg-emerald-50 hover:bg-emerald-100/70 text-[#24963F] text-xs font-bold flex items-center justify-center gap-2"
              >
                <LocateFixed className={`w-4 h-4 ${gpsBusy ? 'animate-pulse' : ''}`} />
                {gpsBusy ? 'Detecting your GPS location...' : 'Use My Current GPS Location'}
              </button>

              {gpsMsg && <p className="text-[11px] font-medium text-[#494949]">{gpsMsg}</p>}

              <div>
                <label htmlFor="addr-area-preset" className="block text-[11px] font-bold text-slate-600 mb-1">
                  Or select nearby area
                </label>
                <select
                  id="addr-area-preset"
                  value={selectedArea}
                  onChange={(e) => {
                    const chosen = PRESET_AREAS.find((a) => a.name === e.target.value);
                    if (chosen) {
                      setSelectedArea(chosen.name);
                      setLat(chosen.lat);
                      setLng(chosen.lng);
                      setGpsMsg(null);
                    }
                  }}
                  className="w-full h-10 px-3 rounded-xl bg-white border border-slate-200 text-xs font-medium text-[#1C1C1C]"
                >
                  {selectedArea === 'GPS' && <option value="GPS">Pinned GPS Location</option>}
                  {PRESET_AREAS.map((area) => (
                    <option key={area.name} value={area.name}>
                      {area.name}
                    </option>
                  ))}
                </select>
              </div>

              {locationSettings?.enforced && primaryZone && (
                <p
                  className={`text-[11px] font-bold tabular-nums ${
                    draftCheck.serviceable ? 'text-[#24963F]' : 'text-[#DC2626]'
                  }`}
                >
                  {draftCheck.serviceable
                    ? `${draftCheck.distanceKm} km from ${draftCheck.nearestZone?.name} · Delivery available`
                    : draftCheck.reason}
                </p>
              )}

              <input
                type="text"
                required
                value={line1}
                onChange={(e) => setLine1(e.target.value)}
                placeholder="House / Flat No., Street, Area"
                className="w-full h-11 px-3 rounded-xl bg-white border border-slate-200 text-sm text-[#1C1C1C]"
              />
              <input
                type="text"
                value={landmark}
                onChange={(e) => setLandmark(e.target.value)}
                placeholder="Nearby landmark & city"
                className="w-full h-11 px-3 rounded-xl bg-white border border-slate-200 text-sm text-[#1C1C1C]"
              />
              <div className="flex gap-2">
                <button
                  type="submit"
                  className="flex-1 min-h-[44px] rounded-xl bg-[#E23744] text-white text-sm font-semibold"
                >
                  Save Address
                </button>
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="min-h-[44px] px-4 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-[#494949]"
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setShowForm(true)}
              className="w-full min-h-[48px] rounded-xl border border-dashed border-[#E23744]/50 text-[#E23744] text-sm font-bold flex items-center justify-center gap-2 hover:bg-[#FFF5F6] transition-colors"
            >
              <Plus className="w-4 h-4" />
              Add New Address
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
