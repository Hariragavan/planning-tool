import 'dotenv/config';
import mongoose from 'mongoose';
import Unit from '../src/models/Unit.js';
import MachineMatrix from '../src/models/MachineMatrix.js';
import ObMaster from '../src/models/ObMaster.js';
import ThreadStandard from '../src/models/ThreadStandard.js';
import StyleThreadConsumption from '../src/models/StyleThreadConsumption.js';
import OperationBulletin from '../src/models/OperationBulletin.js';
import OperationMaster from '../src/models/OperationMaster.js';
import SamMaster from '../src/models/SamMaster.js';
import StyleMaster from '../src/models/StyleMaster.js';
import MachineMaster from '../src/models/MachineMaster.js';
import SmvMaster from '../src/models/SmvMaster.js';

const basicStyleRows = [
  ['SHOULDER ATTACH', '4TOL', 0.25, 0.35, 0.40],
  ['NECK PIPING ATTACH', '4TOL', 0.30, 0.38, 0.40],
  ['NECK PIPING IN OUT', 'SNLS', 0.35, 0.35, 0.35],
  ['NECK PIPING SERGING', '4TOL', 0.25, 0.25, 0.25],
  ['NECK PIPING ATTACH', 'SNLS', 0.35, 0.38, 0.42],
  ['NECK PIPING CLOSE', 'SNLS', 0.40, 0.42, 0.45],
  ['NECK PIPING TOP STITCH', 'SNLS', 0.30, 0.35, 0.38],
  ['NECK TOP STITCH', '2TFL', 0.25, 0.30, 0.35],
  ['SLEEVE ATTACH FULL SLEEVE', '4TOL', 0.55, 0.58, 0.62],
  ['SIDE SEAM ATT FULL SLEEVE', '4TOL', 0.52, 0.58, 0.70],
  ['SLEEVE HEM', '3TFL', 0.40, 0.42, 0.48],
  ['BOTTOM HEM', '3TFL', 0.28, 0.35, 0.40],
  ['WASH CARE LABEL', 'SNLS', 0.25, 0.25, 0.25],
  ['FUSING', 'HEAT SEAL', 0.20, 0.20, 0.20]
];

const masterModels = [
  Unit,
  MachineMatrix,
  ObMaster,
  ThreadStandard,
  StyleThreadConsumption,
  OperationBulletin,
  OperationMaster,
  SamMaster,
  StyleMaster,
  MachineMaster,
  SmvMaster
];

async function ensureCollection(model) {
  try {
    await model.createCollection();
  } catch (err) {
    if (err.code !== 48 && err.codeName !== 'NamespaceExists') throw err;
  }
  await model.init();
}

async function run() {
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is not configured');
  await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 15000 });
  try {
    const before = {};
    for (const model of masterModels) {
      before[model.collection.collectionName] = await model.countDocuments({});
    }
    console.log('Clearing replaced master collections:', JSON.stringify(before));

    for (const model of masterModels) await model.deleteMany({});
    for (const model of masterModels) await ensureCollection(model);

    const machineNames = [...new Set(basicStyleRows.map((row) => row[1]))];
    const machineDocs = await MachineMaster.insertMany(machineNames.map((machineName) => ({ machineName, status: 'Active' })));
    const machineByName = new Map(machineDocs.map((machine) => [machine.machineName, machine]));
    const operationDocs = [];

    for (const [index, [operationName, machineName]] of basicStyleRows.entries()) {
      const operationCode = `OPM-${String(index + 1).padStart(4, '0')}`;
      operationDocs.push({
        operationId: operationCode,
        operationCode,
        operationName,
        operationCategory: 'Basic Style',
        machineRef: machineByName.get(machineName)._id,
        defaultMachineType: machineName,
        status: 'Active'
      });
    }
    const createdOperations = await OperationMaster.insertMany(operationDocs);
    const smvRows = basicStyleRows.map(([operationName, machineName, kidsSam, womensSam, mensSam], index) => ({
      operationRef: createdOperations[index]._id,
      operationId: createdOperations[index].operationId,
      operationName,
      machineRef: machineByName.get(machineName)._id,
      machineName,
      kidsSam,
      womensSam,
      mensSam
    }));
    await SmvMaster.create({ smvType: 'Basic Style SMV', rows: smvRows });

    console.log('Master collections created and reset.');
    console.log(JSON.stringify({
      machineTypes: machineDocs.length,
      operations: createdOperations.length,
      smvTypes: 1,
      basicStyleRows: smvRows.length,
      totals: {
        kids: Number(smvRows.reduce((sum, row) => sum + row.kidsSam, 0).toFixed(2)),
        womens: Number(smvRows.reduce((sum, row) => sum + row.womensSam, 0).toFixed(2)),
        mens: Number(smvRows.reduce((sum, row) => sum + row.mensSam, 0).toFixed(2))
      }
    }));
  } finally {
    await mongoose.disconnect();
  }
}

run().catch((err) => {
  console.error(`Master reset failed: ${err.message}`);
  process.exitCode = 1;
});
