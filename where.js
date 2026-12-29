// The scenes that show a real place, and where that is: "Local" gives them the weather, the sun and the time of that spot instead of yours.
export const PLACES = Object.fromEntries(Object.entries({
  times: [40.758, -73.9855, 'Times Square, New York'], tokyo: [35.6595, 139.7005, 'Shibuya, Tokyo'], jay: [44.938, -72.505, 'Jay Peak, Vermont'], lake: [45.63, -69.65, 'Moosehead Lake, Maine'],
}).map(([k, [lat, lon, name]]) => [k, { lat, lon, name, local: true }]));
