// Coordinates are approximate and only meant to place a pin near the right station.
export const areas = [
  { name: '37', latitude: 5.5893, longitude: -0.1838 },
  { name: 'Accra Central', latitude: 5.5480, longitude: -0.2080 },
  { name: 'Achimota', latitude: 5.6145, longitude: -0.2290 },
  { name: 'Adenta', latitude: 5.7090, longitude: -0.1680 },
  { name: 'Amasaman', latitude: 5.7020, longitude: -0.3010 },
  { name: 'Circle', latitude: 5.5700, longitude: -0.2150 },
  { name: 'Dansoman', latitude: 5.5500, longitude: -0.2600 },
  { name: 'Kaneshie', latitude: 5.5660, longitude: -0.2350 },
  { name: 'Kasoa', latitude: 5.5340, longitude: -0.4250 },
  { name: 'Lapaz', latitude: 5.6080, longitude: -0.2500 },
  { name: 'Legon', latitude: 5.6510, longitude: -0.1870 },
  { name: 'Madina', latitude: 5.6830, longitude: -0.1660 },
  { name: 'Osu', latitude: 5.5560, longitude: -0.1820 },
  { name: 'Pokuase', latitude: 5.6930, longitude: -0.2840 },
  { name: 'Spintex', latitude: 5.6330, longitude: -0.1000 },
  { name: 'Tema', latitude: 5.6690, longitude: -0.0170 },
  { name: 'Tema Station', latitude: 5.5510, longitude: -0.2010 },
  { name: 'Tudu', latitude: 5.5520, longitude: -0.2050 },
];

// Where each fare comes from is recorded in the README.
export const approvedRoutes = [
  {
    origin: 'Circle', destination: 'Madina', mode: 'trotro', fareGhs: 7.1, travelMinutes: 50,
    peakNote: 'Slow from 37 to Atomic Junction between 5pm and 8pm. Expect a queue at Circle after work.',
  },
  {
    origin: 'Circle', destination: 'Kaneshie', mode: 'trotro', fareGhs: 3.9, travelMinutes: 20,
    peakNote: 'Short trip, but market traffic near Kaneshie First Light can double the time on weekday evenings.',
  },
  {
    origin: 'Kaneshie', destination: 'Kasoa', mode: 'trotro', fareGhs: 8.4, travelMinutes: 60,
    peakNote: 'Heavy from Mallam Junction to Old Barrier after 4pm. Friday evenings are the worst.',
  },
  {
    origin: 'Achimota', destination: 'Lapaz', mode: 'trotro', fareGhs: 4.5, travelMinutes: 15,
    peakNote: 'The N1 backs up towards Lapaz between 6am and 9am.',
  },
  {
    origin: 'Adenta', destination: 'Madina', mode: 'trotro', fareGhs: 5.2, travelMinutes: 20,
    peakNote: 'Morning traffic towards town starts before 6am and eases after 9am.',
  },
  {
    origin: 'Tema Station', destination: 'Adenta', mode: 'trotro', fareGhs: 10.4, travelMinutes: 70,
    peakNote: 'Cars fill fast but the queue is long from 5pm. Traffic is steady from 37 to Madina.',
  },
  {
    origin: 'Tudu', destination: 'Spintex', mode: 'trotro', fareGhs: 9.1, travelMinutes: 50,
    peakNote: 'Spintex Road crawls in both directions from 4.30pm to 8pm.',
  },
  {
    origin: 'Tema', destination: 'Madina', mode: 'trotro', fareGhs: 15.6, travelMinutes: 60,
    peakNote: 'Allow 30 extra minutes on weekday mornings for the motorway and the Madina road.',
  },
  {
    origin: 'Circle', destination: 'Adenta', mode: 'trotro', fareGhs: 11, travelMinutes: 65,
    peakNote: 'Evening trips can pass 90 minutes. Traffic usually clears after Madina Zongo Junction.',
  },
  {
    origin: 'Circle', destination: 'Amasaman', mode: 'trotro', fareGhs: 8.7, travelMinutes: 60,
    peakNote: 'Slow around Achimota and Ofankor from 4pm. Leave before 3.30pm if you can.',
  },
  {
    origin: 'Circle', destination: 'Kasoa', mode: 'trotro', fareGhs: 13, travelMinutes: 75,
    peakNote: 'Long queues at Circle after 5pm, then slow traffic from Mallam to Kasoa.',
  },
  {
    origin: '37', destination: 'Madina', mode: 'trotro', fareGhs: 5.5, travelMinutes: 35,
    peakNote: 'Many cars arrive at 37 already full in the evening, so waiting takes longer than the traffic.',
  },
  {
    origin: 'Circle', destination: 'Legon', mode: 'trotro', fareGhs: 6.5, travelMinutes: 35,
    peakNote: 'Busy before 8.30am lectures and again after 5pm. Madina cars also stop at Legon.',
  },
  {
    origin: 'Kaneshie', destination: 'Osu', mode: 'trotro', fareGhs: 6, travelMinutes: 40,
    peakNote: 'Traffic through the Ring Road is slow from 7am to 9.30am.',
  },
  {
    origin: 'Madina', destination: 'Legon', mode: 'shared_taxi', fareGhs: 6, travelMinutes: 15,
    peakNote: 'Taxis are scarce between 7am and 8.30am when students are heading in.',
  },
  {
    origin: 'Osu', destination: '37', mode: 'shared_taxi', fareGhs: 8, travelMinutes: 20,
    peakNote: 'Slow around Danquah Circle from 5pm to 7pm.',
  },
  {
    origin: 'Dansoman', destination: 'Kaneshie', mode: 'shared_taxi', fareGhs: 7, travelMinutes: 25,
    peakNote: 'Morning queues build up from 6.30am. Evening taxis leave quickly.',
  },
  {
    origin: 'Achimota', destination: 'Lapaz', mode: 'shared_taxi', fareGhs: 7, travelMinutes: 12,
    peakNote: 'Faster to fill than a trotro, but it sits in the same N1 traffic in the morning.',
  },
  {
    origin: 'Circle', destination: 'Pokuase', mode: 'bus', fareGhs: 6, travelMinutes: 45,
    peakNote: 'Aayalolo service. Queue early after work, because seats go quickly from 4.30pm.',
  },
  {
    origin: 'Adenta', destination: 'Accra Central', mode: 'bus', fareGhs: 8, travelMinutes: 60,
    peakNote: 'Aayalolo service. Busiest between 5.30am and 8am towards town.',
  },
  {
    origin: 'Amasaman', destination: 'Accra Central', mode: 'bus', fareGhs: 8, travelMinutes: 65,
    peakNote: 'Aayalolo service. Morning buses fill at Amasaman, so board there and not further along.',
  },
  {
    origin: 'Kasoa', destination: 'Accra Central', mode: 'bus', fareGhs: 9, travelMinutes: 75,
    peakNote: 'Be in the queue before 5.30am to avoid the worst of the Kasoa to Mallam traffic.',
  },
];

export const pendingRoutes = [
  {
    origin: 'Lapaz', destination: 'Madina', mode: 'trotro', fareGhs: 8, travelMinutes: 45,
    peakNote: 'Slow through Dome and Haatso after 5pm.',
  },
  {
    origin: 'Osu', destination: 'Accra Central', mode: 'shared_taxi', fareGhs: 6, travelMinutes: 15,
    peakNote: 'Oxford Street is slow in the evening.',
  },
];

export const savedRoutes = [
  { origin: 'Circle', destination: 'Madina', mode: 'trotro' },
  { origin: 'Madina', destination: 'Legon', mode: 'shared_taxi' },
  { origin: 'Circle', destination: 'Pokuase', mode: 'bus' },
];

// Invented examples, not real traffic. Each is dated backwards from the moment the seed runs.
export const delayReports = [
  {
    route: { origin: 'Dansoman', destination: 'Kaneshie', mode: 'shared_taxi' },
    type: 'queue', delayMinutes: 15, minutesAgo: 5, note: 'About 20 people waiting for taxis.',
  },
  {
    route: { origin: 'Circle', destination: 'Madina', mode: 'trotro' },
    type: 'traffic', delayMinutes: 25, minutesAgo: 12, note: 'Cars barely moving at Shiashie.',
  },
  {
    route: { origin: '37', destination: 'Madina', mode: 'trotro' },
    type: 'queue', delayMinutes: 0, minutesAgo: 24, note: 'Every car arrives full. I stopped counting.',
  },
  {
    route: { origin: 'Circle', destination: 'Kasoa', mode: 'trotro' },
    type: 'queue', delayMinutes: 40, minutesAgo: 35, note: 'Long queue and few cars at the station.',
  },
  {
    route: { origin: 'Madina', destination: 'Legon', mode: 'shared_taxi' },
    type: 'clear', delayMinutes: 0, minutesAgo: 50, note: 'Road is free, taxis waiting.',
  },
  {
    route: { origin: 'Kaneshie', destination: 'Kasoa', mode: 'trotro' },
    type: 'traffic', delayMinutes: 45, minutesAgo: 68, note: 'Standstill from Mallam Junction.',
  },
  {
    route: { origin: 'Tudu', destination: 'Spintex', mode: 'trotro' },
    type: 'delay', delayMinutes: 30, minutesAgo: 95, note: 'Broken-down truck near the Coca-Cola roundabout.',
  },
  {
    route: { origin: 'Circle', destination: 'Pokuase', mode: 'bus' },
    type: 'delay', delayMinutes: 20, minutesAgo: 110, note: null,
  },
  {
    route: { origin: 'Circle', destination: 'Kaneshie', mode: 'trotro' },
    type: 'clear', delayMinutes: 0, minutesAgo: 130, note: null,
  },
  {
    route: { origin: 'Adenta', destination: 'Accra Central', mode: 'bus' },
    type: 'traffic', delayMinutes: 15, minutesAgo: 150, note: 'Slow at Madina Zongo Junction.',
  },
];
