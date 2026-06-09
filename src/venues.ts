// Fresh-air requirement per occupant (m³/saat·nəfər) by venue type.
// The selected venue drives the ventilation chart, gauge and capacity.
export interface Venue {
  id: string
  label: string
  rate: number
}

export const VENUES: Venue[] = [
  { id: 'classroom', label: 'Sinif otağı', rate: 40 },
  { id: 'office', label: 'Ofis', rate: 60 },
  { id: 'conference', label: 'Konfrans / İclas zalı', rate: 70 },
  { id: 'cinema', label: 'Kino / Teatr / Tamaşa zalı', rate: 50 },
  { id: 'gym', label: 'İdman zalı', rate: 90 },
  { id: 'hospital', label: 'Xəstəxana palatası', rate: 80 },
  { id: 'hotel', label: 'Otel otağı', rate: 50 },
  { id: 'residential', label: 'Yaşayış otağı', rate: 40 },
]

/** Default venue — keeps the original 60 m³/saat·nəfər rate. */
export const DEFAULT_VENUE = 'office'

export function venueById(id: string): Venue {
  return VENUES.find((v) => v.id === id) ?? VENUES[1]
}
