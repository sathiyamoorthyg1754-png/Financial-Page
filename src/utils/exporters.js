import * as XLSX from 'xlsx'
import { jsPDF } from 'jspdf'
import { autoTable } from 'jspdf-autotable'
import { dmy } from './format.js'
import { PAYMENT_TYPE_LABEL } from '../data/records.js'

// jsPDF's built-in fonts have no ₹ glyph, so PDFs use "Rs."
const rs = (n) => (n ? new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n) : '-')

export function recordRows(records) {
  return records.map((r, i) => ({
    '#': i + 1,
    'FY Year': r.fy,
    'Payment Type': PAYMENT_TYPE_LABEL[r.paymentType],
    Date: dmy(r.date),
    'Remarks / Description': r.remarks,
    Category: r.category,
    'Income / Expense': r.type,
    'Amount Credited (Rs)': r.credit || 0,
    'Amount Debited (Rs)': r.debit || 0,
    'Balance (Rs)': r.balance ?? '',
    'Reference / UTR': r.ref,
  }))
}

export function exportExcel(fileName, sheets) {
  const wb = XLSX.utils.book_new()
  for (const { name, rows } of sheets) {
    const ws = XLSX.utils.json_to_sheet(rows)
    const keys = Object.keys(rows[0] || {})
    ws['!cols'] = keys.map((k) => ({
      wch: Math.max(k.length, ...rows.slice(0, 200).map((r) => String(r[k] ?? '').length)) + 2,
    }))
    XLSX.utils.book_append_sheet(wb, ws, name.slice(0, 31))
  }
  XLSX.writeFile(wb, fileName)
}

export function exportStatementsPdf(fileName, records, title, summaryLines) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' })
  doc.setFontSize(15)
  doc.text('Business Finance Hub', 40, 40)
  doc.setFontSize(11)
  doc.text(title, 40, 60)
  doc.setFontSize(9)
  summaryLines.forEach((l, i) => doc.text(l, 40, 78 + i * 13))
  autoTable(doc, {
    startY: 84 + summaryLines.length * 13,
    head: [['#', 'Date', 'Payment Type', 'Remarks', 'Category', 'Type', 'Credit (Rs)', 'Debit (Rs)', 'Balance (Rs)', 'Reference']],
    body: records.map((r, i) => [
      i + 1,
      dmy(r.date),
      PAYMENT_TYPE_LABEL[r.paymentType],
      r.remarks,
      r.category,
      r.type,
      rs(r.credit),
      rs(r.debit),
      r.balance != null ? rs(r.balance) : '-',
      r.ref,
    ]),
    styles: { fontSize: 7.5, cellPadding: 3 },
    headStyles: { fillColor: [12, 35, 64] },
    columnStyles: { 6: { halign: 'right' }, 7: { halign: 'right' }, 8: { halign: 'right' } },
  })
  doc.save(fileName)
}

export function exportTablePdf(fileName, title, subtitle, head, body) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' })
  doc.setFontSize(15)
  doc.text('Business Finance Hub', 40, 40)
  doc.setFontSize(11)
  doc.text(title, 40, 60)
  doc.setFontSize(9)
  doc.text(subtitle, 40, 76)
  autoTable(doc, {
    startY: 90,
    head: [head],
    body,
    styles: { fontSize: 9, cellPadding: 4 },
    headStyles: { fillColor: [12, 35, 64] },
  })
  doc.save(fileName)
}
