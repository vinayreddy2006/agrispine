import { Platform, Share } from 'react-native';
import * as FileSystem from 'expo-file-system';

const sanitizeFileName = (name) =>
  String(name || 'WorkGroup')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 50);

const formatDateShort = (val) => {
  if (!val) return '-';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return String(val);
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};

const escapeCsv = (value) => {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
};

const escapeHtml = (value) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const tryShareFile = async (fileUri, mimeType, dialogTitle, fallbackText) => {
  try {
    // Dynamically check if expo-sharing is available in the build
    // eslint-disable-next-line global-require
    const Sharing = require('expo-sharing');
    if (Sharing && (await Sharing.isAvailableAsync())) {
      await Sharing.shareAsync(fileUri, { mimeType, dialogTitle });
      return true;
    }
  } catch {
    // expo-sharing not installed in this runtime — fallback to RN Share
  }

  await Share.share({
    title: dialogTitle,
    message: Platform.OS === 'ios' ? dialogTitle : fallbackText || `${dialogTitle}\nSaved at: ${fileUri}`,
    url: fileUri,
  });
  return true;
};

/**
 * Export workgroup work records as a UTF-8 CSV file (Excel compatible) and share it.
 */
export const exportWorkgroupCSV = async ({ groupName, records = [], members = [] }) => {
  if (!records || records.length === 0) {
    throw new Error('NO_RECORDS');
  }

  const headers = [
    'Date',
    'Landowner',
    'Crop',
    'Activity',
    'Acres',
    'Rate/Acre (INR)',
    'Additional (INR)',
    'Total Amount (INR)',
    'Present Members',
    'Wage/Person (INR)',
    'Payment Status',
  ];

  const rows = records.map((r) => [
    formatDateShort(r.date),
    r.landOwnerName || '',
    r.crop || '',
    r.activityType || '',
    Number(r.acres || 0),
    Number(r.ratePerAcre || 0),
    Number(r.additionalCharges || 0),
    Math.round(Number(r.totalAmount || 0)),
    Array.isArray(r.attendance) ? r.attendance.length : 0,
    Math.round(Number(r.wagePerPerson || 0)),
    r.paymentStatus || 'PENDING',
  ]);

  let csvContent = '\uFEFF'; // UTF-8 BOM for Excel
  csvContent += headers.map(escapeCsv).join(',') + '\n';
  rows.forEach((row) => {
    csvContent += row.map(escapeCsv).join(',') + '\n';
  });

  if (members.length > 0) {
    csvContent += '\nMember Summary\n';
    csvContent += ['Name', 'Role', 'Days Worked', 'Total Earned (INR)', 'Paid (INR)', 'Pending (INR)']
      .map(escapeCsv)
      .join(',') + '\n';

    members.forEach((m) => {
      let days = 0;
      let earned = 0;
      let paid = 0;
      records.forEach((r) => {
        const present = Array.isArray(r.attendance) && r.attendance.some((id) => String(id) === String(m._id));
        if (present) {
          days += 1;
          const wage = Number(r.wagePerPerson || 0);
          earned += wage;
          const settled = Array.isArray(r.settledMembers) && r.settledMembers.some((id) => String(id) === String(m._id));
          if (settled) paid += wage;
        }
      });
      csvContent += [
        m.name || '',
        m.role || 'member',
        days,
        Math.round(earned),
        Math.round(paid),
        Math.max(0, Math.round(earned - paid)),
      ]
        .map(escapeCsv)
        .join(',') + '\n';
    });
  }

  const fileName = `${sanitizeFileName(groupName)}_Work_Report.csv`;
  const fileUri = `${FileSystem.documentDirectory}${fileName}`;
  await FileSystem.writeAsStringAsync(fileUri, csvContent, {
    encoding: FileSystem.EncodingType.UTF8,
  });

  await tryShareFile(
    fileUri,
    'text/csv',
    `${groupName} - Excel/CSV Report`,
    `${groupName} Workgroup CSV Report (${records.length} records)`
  );
  return fileUri;
};

/**
 * Export workgroup summary + work records + member matrix as a PDF (via expo-print when available)
 * or formatted HTML report via FileSystem + Share.
 */
export const exportWorkgroupPDF = async ({ groupName, records = [], members = [], analytics = null }) => {
  if (!records || records.length === 0) {
    throw new Error('NO_RECORDS');
  }

  const totalAmount = records.reduce((sum, r) => sum + Number(r.totalAmount || 0), 0);
  const totalAcres = records.reduce((sum, r) => sum + Number(r.acres || 0), 0);

  const workRowsHtml = records
    .map(
      (r) => `
      <tr>
        <td>${escapeHtml(formatDateShort(r.date))}</td>
        <td>${escapeHtml(r.landOwnerName || '-')}</td>
        <td>${escapeHtml(r.activityType || '-')} (${escapeHtml(r.crop || '-')})</td>
        <td style="text-align:right">${Number(r.acres || 0)}</td>
        <td style="text-align:right">₹${Math.round(Number(r.totalAmount || 0))}</td>
        <td style="text-align:center">${Array.isArray(r.attendance) ? r.attendance.length : 0}</td>
        <td style="text-align:right">₹${Math.round(Number(r.wagePerPerson || 0))}</td>
        <td style="text-align:center">${escapeHtml(r.paymentStatus || 'PENDING')}</td>
      </tr>`
    )
    .join('');

  const memberRowsHtml = members
    .map((m) => {
      let days = 0;
      let earned = 0;
      let paid = 0;
      records.forEach((r) => {
        const present = Array.isArray(r.attendance) && r.attendance.some((id) => String(id) === String(m._id));
        if (present) {
          days += 1;
          const wage = Number(r.wagePerPerson || 0);
          earned += wage;
          const settled = Array.isArray(r.settledMembers) && r.settledMembers.some((id) => String(id) === String(m._id));
          if (settled) paid += wage;
        }
      });
      const pending = Math.max(0, Math.round(earned - paid));
      return `
      <tr>
        <td>${escapeHtml(m.name || '-')}</td>
        <td>${escapeHtml(m.role || 'member')}</td>
        <td style="text-align:center">${days}</td>
        <td style="text-align:right">₹${Math.round(earned)}</td>
        <td style="text-align:right">₹${Math.round(paid)}</td>
        <td style="text-align:right">₹${pending}</td>
      </tr>`;
    })
    .join('');

  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <style>
    body { font-family: Arial, sans-serif; color: #1e293b; padding: 20px; }
    h1 { color: #16a34a; margin-bottom: 4px; }
    .meta { color: #64748b; font-size: 12px; margin-bottom: 16px; }
    .summary { display: flex; gap: 16px; margin-bottom: 18px; }
    .box { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 10px 14px; }
    .box-val { font-size: 18px; font-weight: bold; color: #0f172a; }
    .box-lbl { font-size: 11px; color: #64748b; }
    h2 { font-size: 15px; margin-top: 20px; margin-bottom: 8px; color: #0f172a; }
    table { width: 100%; border-collapse: collapse; font-size: 11px; margin-bottom: 16px; }
    th { background: #16a34a; color: #ffffff; padding: 6px 8px; text-align: left; }
    td { border: 1px solid #e2e8f0; padding: 6px 8px; }
    tr:nth-child(even) { background: #f8fafc; }
  </style>
</head>
<body>
  <h1>${escapeHtml(groupName)} - Work History Report</h1>
  <div class="meta">Generated on ${escapeHtml(new Date().toLocaleDateString('en-IN'))} • AgriSpine</div>
  <div class="summary">
    <div class="box"><div class="box-val">${records.length}</div><div class="box-lbl">Work Sessions</div></div>
    <div class="box"><div class="box-val">${(analytics?.totalAcres ?? totalAcres).toFixed(1)}</div><div class="box-lbl">Total Acres</div></div>
    <div class="box"><div class="box-val">₹${Math.round(analytics?.totalEarnings ?? totalAmount)}</div><div class="box-lbl">Total Wages</div></div>
  </div>
  <h2>Work Records</h2>
  <table>
    <thead>
      <tr>
        <th>Date</th><th>Landowner</th><th>Crop / Activity</th><th>Acres</th><th>Total (₹)</th><th>Workers</th><th>Wage/Person</th><th>Status</th>
      </tr>
    </thead>
    <tbody>${workRowsHtml}</tbody>
  </table>
  ${
    members.length > 0
      ? `<h2>Member Breakdown</h2>
  <table>
    <thead>
      <tr><th>Name</th><th>Role</th><th>Days Worked</th><th>Total Earned</th><th>Paid</th><th>Pending</th></tr>
    </thead>
    <tbody>${memberRowsHtml}</tbody>
  </table>`
      : ''
  }
</body>
</html>`;

  try {
    // Dynamically use expo-print when available
    // eslint-disable-next-line global-require
    const Print = require('expo-print');
    if (Print && Print.printToFileAsync) {
      const { uri } = await Print.printToFileAsync({ html });
      await tryShareFile(
        uri,
        'application/pdf',
        `${groupName} - PDF Report`,
        `${groupName} Workgroup PDF Report`
      );
      return uri;
    }
  } catch {
    // expo-print not installed — fallback to saving HTML report and sharing
  }

  const fileName = `${sanitizeFileName(groupName)}_Report.html`;
  const fileUri = `${FileSystem.documentDirectory}${fileName}`;
  await FileSystem.writeAsStringAsync(fileUri, html, {
    encoding: FileSystem.EncodingType.UTF8,
  });

  await tryShareFile(
    fileUri,
    'text/html',
    `${groupName} - Workgroup Report`,
    `${groupName} Workgroup Report (${records.length} sessions, ₹${Math.round(totalAmount)} total)`
  );
  return fileUri;
};

