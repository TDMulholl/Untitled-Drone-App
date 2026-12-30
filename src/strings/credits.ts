export interface Credit {
  name: string;
  use: string;
  url: string;
}

export const credits: Credit[] = [
  { name: 'Open-Meteo', use: 'Weather forecasts and place search. Licensed under CC BY 4.0. The app works out wind at height and good hours from it.', url: 'https://open-meteo.com/' },
  { name: 'GeoNames', use: 'Place names in the search. Licensed under CC BY 4.0.', url: 'https://www.geonames.org/' },
  { name: 'NOAA', use: 'Kp forecasts from the Space Weather Prediction Center.', url: 'https://www.swpc.noaa.gov/' },
  { name: 'Environment and Climate Change Canada', use: 'Data Source for weather alerts in Canada and for the radar. The app is not endorsed by it. This opens its licence.', url: 'https://eccc-msc.github.io/open-data/licence/readme_en/' },
  { name: 'CelesTrak', use: 'Satellite orbits.', url: 'https://celestrak.org/' },
  { name: 'OpenFreeMap', use: 'Map service.', url: 'https://openfreemap.org/' },
  { name: 'OpenMapTiles', use: 'Map design and format.', url: 'https://www.openmaptiles.org/' },
  { name: 'OpenStreetMap', use: 'Map data, from OpenStreetMap contributors. Licensed under ODbL.', url: 'https://www.openstreetmap.org/copyright' },
];
