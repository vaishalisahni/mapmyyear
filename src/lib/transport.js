/** Google's trip types, reduced to the vehicles we can draw. Unknown ones keep the plain dot. */
export function modeOf(type = '') {
  const t = String(type).toUpperCase().replaceAll(' ', '_')
  if (t.includes('FLY')) return 'flight'
  if (/MOTORCYCL|CYCL|BICYCL/.test(t)) return 'bike'
  if (/TRAIN|SUBWAY|TRAM|RAIL/.test(t)) return 'train'
  if (t.includes('BUS')) return 'bus'
  if (/WALK|RUN|HIK/.test(t)) return 'walk'
  if (/VEHICLE|TAXI|CAR|DRIV/.test(t)) return 'car'
  return undefined
}

/** A curved path between two places, as flights are usually drawn. */
export function arc(a, b, steps = 32) {
  return Array.from({ length: steps - 1 }, (_, i) => {
    const u = (i + 1) / steps
    // Bulges to the left of travel, so the flight back takes the other side.
    const bend = Math.sin(u * Math.PI) * 0.1
    return {
      lat: a.lat + (b.lat - a.lat) * u + (b.lon - a.lon) * bend,
      lon: a.lon + (b.lon - a.lon) * u - (b.lat - a.lat) * bend,
      t: a.t + (b.t - a.t) * u,
    }
  })
}

// 24×24 outlines (Material Design icons, Apache 2.0).
export const ICONS = {
  car: 'M18.9 6c-.2-.6-.8-1-1.4-1h-11c-.7 0-1.2.4-1.4 1L3 12v8c0 .5.5 1 1 1h1c.5 0 1-.5 1-1v-1h12v1c0 .5.5 1 1 1h1c.5 0 1-.5 1-1v-8l-2.1-6zM6.5 16c-.8 0-1.5-.7-1.5-1.5S5.7 13 6.5 13s1.5.7 1.5 1.5S7.3 16 6.5 16zm11 0c-.8 0-1.5-.7-1.5-1.5s.7-1.5 1.5-1.5 1.5.7 1.5 1.5-.7 1.5-1.5 1.5zM5 11l1.5-4.5h11L19 11H5z',
  flight: 'M21 16v-2l-8-5V3.5c0-.8-.7-1.5-1.5-1.5S10 2.7 10 3.5V9l-8 5v2l8-2.5V19l-2 1.5V22l3.500-1 3.500 1v-1.500L13 19v-5.500l8 2.500z',
  train: 'M12 2c-4 0-8 .5-8 4v9.500C4 17.400 5.600 19 7.500 19L6 20.500v.5h2.200l2-2H14l2 2h2v-.5L16.500 19c1.900 0 3.500-1.600 3.500-3.500V6c0-3.500-3.600-4-8-4zM7.500 17c-.8 0-1.500-.7-1.500-1.500S6.700 14 7.500 14s1.500.7 1.500 1.500S8.300 17 7.500 17zm3.500-7H6V6h5v4zm2 0V6h5v4h-5zm3.500 7c-.8 0-1.500-.7-1.500-1.500s.7-1.500 1.500-1.500 1.500.7 1.500 1.500-.7 1.500-1.500 1.500z',
  bus: 'M4 16c0 .9.4 1.700 1 2.200V20c0 .5.5 1 1 1h1c.5 0 1-.5 1-1v-1h8v1c0 .5.5 1 1 1h1c.5 0 1-.5 1-1v-1.800c.6-.5 1-1.300 1-2.200V6c0-3.500-3.600-4-8-4s-8 .5-8 4v10zm3.500 1c-.8 0-1.500-.7-1.500-1.500S6.700 14 7.500 14s1.500.7 1.500 1.500S8.300 17 7.500 17zm9 0c-.8 0-1.500-.7-1.500-1.500s.7-1.500 1.500-1.500 1.500.7 1.500 1.500-.7 1.500-1.500 1.500zm1.500-6H6V6h12v5z',
  walk: 'M13.500 5.500c1.100 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zM9.800 8.900L7 23h2.100l1.800-8 2.100 2v6h2v-7.500l-2.100-2 .6-3C14.800 12 16.800 13 19 13v-2c-1.900 0-3.500-1-4.300-2.400l-1-1.600c-.4-.6-1-1-1.700-1-.3 0-.5.1-.8.1L6 8.300V13h2V9.600l1.800-.7',
  bike: 'M15.500 5.500c1.100 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zM5 12c-2.800 0-5 2.200-5 5s2.200 5 5 5 5-2.200 5-5-2.200-5-5-5zm0 8.500c-1.900 0-3.500-1.600-3.500-3.500s1.600-3.500 3.500-3.500 3.500 1.600 3.500 3.500-1.600 3.500-3.500 3.500zm5.800-10l2.400-2.400.8.8c1.300 1.300 3 2.100 5.100 2.100V9c-1.500 0-2.700-.6-3.600-1.500l-1.900-1.900c-.5-.4-1-.6-1.600-.6s-1.100.2-1.400.6L7.800 8.400c-.4.4-.6.9-.6 1.400 0 .6.2 1.100.6 1.400L11 14v5h2v-6.200l-2.200-2.300zM19 12c-2.800 0-5 2.200-5 5s2.200 5 5 5 5-2.200 5-5-2.200-5-5-5zm0 8.500c-1.900 0-3.500-1.600-3.500-3.500s1.600-3.500 3.500-3.500 3.500 1.600 3.500 3.500-1.600 3.500-3.500 3.500z',
}
