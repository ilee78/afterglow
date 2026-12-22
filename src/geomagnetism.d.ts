declare module 'geomagnetism' {
  const geomagnetism: { model(date?: Date, options?: { allowOutOfBoundsModel?: boolean }): { point(latLon: [number, number]): { decl: number } } };
  export default geomagnetism;
}
