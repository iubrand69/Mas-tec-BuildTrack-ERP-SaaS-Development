import { Injectable } from '@nestjs/common';
import PDFDocument from 'pdfkit';
import { PrismaService } from '../../prisma/prisma.service';
import { SiteMaterialReportType, SiteMaterialsService } from './site-materials.service';
import { resolveCompanyLogoBuffer } from '../../common/pdf-logo.helper';

@Injectable()
export class SiteMaterialsPdfService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly service: SiteMaterialsService,
  ) {}

  async generateReportPdf(
    companyId: string,
    siteId: string,
    reportType: SiteMaterialReportType,
    filters?: any,
  ) {
    const [company, rep] = await Promise.all([
      this.prisma.company.findUnique({ where: { id: companyId } }),
      this.service.getSiteReport(companyId, siteId, reportType, filters),
    ]);

    const doc = new PDFDocument({ size: 'A4', layout: 'landscape', margin: 35 });
    const chunks: Buffer[] = [];
    doc.on('data', (c) => chunks.push(c));

    const matLogoBuf = resolveCompanyLogoBuffer(company?.logoUrl);
    if (matLogoBuf) {
      try {
        doc.image(matLogoBuf, 35, 32, { fit: [62, 32] });
      } catch {
        // ignore
      }
    }
    const matBrandX = matLogoBuf ? 104 : 35;
    doc.fillColor('#0F172A').fontSize(14).font('Helvetica-Bold').text(`${company?.name || 'MasTec ERP'} — ${rep.title}`, matBrandX, 34);
    doc
      .fontSize(8.5)
      .font('Helvetica')
      .fillColor('#475569')
      .text(
        `Project: ${rep.site.project.name} (${rep.site.project.code}) | Site: ${rep.site.name} (${rep.site.code}) | Valuation: ${rep.summary.valuationMethod} | Date: ${new Date().toISOString().slice(0, 10)}`,
        matBrandX,
        doc.y + 2,
      );
    doc.x = 35;
    doc.y = Math.max(doc.y + 10, 72);

    const colCount = Math.max(1, rep.columns.length);
    const totalW = 770;
    const colW = Math.floor(totalW / colCount);

    doc.rect(35, doc.y, totalW, 18).fill('#0F172A');
    const hy = doc.y + 5;
    doc.fillColor('#FFFFFF').fontSize(7.5).font('Helvetica-Bold');
    rep.columns.forEach((col, i) => {
      doc.text(String(col).slice(0, 22), 38 + i * colW, hy, { width: colW - 6 });
    });
    doc.y += 20;

    for (const row of rep.rows) {
      if (doc.y > 530) {
        doc.addPage();
        doc.rect(35, 35, totalW, 18).fill('#0F172A');
        doc.fillColor('#FFFFFF').fontSize(7.5).font('Helvetica-Bold');
        rep.columns.forEach((col, i) => {
          doc.text(String(col).slice(0, 22), 38 + i * colW, 40, { width: colW - 6 });
        });
        doc.y = 55;
      }
      const ry = doc.y;
      doc.fillColor('#0F172A').fontSize(7.5).font('Helvetica');
      row.forEach((cell, i) => {
        doc.text(String(cell ?? '-').slice(0, 32), 38 + i * colW, ry, { width: colW - 6 });
      });
      doc.y = ry + 15;
    }

    doc.end();
    const buffer = await new Promise<Buffer>((resolve) =>
      doc.on('end', () => resolve(Buffer.concat(chunks))),
    );
    return {
      buffer,
      filename: `${rep.site.code}-${reportType}.pdf`,
    };
  }
}
