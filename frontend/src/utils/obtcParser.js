import * as XLSX from 'xlsx';

export const OBTC_MACHINE_FACTORS = {
  '4TOL': { needles: 2, loopers: 2, factor: 18, needlePct: 0.25, looperPct: 0.75 },
  '3TOL': { needles: 1, loopers: 2, factor: 15, needlePct: 0.20, looperPct: 0.80 },
  '2TFL': { needles: 1, loopers: 1, factor: 5.5, needlePct: 0.25, looperPct: 0.75 },
  '3TFL': { needles: 2, loopers: 1, factor: 18, needlePct: 0.30, looperPct: 0.70 },
  '4TFL2': { needles: 2, loopers: 2, factor: 11, needlePct: 0.25, looperPct: 0.75 },
  '5TFL': { needles: 3, loopers: 2, factor: 28, needlePct: 0.30, looperPct: 0.70 },
  '6TFS': { needles: 4, loopers: 2, factor: 33, needlePct: 0.30, looperPct: 0.70 },
  SNLS: { needles: 1, loopers: 1, factor: 2.5, needlePct: 0.50, looperPct: 0.50 },
  DNLS: { needles: 2, loopers: 2, factor: 5, needlePct: 0.50, looperPct: 0.50 },
  MNCS: { needles: 2, loopers: 2, factor: 11, needlePct: 0, looperPct: 0 },
  'BUTTON HOLE': { needles: 0, loopers: 0, factor: 50, needlePct: 1.0, looperPct: 0 },
  'BUTTON MC': { needles: 0, loopers: 0, factor: 40, needlePct: 1.0, looperPct: 0 },
  TABLE: { needles: 0, loopers: 0, factor: 0, needlePct: 0, looperPct: 0 },
  ZIGZAG: { needles: 1, loopers: 1, factor: 7, needlePct: 0.50, looperPct: 0.50 }
};

export function parseObtcWorkbook(buffer) {
  const wb = XLSX.read(buffer, { type: 'array' });
  const sheetName = wb.SheetNames.find((n) => n.toUpperCase().includes('OB')) || wb.SheetNames[0];
  const ws = wb.Sheets[sheetName];
  const matrix = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' });

  let styleNumber = '';
  let styleDescription = '';
  let buyer = '';
  let factory = '';
  let preparedOn = '';
  let preparedBy = '';
  let workingMin = 600;
  let operators = 15;
  let allowance = 1.2;
  let headerRowIdx = -1;
  const colMap = {};

  for (let r = 0; r < Math.min(matrix.length, 25); r++) {
    const row = matrix[r] || [];
    for (let c = 0; c < row.length; c++) {
      const cell = String(row[c] || '').trim().toUpperCase();
      if (cell === 'STYLE NO' || cell === 'STYLE NO.') styleNumber = String(row[c + 1] || '').trim();
      if (cell === 'DESCRIPTION') styleDescription = String(row[c + 1] || '').trim();
      if (cell === 'BUYER') buyer = String(row[c + 1] || '').trim();
      if (cell === 'FACTORY') factory = String(row[c + 1] || '').trim();
      if (cell === 'PREPARED BY') preparedBy = String(row[c + 1] || '').trim();
      if (cell === 'PREPARED ON') {
        const value = row[c + 1];
        if (typeof value === 'number') {
          const date = new Date(Date.UTC(1899, 11, 30) + value * 86400000);
          preparedOn = `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(date.getUTCDate()).padStart(2, '0')}`;
        } else preparedOn = String(value || '').trim();
      }
      if (cell === 'WORKING MIN') workingMin = Number(row[c + 1]) || workingMin;
      if (cell === 'NO.OF OPERATORS' || cell === 'NO. OF OPERATORS') operators = Number(row[c + 1]) || operators;
      if (cell === 'ALLOWANCE FACTOR' || cell === 'ALLOWANCE') allowance = Number(row[c + 1]) || allowance;
      if (cell === 'OPERATION') headerRowIdx = r;
    }
    if (headerRowIdx !== -1) {
      row.forEach((v, idx) => {
        const h = String(v || '').trim().toUpperCase();
        if (h === 'S.NO' || h === 'S.NO.') colMap.sNo = idx;
        else if (h === 'OPERATION') colMap.op = idx;
        else if (h === 'MACHINE') colMap.machine = idx;
        else if (h.includes('SEAM')) colMap.seam = idx;
        else if (h.includes('THREAD TYPE')) colMap.threadType = idx;
        else if (h === 'MACHINE SMV' || h === 'SMV' || h === 'SAM') colMap.sam = idx;
        else if (h === 'ATTACHMENT') colMap.attachment = idx;
        else if (h === 'ALLOCATED W/S') colMap.ws = idx;
        else if (h === 'ALLOCATED MC') colMap.mc = idx;
        else if (h === 'FREQUENCY' || h === 'FREQ.') colMap.frequency = idx;
      });
      break;
    }
  }

  if (headerRowIdx === -1 || colMap.op === undefined) return null;

  const operations = [];
  for (let r = headerRowIdx + 1; r < matrix.length; r++) {
    const row = matrix[r] || [];
    if (row.some((value) => String(value || '').trim().toUpperCase() === 'SEWING MACHINES')) break;
    const sNoRaw = colMap.sNo !== undefined ? row[colMap.sNo] : operations.length + 1;
    const sNo = Number(sNoRaw);
    const opName = String(row[colMap.op] || '').trim();
    const machine = colMap.machine !== undefined ? String(row[colMap.machine] || '').trim() : '';
    if (!opName || (colMap.sNo !== undefined && (Number.isNaN(sNo) || sNo <= 0))) continue;

    const seamLengthCm = colMap.seam !== undefined ? Number(row[colMap.seam]) || 0 : 0;
    const threadType = colMap.threadType !== undefined ? String(row[colMap.threadType] || '').trim() || '-' : '-';
    const sam = colMap.sam !== undefined ? Number(row[colMap.sam]) || 0 : 0;
    const attachment = colMap.attachment !== undefined ? String(row[colMap.attachment] || '').trim() : '';
    const allocatedWs = colMap.ws !== undefined && row[colMap.ws] !== '' ? Number(row[colMap.ws]) : 1;
    const allocatedMc = colMap.mc !== undefined && row[colMap.mc] !== '' ? Number(row[colMap.mc]) : 1;
    const frequency = colMap.frequency !== undefined ? Number(row[colMap.frequency]) || 1 : 1;

    const mf = OBTC_MACHINE_FACTORS[machine.toUpperCase()] || { factor: 0, needlePct: 0, looperPct: 0 };
    const totalCm = seamLengthCm * mf.factor;
    const needleCm = totalCm * mf.needlePct;
    const looperCm = totalCm * mf.looperPct;

    operations.push({
      sequence: operations.length + 1,
      operationNumber: `OP-${String(sNo).padStart(2, '0')}`,
      operationName: opName,
      operationDescription: attachment && attachment !== '-' ? `Attachment: ${attachment}` : '',
      machineType: machine || 'TABLE',
      stitchType: machine || 'TABLE',
      sam,
      samSource: 'OB&TC Excel',
      samOverridden: false,
      manpower: allocatedWs,
      remarks: threadType !== '-' ? `Thread: ${threadType}` : '',
      seamLengthCm,
      frequency,
      allocatedMc,
      threadType,
      needleMeters: Number(((needleCm / 100) * 1.2).toFixed(4)),
      looperMeters: Number(((looperCm / 100) * 1.2).toFixed(4)),
      totalMeters: Number(((totalCm / 100) * 1.2).toFixed(4))
    });
  }

  return { styleNumber, styleDescription, buyer, factory, preparedOn, preparedBy, workingMin, operators, allowance, operations };
}
