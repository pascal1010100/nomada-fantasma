import photos from '@/data/shuttles/destination-photos.json';

const photoKeys: Record<string, keyof typeof photos> = {
  'Antigua Guatemala': 'antigua-guatemala',
  'Ciudad de Guatemala / Aeropuerto': 'guatemala-city',
  'Ciudad de Guatemala (zona 7)': 'guatemala-city',
  'El Paredón (Playa)': 'paredon-beach',
  'Chichicastenango (Market)': 'chichi-market',
  'Flores': 'flores',
  'Lanquín (Semuc Champey)': 'semuc-champey',
  'Quetzaltenango (Xela)': 'xela',
  'Río Dulce': 'rio-dulce',
  'Río Dulce / Livingston': 'rio-dulce',
  'San Pedro La Laguna': 'san-pedro-laguna',
  'Panajachel (Atitlán)': 'panajachel',
  'Monterrico': 'monterrico',
  'Huehuetenango': 'huehuetenango',
};

export const getDestinationPhoto = (destination: string) => {
  const key = photoKeys[destination];
  return key ? photos[key] : null;
};

export const destinationImages: Record<string, string> = {
  'Antigua Guatemala': '/images/destinations/antigua-guatemala.svg',
  'Ciudad de Guatemala / Aeropuerto': '/images/destinations/guatemala-city.svg',
  'El Paredón (Playa)': '/images/destinations/paredon-beach.svg',
  'Chichicastenango (Market)': '/images/destinations/chichi-market.svg',
  'Flores': '/images/destinations/flores.svg',
  'Lanquín (Semuc Champey)': '/images/destinations/semuc-champey.svg',
  'Quetzaltenango (Xela)': '/images/destinations/xela.svg',
  'Río Dulce / Livingston': '/images/destinations/rio-dulce.svg',
  'San Pedro La Laguna': '/images/destinations/san-pedro-laguna.svg',
  'Panajachel (Atitlán)': '/images/destinations/panajachel.svg',
  'Monterrico': '/images/destinations/monterrico.svg',
  'Huehuetenango': '/images/destinations/huehuetenango.svg',
  'Belice': '/images/destinations/belice.svg',
  'San Cristóbal de Las Casas (México)': '/images/destinations/san-cristobal.svg',
  'Santa Ana (El Salvador)': '/images/destinations/santa-ana.svg',
  'Ruta de las Flores (El Salvador)': '/images/destinations/ruta-de-las-flores.svg',
  'Ahuachapán (El Salvador)': '/images/destinations/ahuachapan.svg',
  'San Salvador': '/images/destinations/san-salvador.svg',
  'El Tunco (El Salvador)': '/images/destinations/el-tunco.svg',
  'La Libertad (El Salvador)': '/images/destinations/la-libertad.svg',
  'El Sunzal (El Salvador)': '/images/destinations/el-sunzal.svg',
  'El Zonte (El Salvador)': '/images/destinations/el-zonte.svg',
  'Lago Coatepeque (El Salvador)': '/images/destinations/lago-coatepeque.svg',
  'Copán (Honduras)': '/images/destinations/copan.svg',
  'León (Nicaragua)': '/images/destinations/leon.svg',
  'San Pedro Sula (Honduras)': '/images/destinations/san-pedro-sula.svg',
  'Ciudad de Guatemala (zona 7)': '/images/destinations/guatemala-city.svg',
  'Río Dulce': '/images/destinations/rio-dulce.svg',
};

export const getDestinationImage = (destination: string): string => {
  return getDestinationPhoto(destination)?.src || destinationImages[destination] || '/images/shuttles/default-shuttle.svg';
};
