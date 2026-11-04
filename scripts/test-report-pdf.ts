// Gera um PDF de exemplo a partir de scripts/report-sample.json, sem banco nem login.
// Uso (na pasta projeto_Apice): npx tsx scripts/test-report-pdf.ts [saida.pdf]
import { readFileSync, writeFileSync } from 'fs'
import path from 'path'
import { buildReportPdf, ReportDocument } from '../lib/report-pdf'

const sample = JSON.parse(readFileSync(path.join(__dirname, 'report-sample.json'), 'utf8')) as ReportDocument
const out = process.argv[2] ?? path.join(process.cwd(), 'relatorio-exemplo.pdf')

buildReportPdf(sample).then((bytes) => {
  writeFileSync(out, bytes)
  console.log(`PDF gerado: ${out} (${bytes.length} bytes)`)
})
