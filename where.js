// The scenes that show a real place, and where that is: "Local" gives them the weather, the sun and the time of that spot instead of yours.
export const PLACES = Object.fromEntries(Object.entries({
  times: [40.758, -73.9855, 'Times Square, New York'], tokyo: [35.6595, 139.7005, 'Shibuya, Tokyo'], jay: [44.938, -72.505, 'Jay Peak, Vermont'], lake: [45.63, -69.65, 'Moosehead Lake, Maine'],
  park: [40.7794, -73.9692, 'Central Park, New York'], hawaii: [19.4069, -155.2834, 'Kīlauea, Hawaii', 1], amazon: [-3.4653, -62.2159, 'The Amazon, Brazil', 1], giza: [29.9792, 31.1342, 'Giza, Egypt', 1], everest: [27.9881, 86.925, 'Mount Everest, Nepal'], antarctica: [-66.6628, 140.0014, 'Adélie Land, Antarctica'], serengeti: [-2.3333, 34.8333, 'Serengeti, Tanzania', 1], iceland: [64.3127, -20.3009, 'Geysir, Iceland'], venice: [45.438, 12.3358, 'Venice, Italy'], machu: [-13.1631, -72.545, 'Machu Picchu, Peru', 1], paris: [48.8584, 2.2945, 'Paris, France'], cape: [43.6235, -70.2085, 'Cape Elizabeth, Maine'],
}).map(([k, [lat, lon, name, green]]) => [k, { lat, lon, name, local: true, ...(green && { green: true }) }]));
/** Every scene with views from the real map. The invented ones borrow a real place that looks like them; they keep your own weather. */
export const MAPS = { ...PLACES, ...Object.fromEntries(Object.entries({
  city: [41.8853, -87.6262, 'Chicago, Illinois'], bay: [43.8372, -69.5062, 'Pemaquid Point, Maine'], farm: [40.0118, -76.1370, 'Lancaster County, Pennsylvania'], island: [-16.5025, -151.7400, 'Bora Bora, French Polynesia'], canyon: [36.8800, -111.5130, 'Horseshoe Bend, Arizona'], valley: [37.7330, -119.6050, 'Yosemite Valley, California'],
}).map(([k, [lat, lon, name]]) => [k, { lat, lon, name, twin: true }])) };
