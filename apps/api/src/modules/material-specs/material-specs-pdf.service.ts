import { Injectable, NotFoundException } from '@nestjs/common';
import PDFDocument from 'pdfkit';
import { PrismaService } from '../../prisma/prisma.service';
import { MaterialSpecsService } from './material-specs.service';
import { resolveCompanyLogoBuffer } from '../../common/pdf-logo.helper';

@Injectable()
export class MaterialSpecsPdfService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly service: MaterialSpecsService,
  ) {}

  private async toBuffer(doc: PDFKit.PDFDocument): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      const chunks: Buffer[] = [];
      doc.on('data', (c) => chunks.push(c));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);
      doc.end();
    });
  }

  // Client-facing Material Specification PDF (strictly omits purchase prices, supplier balances & margins)
  async generateSchedulePdf(companyId: string, scheduleId: string) {
    const [company, sched] = await Promise.all([
      this.prisma.company.findUnique({ where: { id: companyId } }),
      this.service.getSchedule(companyId, scheduleId),
    ]);
    if (!company) throw new NotFoundException('Company not found');

    const doc = new PDFDocument({ size: 'A4', margin: 40, bufferPages: true });
    const left = 40;
    const width = 515;
    const logoBuf = resolveCompanyLogoBuffer(company.logoUrl);

    const drawRunningHeader = () => {
      doc.rect(0, 0, doc.page.width, 32).fill('#0F172A');
      doc.fillColor('#F59E0B').fontSize(8).font('Helvetica-Bold').text(company.name, left, 11, { width: 280 });
      doc
        .fillColor('#E2E8F0')
        .fontSize(7.5)
        .font('Helvetica')
        .text(`${sched.scheduleNumber} (Rev V${sched.revisionNumber}) • Material Specification Schedule`, 300, 11, {
          width: 255,
          align: 'right',
        });
      doc.x = left;
      return 42;
    };

    // Top Header Bar
    const companyFontSize = company.name.length > 24 ? 11 : 13.5;
    doc.rect(0, 0, doc.page.width, 82).fill('#0F172A');
    if (logoBuf) {
      try {
        doc.image(logoBuf, left, 17, { fit: [82, 46] });
      } catch {
        // ignore invalid image buffer
      }
    }
    const brandX = logoBuf ? left + 90 : left;
    const brandW = logoBuf ? 215 : 305;
    doc.fillColor('#FFFFFF').fontSize(companyFontSize).font('Helvetica-Bold').text(company.name, brandX, 14, { width: brandW });
    doc
      .fontSize(8)
      .font('Helvetica')
      .fillColor('#CBD5E1')
      .text(
        [company.address, company.phone ? `Tel: ${company.phone}` : '', company.email, company.gstin ? `GSTIN: ${company.gstin}` : '']
          .filter(Boolean)
          .join('  •  '),
        brandX,
        doc.y + 4,
        { width: brandW },
      );

    doc.fillColor('#F59E0B').fontSize(9.5).font('Helvetica-Bold').text('PROJECT MATERIAL SPECIFICATION', 350, 14, { width: 205, align: 'right' });
    doc.fillColor('#FFFFFF').fontSize(9).font('Helvetica-Bold').text('& SELECTION SCHEDULE', 350, doc.y + 2, { width: 205, align: 'right' });
    doc
      .fillColor('#E2E8F0')
      .fontSize(8)
      .font('Helvetica')
      .text(`Doc No: ${sched.scheduleNumber}  |  Rev: V${sched.revisionNumber}`, 350, doc.y + 3, { width: 205, align: 'right' });
    doc
      .fillColor('#E2E8F0')
      .fontSize(8)
      .font('Helvetica')
      .text(`Date: ${sched.updatedAt.toISOString().slice(0, 10)}  |  Status: ${sched.status}`, 350, doc.y + 2, { width: 205, align: 'right' });

    doc.y = Math.max(92, doc.y + 16);

    // Project & Client Info Card
    doc.rect(left, doc.y, width, 64).fill('#F8FAFC').stroke('#CBD5E1');
    const cardTop = doc.y + 8;
    doc.fillColor('#0F172A').fontSize(10.5).font('Helvetica-Bold').text(sched.title, left + 10, cardTop, { width: 495 });
    const clientDisp = sched.customer?.name || sched.clientName || 'Valued Client';
    const projDisp = sched.project ? `${sched.project.code} — ${sched.project.name}` : 'Construction Project';
    const addrDisp = sched.siteAddress || sched.site?.address || sched.customer?.siteAddress || '-';

    doc.fillColor('#334155').fontSize(8.5).font('Helvetica');
    doc.text(`Client Name: ${clientDisp}`, left + 10, cardTop + 18, { width: 240 });
    doc.text(`Project: ${projDisp}`, left + 260, cardTop + 18, { width: 245 });
    doc.text(`Site Address: ${addrDisp}`, left + 10, cardTop + 34, { width: 495 });

    let y = cardTop + 64;
    if (sched.projectOverview) {
      doc.fillColor('#0F172A').fontSize(8.5).font('Helvetica-Bold').text('Project Overview:', left, y);
      y += 12;
      doc.fillColor('#334155').fontSize(8).font('Helvetica').text(sched.projectOverview, left, y, { width });
      y = doc.y + 10;
    }

    const drawTableHeader = (topY: number) => {
      doc.rect(left, topY, width, 20).fill('#1E293B');
      doc.fillColor('#FFFFFF').fontSize(7).font('Helvetica-Bold');
      doc.text('#', left + 5, topY + 6, { width: 18 });
      doc.text('STAGE', left + 25, topY + 6, { width: 84 });
      doc.text('MATERIAL & CATEGORY', left + 113, topY + 6, { width: 108 });
      doc.text('BRAND & MODEL', left + 225, topY + 6, { width: 92 });
      doc.text('GRADE / SPECIFICATIONS', left + 321, topY + 6, { width: 102 });
      doc.text('AREA / FLOOR', left + 427, topY + 6, { width: 84 });
      doc.x = left;
      return topY + 20;
    };

    const drawStageBanner = (topY: number, label: string) => {
      doc.save();
      doc.lineWidth(0.6);
      doc.rect(left, topY, width, 19).fillAndStroke('#F1F5F9', '#CBD5E1');
      doc.rect(left, topY, 3.5, 19).fill('#D97706');
      doc.fillColor('#0F172A').fontSize(8).font('Helvetica-Bold').text(label, left + 10, topY + 5.5, { width: width - 16 });
      doc.restore();
      doc.x = left;
      return topY + 19;
    };

    const primaryItems = sched.items.filter((it) => !it.isAlternative);
    const altItems = sched.items.filter((it) => it.isAlternative);

    y = drawTableHeader(y);
    let lastStage: string | null = null;
    let rowIdx = 0;
    for (const it of primaryItems) {
      rowIdx += 1;
      const stageShort = it.stageTitle.replace(/^Stage \d+\s*[–-]\s*/i, '').trim();
      const stageDisp = (it.materialCategory || stageShort).trim();
      const stageBannerTitle = (it.stageTitle || stageDisp).trim().toUpperCase();

      const brandLabel = [it.brandName, it.productSeries, it.modelNumber].filter(Boolean).join(' • ') || 'As Approved';
      const specLabel = [
        it.grade,
        it.size,
        it.thickness,
        it.colour ? `Colour: ${it.colour}` : '',
        it.finish ? `Finish: ${it.finish}` : '',
        it.technicalSpec,
        it.remarks ? `Note: ${it.remarks}` : '',
      ]
        .filter(Boolean)
        .join(' | ') || '—';
      const appLabel = [it.applicationArea, it.floorName, it.roomName].filter(Boolean).join(' • ') || '—';

      doc.font('Helvetica').fontSize(7.5);
      const rowH =
        Math.max(
          18,
          doc.heightOfString(stageShort, { width: 84 }),
          doc.heightOfString(it.materialName, { width: 108 }),
          doc.heightOfString(brandLabel, { width: 92 }),
          doc.heightOfString(specLabel, { width: 102 }),
          doc.heightOfString(appLabel, { width: 84 }),
        ) + 9;

      if (lastStage !== stageDisp) {
        if (lastStage !== null) {
          y += 6;
        }
        if (y + 19 + rowH > 748) {
          doc.addPage();
          y = drawTableHeader(drawRunningHeader());
        }
        y = drawStageBanner(y, stageBannerTitle);
        lastStage = stageDisp;
      } else if (y + rowH > 748) {
        doc.addPage();
        y = drawTableHeader(drawRunningHeader());
        y = drawStageBanner(y, `${stageBannerTitle} (CONTD.)`);
      }

      doc.save();
      doc.lineWidth(0.5);
      doc.rect(left, y, width, rowH).fillAndStroke(rowIdx % 2 === 0 ? '#F8FAFC' : '#FFFFFF', '#E2E8F0');
      doc.restore();

      const textY = y + 4.5;
      doc.fontSize(7.5);
      doc.fillColor('#64748B').font('Helvetica').text(String(rowIdx), left + 5, textY, { width: 18 });
      doc.fillColor('#0F172A').font('Helvetica-Bold').text(stageShort, left + 25, textY, { width: 84 });
      doc.font('Helvetica-Bold').text(it.materialName, left + 113, textY, { width: 108 });
      doc.font('Helvetica').fillColor('#1E293B').text(brandLabel, left + 225, textY, { width: 92 });
      doc.fillColor(specLabel === '—' ? '#94A3B8' : '#1E293B').text(specLabel, left + 321, textY, { width: 102 });
      doc.fillColor('#334155').text(appLabel, left + 427, textY, { width: 84 });
      doc.x = left;
      y += rowH;
    }

    if (altItems.length > 0) {
      if (y > 680) {
        doc.addPage();
        y = drawRunningHeader();
      }
      y += 12;
      doc.fillColor('#0F172A').fontSize(9.5).font('Helvetica-Bold').text('ALTERNATIVE PRODUCT PROPOSALS', left, y);
      y += 14;
      for (const alt of altItems) {
        const altSpec = [alt.grade, alt.technicalSpec].filter(Boolean).join(', ');
        doc.fillColor('#334155').fontSize(8).font('Helvetica').text(
          `• [${alt.stageTitle}] ${alt.materialName}: ${alt.brandName || '-'}${alt.modelNumber ? ` ${alt.modelNumber}` : ''}${altSpec ? ` (${altSpec})` : ''} — Status: ${alt.optionStatus}`,
          left + 6,
          y,
          { width: 500 },
        );
        y = doc.y + 4;
      }
    }

    // Signatures & Approval Block
    if (y > 650) {
      doc.addPage();
      y = drawRunningHeader();
    }
    y += 18;
    doc.save();
    doc.lineWidth(0.7);
    doc.rect(left, y, width, 90).fillAndStroke('#F8FAFC', '#CBD5E1');
    doc.restore();
    doc.fillColor('#0F172A').fontSize(8.5).font('Helvetica-Bold').text('CLIENT APPROVAL & SIGN-OFF', left + 10, y + 8);
    doc.fillColor('#475569').fontSize(7.5).font('Helvetica').text(
      'I/We confirm that the brands, finishes, grades and specifications listed above are approved for execution of the project.',
      left + 10,
      y + 22,
      { width: 495 },
    );
    if (sched.clientComments) {
      doc.fillColor('#1E293B').text(`Client Remarks: ${sched.clientComments}`, left + 10, y + 36, { width: 495 });
    }
    doc.fillColor('#0F172A').fontSize(8).font('Helvetica-Bold');
    doc.text(`Contractor Signature: ${sched.contractorSignedBy || 'Authorized Signatory'}`, left + 10, y + 66, { width: 230 });
    doc.text(`Client Signature: ${sched.clientSignedBy || '______________________'}`, left + 275, y + 66, { width: 230, align: 'right' });

    const pageRange = doc.bufferedPageRange();
    for (let p = 0; p < pageRange.count; p += 1) {
      doc.switchToPage(p);
      doc.save();
      doc.lineWidth(0.5);
      doc.moveTo(left, 786).lineTo(left + width, 786).stroke('#CBD5E1');
      doc.restore();
      doc.fillColor('#64748B').fontSize(7).font('Helvetica');
      doc.text(`${company.name} • Client Material Specification Schedule`, left, 792, { width: 320 });
      doc.text(`Page ${p + 1} of ${pageRange.count}`, 400, 792, { width: 155, align: 'right' });
    }

    const buffer = await this.toBuffer(doc);
    return { filename: `${sched.scheduleNumber}-V${sched.revisionNumber}.pdf`, buffer };
  }
}
