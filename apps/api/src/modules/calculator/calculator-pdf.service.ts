import { Injectable, NotFoundException } from '@nestjs/common';
import PDFDocument from 'pdfkit';
import { amountInWordsINR } from '@buildtrack/shared';
import { PrismaService } from '../../prisma/prisma.service';
import { CalculatorService } from './calculator.service';
import { resolveCompanyLogoBuffer } from '../../common/pdf-logo.helper';

@Injectable()
export class CalculatorPdfService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly service: CalculatorService,
  ) {}

  private fmtINR(val: any): string {
    return `Rs. ${Number(val || 0).toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }

  private async toBuffer(doc: PDFKit.PDFDocument): Promise<Buffer> {
    const chunks: Buffer[] = [];
    doc.on('data', (c) => chunks.push(c));
    doc.end();
    return new Promise((resolve) => doc.on('end', () => resolve(Buffer.concat(chunks))));
  }

  private drawHeader(
    doc: PDFKit.PDFDocument,
    company: any,
    title: string,
    meta: string[],
  ) {
    const left = 40;
    const width = 515;
    doc.rect(left, 28, width, 5).fill('#0F172A');
    doc.rect(left, 33, width, 2).fill('#D97706');

    const companyName = company?.name || 'MasTec ERP';
    const logoBuf = resolveCompanyLogoBuffer(company?.logoUrl);
    if (logoBuf) {
      try {
        doc.image(logoBuf, left, 40, { fit: [68, 36] });
      } catch {
        // ignore
      }
    }
    const brandX = logoBuf ? left + 74 : left;
    const brandW = logoBuf ? 246 : 320;
    doc
      .fillColor('#0F172A')
      .fontSize(companyName.length > 24 ? 12 : 15)
      .font('Helvetica-Bold')
      .text(companyName, brandX, 42, { width: brandW });
    const addr = [company?.address, company?.city].filter(Boolean).join(', ');
    const contact = [
      company?.phone ? `Ph: ${company.phone}` : null,
      company?.email,
      company?.gstin ? `GSTIN: ${company.gstin}` : null,
    ]
      .filter(Boolean)
      .join(' | ');
    doc.fillColor('#475569').fontSize(8).font('Helvetica').text([addr, contact].filter(Boolean).join('\n'), brandX, doc.y + 3, {
      width: brandW,
    });

    doc.roundedRect(365, 42, 190, 44, 4).fill('#FEF3C7');
    doc.fillColor('#92400E').fontSize(9.5).font('Helvetica-Bold').text(title, 373, 47, {
      width: 174,
      align: 'right',
    });
    doc.fillColor('#1E293B').fontSize(7.5).font('Helvetica').text(meta.join('\n'), 373, 61, {
      width: 174,
      align: 'right',
    });

    doc.moveTo(left, 94).lineTo(left + width, 94).strokeColor('#CBD5E1').lineWidth(0.75).stroke();
    doc.y = 102;
  }

  async generateCalculationPdf(companyId: string, calcId: string) {
    const [company, calc] = await Promise.all([
      this.prisma.company.findUnique({ where: { id: companyId } }),
      this.service.getCalculation(companyId, calcId),
    ]);
    if (!company) throw new NotFoundException('Company not found');

    const doc = new PDFDocument({ size: 'A4', margin: 40 });
    this.drawHeader(doc, company, 'MATERIAL ESTIMATE', [
      `Ref: ${calc.calcNumber} (V${calc.versionNumber})`,
      `Type: ${calc.calculatorType}`,
      `Status: ${calc.status}`,
    ]);

    const left = 40;
    doc.fillColor('#0F172A').fontSize(11).font('Helvetica-Bold').text(calc.title, left);
    const locationStr = [
      calc.project ? `Project: ${calc.project.code} — ${calc.project.name}` : null,
      calc.site ? `Site: ${calc.site.code} — ${calc.site.name}` : null,
      calc.buildingName ? `Bldg: ${calc.buildingName}` : null,
      calc.floorName ? `Floor: ${calc.floorName}` : null,
      calc.roomName ? `Room: ${calc.roomName}` : null,
      calc.wallReference ? `Wall Ref: ${calc.wallReference}` : null,
    ]
      .filter(Boolean)
      .join(' | ');
    if (locationStr) {
      doc.fillColor('#475569').fontSize(8.5).font('Helvetica').text(locationStr, left);
    }

    doc.moveDown(0.5);
    doc.fillColor('#0F172A').fontSize(9.5).font('Helvetica-Bold').text('Calculation Summary & Dimensions', left);
    const summaryObj = (calc.resultsSummary as Record<string, any>) || {};
    const sumEntries = Object.entries(summaryObj);
    doc.fontSize(8.5).font('Helvetica').fillColor('#334155');
    for (const [k, v] of sumEntries) {
      doc.text(`• ${k}: ${v}`, left + 6);
    }

    const openings = Array.isArray(calc.openings) ? (calc.openings as any[]) : [];
    if (openings.length > 0) {
      doc.moveDown(0.4);
      doc.fillColor('#0F172A').fontSize(9.5).font('Helvetica-Bold').text('Openings Deducted', left);
      doc.fontSize(8).font('Helvetica').fillColor('#334155');
      for (const op of openings) {
        doc.text(
          `• ${op.type}: ${op.width} ${op.widthUnit} × ${op.height} ${op.heightUnit} × Qty ${op.quantity}${op.remarks ? ` (${op.remarks})` : ''}`,
          left + 6,
        );
      }
    }

    doc.moveDown(0.6);
    doc.fillColor('#0F172A').fontSize(9.5).font('Helvetica-Bold').text('Materials Breakdown (with Wastage)', left);
    const mats = Array.isArray(calc.materialLines) ? (calc.materialLines as any[]) : [];
    let y = doc.y + 4;
    doc.rect(left, y, 515, 16).fill('#0F172A');
    doc.fillColor('#FFFFFF').fontSize(8).font('Helvetica-Bold');
    doc.text('Material', left + 6, y + 4, { width: 170 });
    doc.text('Unit', left + 180, y + 4, { width: 45 });
    doc.text('Base', left + 228, y + 4, { width: 55, align: 'right' });
    doc.text('Waste%', left + 286, y + 4, { width: 42, align: 'right' });
    doc.text('Final Qty', left + 332, y + 4, { width: 58, align: 'right' });
    doc.text('Rate', left + 394, y + 4, { width: 55, align: 'right' });
    doc.text('Amount', left + 452, y + 4, { width: 58, align: 'right' });
    y += 18;

    doc.font('Helvetica').fontSize(8).fillColor('#1E293B');
    for (const m of mats) {
      if (y > 740) {
        doc.addPage();
        y = 40;
      }
      doc.text(String(m.itemName || ''), left + 6, y, { width: 170 });
      doc.text(String(m.unit || ''), left + 180, y, { width: 45 });
      doc.text(String(m.baseQuantity ?? 0), left + 228, y, { width: 55, align: 'right' });
      doc.text(`${m.wastagePercent ?? 0}%`, left + 286, y, { width: 42, align: 'right' });
      doc.text(String(m.finalQuantity ?? 0), left + 332, y, { width: 58, align: 'right' });
      doc.text(Number(m.rate || 0).toFixed(2), left + 394, y, { width: 55, align: 'right' });
      doc.text(this.fmtINR(m.amount), left + 452, y, { width: 58, align: 'right' });
      y += 16;
    }

    const labs = Array.isArray(calc.labourLines) ? (calc.labourLines as any[]) : [];
    if (labs.length > 0) {
      y += 8;
      doc.fillColor('#0F172A').fontSize(9.5).font('Helvetica-Bold').text('Labour Cost Breakdown', left, y);
      y += 14;
      doc.font('Helvetica').fontSize(8).fillColor('#334155');
      for (const l of labs) {
        doc.text(
          `• ${l.trade}: ${l.workers} worker(s) × ${l.days} day(s) @ ${this.fmtINR(l.dailyWage)}/day = ${this.fmtINR(l.totalCost)}`,
          left + 6,
          y,
        );
        y += 13;
      }
    }

    y += 10;
    doc.rect(330, y, 225, 76).fill('#F8FAFC').stroke('#CBD5E1');
    doc.fillColor('#1E293B').fontSize(8.5).font('Helvetica');
    doc.text(`Material Cost: ${this.fmtINR(calc.totalMaterialCost)}`, 340, y + 8, { width: 205, align: 'right' });
    doc.text(`Labour Cost: ${this.fmtINR(calc.totalLabourCost)}`, 340, y + 22, { width: 205, align: 'right' });
    doc.text(`GST (${calc.gstPercent}%): ${this.fmtINR(calc.gstAmount)}`, 340, y + 36, { width: 205, align: 'right' });
    doc.fillColor('#0F172A').fontSize(10).font('Helvetica-Bold').text(`Grand Total: ${this.fmtINR(calc.grandTotal)}`, 340, y + 52, {
      width: 205,
      align: 'right',
    });

    doc.y = y + 86;
    doc.fillColor('#475569').fontSize(8).font('Helvetica-Oblique').text(`In Words: ${amountInWordsINR(Number(calc.grandTotal))}`, left);

    const assumptions = Array.isArray(calc.assumptions) ? (calc.assumptions as string[]) : [];
    if (assumptions.length > 0) {
      doc.moveDown(0.5);
      doc.fillColor('#0F172A').fontSize(8.5).font('Helvetica-Bold').text('Assumptions & Formulas Used:', left);
      doc.fillColor('#475569').fontSize(7.5).font('Helvetica');
      for (const a of assumptions) {
        doc.text(`- ${a}`, left + 6);
      }
    }

    const buffer = await this.toBuffer(doc);
    return { filename: `${calc.calcNumber}.pdf`, buffer };
  }

  async generateBoqPdf(companyId: string, boqId: string) {
    const [company, boq] = await Promise.all([
      this.prisma.company.findUnique({ where: { id: companyId } }),
      this.service.getBoq(companyId, boqId),
    ]);
    if (!company) throw new NotFoundException('Company not found');

    const doc = new PDFDocument({ size: 'A4', margin: 40 });
    this.drawHeader(doc, company, 'BILL OF QUANTITIES (BOQ)', [
      `BOQ No: ${boq.boqNumber}`,
      `Status: ${boq.status}`,
      `Date: ${boq.createdAt.toISOString().slice(0, 10)}`,
    ]);

    const left = 40;
    doc.fillColor('#0F172A').fontSize(11).font('Helvetica-Bold').text(boq.title, left);
    if (boq.project || boq.site) {
      doc
        .fillColor('#475569')
        .fontSize(8.5)
        .font('Helvetica')
        .text(
          `${boq.project ? `Project: ${boq.project.code} — ${boq.project.name}` : ''} ${boq.site ? `| Site: ${boq.site.code} — ${boq.site.name}` : ''}`,
          left,
        );
    }

    let y = doc.y + 10;
    doc.rect(left, y, 515, 16).fill('#0F172A');
    doc.fillColor('#FFFFFF').fontSize(8).font('Helvetica-Bold');
    doc.text('Item', left + 6, y + 4, { width: 130 });
    doc.text('Description', left + 138, y + 4, { width: 165 });
    doc.text('Unit', left + 305, y + 4, { width: 42 });
    doc.text('Qty', left + 350, y + 4, { width: 50, align: 'right' });
    doc.text('Rate', left + 404, y + 4, { width: 52, align: 'right' });
    doc.text('Amount', left + 458, y + 4, { width: 54, align: 'right' });
    y += 20;

    doc.font('Helvetica').fontSize(8).fillColor('#1E293B');
    for (const it of boq.items) {
      if (y > 730) {
        doc.addPage();
        y = 40;
      }
      doc.text(it.itemName, left + 6, y, { width: 130 });
      doc.text(it.description || it.category, left + 138, y, { width: 165 });
      doc.text(it.unit, left + 305, y, { width: 42 });
      doc.text(String(it.quantity), left + 350, y, { width: 50, align: 'right' });
      doc.text(Number(it.rate).toFixed(2), left + 404, y, { width: 52, align: 'right' });
      doc.text(this.fmtINR(it.amount), left + 458, y, { width: 54, align: 'right' });
      y += 18;
    }

    y += 10;
    doc.rect(325, y, 230, 88).fill('#F8FAFC').stroke('#CBD5E1');
    doc.fillColor('#1E293B').fontSize(8.5).font('Helvetica');
    doc.text(`Equipment / Transport / Other: ${this.fmtINR(Number(boq.equipmentCost) + Number(boq.transportCost) + Number(boq.otherCharges))}`, 332, y + 8, { width: 215, align: 'right' });
    doc.text(`Discount: -${this.fmtINR(boq.discountAmount)}`, 332, y + 22, { width: 215, align: 'right' });
    doc.text(`Subtotal: ${this.fmtINR(boq.subtotal)}`, 332, y + 36, { width: 215, align: 'right' });
    doc.text(`GST (${boq.gstRate}%): ${this.fmtINR(boq.gstAmount)}`, 332, y + 50, { width: 215, align: 'right' });
    doc.fillColor('#0F172A').fontSize(10).font('Helvetica-Bold').text(`Grand Total: ${this.fmtINR(boq.grandTotal)}`, 332, y + 66, { width: 215, align: 'right' });

    const buffer = await this.toBuffer(doc);
    return { filename: `${boq.boqNumber}.pdf`, buffer };
  }

  async generateEstimatePdf(companyId: string, estimateId: string) {
    const [company, est] = await Promise.all([
      this.prisma.company.findUnique({ where: { id: companyId } }),
      this.service.getEstimate(companyId, estimateId),
    ]);
    if (!company) throw new NotFoundException('Company not found');

    const doc = new PDFDocument({ size: 'A4', margin: 40 });
    this.drawHeader(doc, company, 'CONSTRUCTION COST ESTIMATE', [
      `Estimate No: ${est.estimateNumber}`,
      `Date: ${est.estimateDate.toISOString().slice(0, 10)}`,
      `Status: ${est.status}`,
    ]);

    const left = 40;
    doc.fillColor('#0F172A').fontSize(11).font('Helvetica-Bold').text(est.title, left);
    const metaLines: string[] = [];
    if (est.customer || est.clientName) metaLines.push(`Client: ${est.customer?.name || est.clientName}`);
    if (est.project) metaLines.push(`Project: ${est.project.code} — ${est.project.name}`);
    if (est.site) metaLines.push(`Site: ${est.site.code} — ${est.site.name}`);
    if (est.siteAddress) metaLines.push(`Address: ${est.siteAddress}`);
    if (metaLines.length) {
      doc.fillColor('#475569').fontSize(8.5).font('Helvetica').text(metaLines.join('  |  '), left);
    }

    let y = doc.y + 10;
    const drawTableHeader = (topY: number) => {
      doc.rect(left, topY, 515, 16).fill('#0F172A');
      doc.fillColor('#FFFFFF').fontSize(7.5).font('Helvetica-Bold');
      doc.text('SL.NO', left + 4, topY + 4, { width: 34 });
      doc.text('NAME OF WORK / SPECIFICATION', left + 40, topY + 4, { width: 252 });
      doc.text('QTY.', left + 294, topY + 4, { width: 48, align: 'right' });
      doc.text('UNIT', left + 346, topY + 4, { width: 38 });
      doc.text('RATE', left + 386, topY + 4, { width: 55, align: 'right' });
      doc.text('AMOUNT', left + 444, topY + 4, { width: 67, align: 'right' });
      return topY + 20;
    };

    y = drawTableHeader(y);

    for (const it of est.items) {
      if (y > 730) {
        doc.addPage();
        y = drawTableHeader(40);
      }

      const workLabel = `${it.nameOfWork}${it.ksrbCode ? ` [${it.ksrbCode}]` : ''}${it.floorName ? ` (${it.floorName})` : ''}`;
      if (it.isSectionHeader) {
        doc.rect(left, y - 2, 515, 16).fill('#F1F5F9');
        doc.fillColor('#0F172A').fontSize(8).font('Helvetica-Bold');
        doc.text(it.slNo || '', left + 4, y + 2, { width: 34 });
        doc.text(workLabel, left + 40, y + 2, { width: 470 });
        y += 18;
        continue;
      }

      doc.font(it.isSubtotalRow || it.isPercentageItem ? 'Helvetica-Bold' : 'Helvetica').fontSize(7.5).fillColor('#1E293B');
      const h = Math.max(15, doc.heightOfString(workLabel, { width: 252 }) + 4);
      if (y + h > 750) {
        doc.addPage();
        y = drawTableHeader(40);
      }
      doc.text(it.slNo || '', left + 4, y, { width: 34 });
      doc.text(workLabel, left + 40, y, { width: 252 });
      doc.text(Number(it.quantity) > 0 ? String(it.quantity) : '-', left + 294, y, { width: 48, align: 'right' });
      doc.text(it.unit || '-', left + 346, y, { width: 38 });
      doc.text(Number(it.rate) > 0 ? Number(it.rate).toFixed(2) : '-', left + 386, y, { width: 55, align: 'right' });
      doc.text(this.fmtINR(it.amount), left + 444, y, { width: 67, align: 'right' });
      y += h + 2;
    }

    if (y > 670) {
      doc.addPage();
      y = 40;
    }
    y += 10;
    doc.rect(315, y, 240, 86).fill('#F8FAFC').stroke('#CBD5E1');
    doc.fillColor('#1E293B').fontSize(8.5).font('Helvetica');
    doc.text(`Work Subtotal: ${this.fmtINR(est.subtotal)}`, 322, y + 10, { width: 225, align: 'right' });
    doc.text(`Percentage / Misc Additions: ${this.fmtINR(est.percentageAdditions)}`, 322, y + 25, { width: 225, align: 'right' });
    doc.text(`GST (${est.gstPercent}%): ${this.fmtINR(est.gstAmount)}`, 322, y + 40, { width: 225, align: 'right' });
    doc.fillColor('#0F172A').fontSize(10).font('Helvetica-Bold').text(`Grand Total: ${this.fmtINR(est.grandTotal)}`, 322, y + 58, { width: 225, align: 'right' });

    if (est.termsAndConditions) {
      doc.fillColor('#334155').fontSize(7.5).font('Helvetica').text(`Terms: ${est.termsAndConditions}`, left, y + 10, { width: 265 });
    }

    const buffer = await this.toBuffer(doc);
    return { filename: `${est.estimateNumber}.pdf`, buffer };
  }
}
