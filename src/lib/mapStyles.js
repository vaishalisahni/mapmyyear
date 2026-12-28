// All layers are from EOX's free tile server, which needs no API key. Licences differ per
// layer (see https://tiles.maps.eox.at/wmts/1.0.0/WMTSCapabilities.xml).
const sentinel = (year, licence) => [
  `Sentinel-2 cloudless ${year} by EOX IT Services GmbH (${licence})`,
  `Contains modified Copernicus Sentinel data ${year}  •  cloudless.eox.at`,
]
const osm = ['Map data © OpenStreetMap contributors and others', 'Rendering © EOX  •  maps.eox.at']

/** `shade` is painted over the tiles so routes and white text stay readable. */
export const MAP_STYLES = [
  { id: 'night', name: 'Dark satellite', layer: 's2cloudless-2020_3857', shade: 'rgba(4,14,8,0.42)',
    licence: 'Non-commercial use', credit: sentinel(2020, 'CC BY-NC-SA 4.0') },
  { id: 'globe', name: '3D Globe', layer: 's2cloudless_3857', globe: true, shade: 'rgba(0,0,0,0.05)',
    licence: 'Commercial use OK', credit: sentinel(2016, 'CC BY 4.0') },
  { id: 'vivid', name: 'Bright satellite', layer: 's2cloudless-2024_3857', shade: 'rgba(0,0,0,0.14)',
    licence: 'Non-commercial use', credit: sentinel(2024, 'CC BY-NC-SA 4.0') },
  { id: 'classic', name: 'Classic satellite', layer: 's2cloudless_3857', shade: 'rgba(6,10,20,0.3)',
    licence: 'Commercial use OK', credit: sentinel(2016, 'CC BY 4.0') },
  { id: 'terrain', name: 'Terrain', layer: 'terrain_3857', shade: 'rgba(10,14,10,0.38)',
    licence: 'Credit required', credit: osm },
  { id: 'midnight', name: 'Midnight map', layer: 'terrain-light_3857', shade: 'rgba(8,16,40,0.72)',
    licence: 'Credit required', credit: osm },
]

export const mapStyle = (id) => MAP_STYLES.find((s) => s.id === id) ?? MAP_STYLES[0]

export const tileUrl = (layer, z, x, y) =>
  `https://tiles.maps.eox.at/wmts/1.0.0/${layer}/default/g/${z}/${y}/${x}.jpg`
