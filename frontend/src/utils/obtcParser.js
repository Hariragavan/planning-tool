import * as XLSX from 'xlsx';

export const OBTC_MACHINE_FACTORS = {
  '4TOL': { factor: 18, needlePct: 0.25, looperPct: 0.75 },
  '3TOL': { factor: 15, needlePct: 0.20, looperPct: 0.80 },
  '2TFL': { factor: 5.5, needlePct: 0.25, looperPct: 0.75 },
  '3TFL': { factor: 18, needlePct: 0.30, looperPct: 0.70 },
  '4TFL2': { factor: 11, needlePct: 0.25, looperPct: 0.75 },
  '5TFL': { factor: 28, needlePct: 0.30, looperPct: 0.70 },
  '6TFS': { factor: 33, needlePct: 0.30, looperPct: 0.70 },
  SNLS: { factor: 2.5, needlePct: 0.50, looperPct: 0.50 },
  DNLS: { factor: 5, needlePct: 0.50, looperPct: 0.50 },
  MNCS: { factor: 11, needlePct: 0.50, looperPct: 0.50 },
  'BUTTON HOLE': { factor: 50, needlePct: 1.0, looperPct: 0 },
  'BUTTON MC': { factor: 40, needlePct: 1.0, looperPct: 0 },
  ZIGZAG: { factor: 7, needlePct: 0.50, looperPct: 0.50 }
};

export function parseObtcWorkbook(buffer) {
  const wb = XLSX.read(buffer, { type: 'array' });
  const sheetName = wb.SheetNames.find((n) => n.toUpperCase().includes('OB')) || wb.SheetNames[0];
  const ws = wb.Sheets[sheetName];
  const matrix = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' });

  let styleNumber = '';
  let styleDescription = '';
  let buyer = '';
  let headerRowIdx = -1;
  const colMap = {};

  for (let r = 0; r < Math.min(matrix.length, 25); r++) {
    const row = matrix[r] || [];
    for (let c = 0; c < row.length; c++) {
      const cell = String(row[c] || '').trim().toUpperCase();
      if (cell === 'STYLE NO' || cell === 'STYLE NO.') styleNumber = String(row[c + 1] || '').trim();
      if (cell === 'DESCRIPTION') styleDescription = String(row[c + 1] || '').trim();
      if (cell === 'BUYER') buyer = String(row[c + 1] || '').trim();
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
      });
      break;
    }
  }

  if (headerRowIdx === -1 || colMap.op === undefined) return null;

  const operations = [];
  for (let r = headerRowIdx + 1; r < matrix.length; r++) {
    const row = matrix[r] || [];
    const sNoRaw = colMap.sNo !== undefined ? row[colMap.sNo] : operations.length + 1;
    const sNo = Number(sNoRaw);
    const opName = String(row[colMap.op] || '').trim();
    const machine = colMap.machine !== undefined ? String(row[colMap.machine] || '').trim() : '';
    if (!opName || (colMap.sNo !== undefined && (Number.isNaN(sNo) || sNo <= 0))) continue;

    const seamLengthCm = colMap.seam !== undefined ? Number(row[colMap.seam]) || 0 : 0;
    const threadType = colMap.threadType !== undefined ? String(row[colMap.threadType] || '').trim() || '-' : '-';
    const sam = colMap.sam !== undefined ? Number(row[colMap.sam]) || 0 : 0;
    const attachment = colMap.attachment !== undefined ? String(row[colMap.attachment] || '').trim() : '';
    const allocatedWs = colMap.ws !== undefined ? Number(row[colMap.ws]) || 1 : 1;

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
      threadType,
      needleMeters: Number(((needleCm / 100) * 1.2).toFixed(4)),
      looperMeters: Number(((looperCm / 100) * 1.2).toFixed(4)),
      totalMeters: Number(((totalCm / 100) * 1.2).toFixed(4))
    });
  }

  return { styleNumber, styleDescription, buyer, operations };
}
