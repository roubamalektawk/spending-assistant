import { categorize } from './categorize';

const merchants = [
  'SPINNEYS ACHRAFIEH 0234',
  'UBER *TRIP BEIRUT',
  'ALFA RECHARGE ONLINE',
  'BARBAR HAMRA',
  'PHARMACY AL SALAM',
  'VOX CINEMAS CITY CENTRE',
  'NETFLIX.COM',
  'EDL ELECTRICITY BILL',
  'TOTAL STATION JNAH',
  'ZARA ABC VERDUN',
];

categorize(merchants)
  .then((result) => console.table(result.results))
  .catch((err) => console.error('Error:', err.message));