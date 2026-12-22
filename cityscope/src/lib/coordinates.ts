/** Coordinates as a map prints them: the hemisphere as a letter, never a minus sign. */
const format = (degrees: number, positive: string, negative: string): string =>
  `${Math.abs(degrees).toFixed(4)}°${degrees >= 0 ? positive : negative}`;

export const formatLat = (lat: number): string => format(lat, 'N', 'S');
export const formatLng = (lng: number): string => format(lng, 'E', 'W');
