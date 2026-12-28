const colours = [
  ['snYellow', '#efc52e'], ['snGreen', '#298551'], ['snBrown', '#875333'],
  ['snBlue', '#396dc5'], ['snPink', '#e993ae'], ['snBlack', '#252328']
];
export const snookerKey = id => colours[id-16]?.[0] ?? 'snRed';
export const snookerInk = id => id===0 ? '#fff3db' : colours[id-16]?.[1] ?? '#c62c38';
