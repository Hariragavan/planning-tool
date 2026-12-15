import MasterSettings from '../models/MasterSettings.js';

/**
 * Future T&A Stage-Tracking Integration Adapter.
 * Prepared for future integration without disturbing the existing T&A application.
 */
export async function getTnaReadinessStatus(ocNo) {
  const settings = await MasterSettings.findOne({ key: 'default' }).lean();
  if (!settings?.tnaConfig?.enabled || !settings?.tnaConfig?.baseUrl) {
    return {
      integrated: false,
      ocNo,
      message: 'T&A integration not enabled yet. Configure T&A API URL in Master Settings when ready.'
    };
  }
  return {
    integrated: true,
    ocNo,
    stages: []
  };
}
