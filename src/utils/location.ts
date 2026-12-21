import type { DeliveryZone, LocationSettings } from '../types.ts';

export const DEFAULT_DELIVERY_RADIUS_KM = 8;

export const DEFAULT_DELIVERY_ZONE: DeliveryZone = {
  id: 'zone_jewargi',
  name: 'Jewargi',
  lat: 17.0139,
  lng: 76.7732,
  radiusKm: DEFAULT_DELIVERY_RADIUS_KM,
  active: true,
  updatedAt: 0,
};

export const PRESET_AREAS: { name: string; lat: number; lng: number }[] = [
  { name: 'Jewargi', lat: 17.0139, lng: 76.7732 },
  { name: 'Indiranagar', lat: 12.9784, lng: 77.6408 },
  { name: 'Koramangala', lat: 12.9352, lng: 77.6245 },
  { name: 'MG Road', lat: 12.9756, lng: 77.6066 },
  { name: 'HSR Layout', lat: 12.9121, lng: 77.6446 },
  { name: 'Bellandur', lat: 12.925, lng: 77.6762 },
  { name: 'Jayanagar', lat: 12.9299, lng: 77.5824 },
  { name: 'Whitefield (12 km)', lat: 12.9698, lng: 77.75 },
  { name: 'Electronic City (16 km)', lat: 12.8452, lng: 77.6602 },
  { name: 'Yelahanka (14 km)', lat: 13.1007, lng: 77.5963 },
];

export function isValidCoordinate(lat: unknown, lng: unknown): lat is number {
  return (
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

export function haversineDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371; // Earth radius in km
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

export interface ServiceabilityResult {
  serviceable: boolean;
  missingCoordinates: boolean;
  distanceKm: number | null;
  nearestZone: DeliveryZone | null;
  reason?: string;
}

export function checkDeliveryServiceability(
  lat: unknown,
  lng: unknown,
  settings?: LocationSettings | null
): ServiceabilityResult {
  if (!settings || !settings.enforced) {
    return {
      serviceable: true,
      missingCoordinates: false,
      distanceKm: null,
      nearestZone: settings?.zones.find((z) => z.active) ?? null,
    };
  }

  const activeZones = settings.zones.filter((z) => z.active);
  if (activeZones.length === 0) {
    return {
      serviceable: false,
      missingCoordinates: false,
      distanceKm: null,
      nearestZone: null,
      reason: 'Delivery is currently paused because no active delivery zones are configured.',
    };
  }

  if (!isValidCoordinate(lat, lng)) {
    return {
      serviceable: false,
      missingCoordinates: true,
      distanceKm: null,
      nearestZone: activeZones[0],
      reason: `Please set your GPS or area location so we can confirm you are within ${activeZones[0].radiusKm} km of ${activeZones[0].name}.`,
    };
  }

  const numLat = lat as number;
  const numLng = lng as number;

  let nearestZone = activeZones[0];
  let nearestDistance = haversineDistanceKm(numLat, numLng, nearestZone.lat, nearestZone.lng);

  for (const zone of activeZones) {
    const dist = haversineDistanceKm(numLat, numLng, zone.lat, zone.lng);
    if (dist <= zone.radiusKm) {
      return {
        serviceable: true,
        missingCoordinates: false,
        distanceKm: dist,
        nearestZone: zone,
      };
    }
    if (dist < nearestDistance) {
      nearestDistance = dist;
      nearestZone = zone;
    }
  }

  return {
    serviceable: false,
    missingCoordinates: false,
    distanceKm: nearestDistance,
    nearestZone,
    reason: `Your address is ${nearestDistance} km away. We currently deliver only within ${nearestZone.radiusKm} km of ${nearestZone.name}.`,
  };
}
