import { fetchAuthenticatedMesJson } from './mesClient.js';

export async function getQualityData(date = new Date().toISOString().slice(0, 10)) {
  const apiUrl = process.env.QUALITY_API_URL;
  if (!apiUrl) throw new Error('QUALITY_API_URL must be configured');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('date must use YYYY-MM-DD format');

  const endpoint = new URL(apiUrl);
  endpoint.search = new URLSearchParams({
    date,
    date2: date,
    unit_name: process.env.QUALITY_API_UNIT_NAME || 'Esstee Unit-1',
    floor_name: process.env.QUALITY_API_FLOOR_NAME || 'floor1',
    data_send: process.env.QUALITY_API_DATA_SEND || 'floor'
  }).toString();
  return fetchAuthenticatedMesJson(endpoint);
}
