import { Injectable, NotFoundException } from '@nestjs/common';
import PDFDocument from 'pdfkit';
import { amountInWordsINR } from '@buildtrack/shared';
import { PrismaService } from '../../prisma/prisma.service';
import { SiteFinancialsService } from './site-financials.service';
import { resolveCompanyLogoBuffer } from '../../common/pdf-logo.helper';

@Injectable()
export class SiteFinancialsPdfService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly service: SiteFinancialsService,
  ) {}

  private fmtINR(val: any): string {
    return `Rs. ${Number(val || 0).toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }

  private fmtDate(d: any): string {
    if (!d) return '-';
    return new Date(d).toISOString().slice(0, 10);
  }

  private async toBuffer(doc: PDFKit.PDFDocument): Promise<Buffer> {
    const chunks: Buffer[] = [];
    doc.on('data', (c) => chunks.push(c));
    doc.end();
    return new Promise((resolve) => doc.on('end', () => resolve(Buffer.concat(chunks))));
  }

  private drawCompanyHeader(
    doc: PDFKit.PDFDocument,
    company: any,
    badgeTitle: string,
    metaLines: string[],
    pageRight = 555,
  ) {
    const left = 40;
    const totalW = pageRight - left;

    // Top accent bar
    doc.rect(left, 28, totalW, 5).fill('#0F172A');
    doc.rect(left, 33, totalW, 2).fill('#D97706');

    // Left: Company Details
    const logoBuf = resolveCompanyLogoBuffer(company?.logoUrl);
    if (logoBuf) {
      try {
        doc.image(logoBuf, left, 42, { fit: [68, 36] });
      } catch {
        // ignore invalid image
      }
    }
    const brandX = logoBuf ? left + 74 : left;
    const brandW = totalW - 195 - (logoBuf ? 74 : 0);
    doc.fillColor('#0F172A').fontSize(17).font('Helvetica-Bold').text(company.name, brandX, 44, {
      width: brandW,
    });
    const addrParts = [company.address, company.city].filter(Boolean).join(', ');
    const contactParts = [
      company.phone ? `Ph: ${company.phone}` : null,
      company.email ? company.email : null,
      company.gstin ? `GSTIN: ${company.gstin}` : null,
    ].filter(Boolean);

    doc.fontSize(8.5).font('Helvetica').fillColor('#475569');
    if (addrParts) doc.text(addrParts, brandX, doc.y + 2, { width: brandW });
    if (contactParts.length) doc.text(contactParts.join('  |  '), brandX, doc.y + 1, { width: brandW });

    // Right: Document Badge & Metadata
    const badgeW = 185;
    const badgeX = pageRight - badgeW;
    doc.rect(badgeX, 44, badgeW, 22).fill('#0F172A');
    doc
      .fillColor('#FFFFFF')
      .fontSize(9.5)
      .font('Helvetica-Bold')
      .text(badgeTitle, badgeX, 50, { width: badgeW, align: 'center' });

    let metaY = 72;
    doc.fontSize(8.5).fillColor('#0F172A');
    for (const line of metaLines) {
      doc.font('Helvetica-Bold').text(line, badgeX, metaY, { width: badgeW, align: 'right' });
      metaY += 12;
    }

    const headerBottom = Math.max(doc.y + 8, metaY + 4, 102);
    doc.moveTo(left, headerBottom).lineTo(pageRight, headerBottom).strokeColor('#CBD5E1').lineWidth(1).stroke();
    doc.y = headerBottom + 14;
  }

  async generateReceiptPdf(companyId: string, receiptId: string) {
    const r = await this.service.getReceiptById(companyId, receiptId);
    const doc = new PDFDocument({ size: 'A4', margin: 40 });
    const left = 40;
    const right = 555;
    const totalW = right - left; // 515

    this.drawCompanyHeader(doc, r.company, 'PAYMENT RECEIPT', [
      `Receipt No: ${r.receiptNumber}`,
      `Date: ${this.fmtDate(r.paymentDate)}`,
      `Status: ${r.status}`,
    ]);

    // Status Stamp if reversed
    if (r.status !== 'CONFIRMED') {
      doc.rect(left, doc.y, totalW, 22).fillAndStroke('#FEE2E2', '#DC2626');
      doc
        .fillColor('#991B1B')
        .fontSize(9)
        .font('Helvetica-Bold')
        .text(`STATUS: ${r.status}${r.reversalReason ? ` — ${r.reversalReason}` : ''}`, left, doc.y - 16, {
          width: totalW,
          align: 'center',
        });
      doc.y += 12;
    }

    // Two-column Info Cards
    const cardY = doc.y;
    const cardW = 250;
    const cardH = 88;
    const rightCardX = left + cardW + 15;

    // Left Card: Received From (Party / Customer)
    doc.rect(left, cardY, cardW, cardH).fillAndStroke('#FFFFFF', '#CBD5E1');
    doc.rect(left, cardY, cardW, 20).fill('#F1F5F9');
    doc.fillColor('#334155').fontSize(8).font('Helvetica-Bold').text('RECEIVED FROM (PARTY)', left + 10, cardY + 6);

    doc
      .fillColor('#0F172A')
      .fontSize(10.5)
      .font('Helvetica-Bold')
      .text(r.customer.name, left + 10, cardY + 26, { width: cardW - 20 });
    doc.fontSize(8.5).font('Helvetica').fillColor('#475569');
    doc.text(`Customer Code: ${r.customer.code}`, left + 10, doc.y + 2, { width: cardW - 20 });
    if (r.customer.phone || r.customer.email) {
      doc.text([r.customer.phone, r.customer.email].filter(Boolean).join(' • '), left + 10, doc.y + 1, {
        width: cardW - 20,
      });
    }
    if (r.customer.address || r.customer.city) {
      doc.text([r.customer.address, r.customer.city].filter(Boolean).join(', '), left + 10, doc.y + 1, {
        width: cardW - 20,
      });
    }

    // Right Card: Project & Site Reference
    doc.rect(rightCardX, cardY, cardW, cardH).fillAndStroke('#FFFFFF', '#CBD5E1');
    doc.rect(rightCardX, cardY, cardW, 20).fill('#F1F5F9');
    doc.fillColor('#334155').fontSize(8).font('Helvetica-Bold').text('PROJECT & SITE DETAILS', rightCardX + 10, cardY + 6);

    const projectLabel = r.project
      ? `${r.project.name} (${r.project.code})`
      : r.serviceBooking
        ? `${r.serviceBooking.title} (${r.serviceBooking.bookingNumber})`
        : r.amcContract
          ? `${r.amcContract.title} (${r.amcContract.contractNumber})`
          : 'General Receipt';
    doc
      .fillColor('#0F172A')
      .fontSize(9.5)
      .font('Helvetica-Bold')
      .text(projectLabel, rightCardX + 10, cardY + 26, { width: cardW - 20 });
    doc.fontSize(8.5).font('Helvetica').fillColor('#475569');
    doc.text(
      `Site: ${r.site ? `${r.site.name} (${r.site.code})` : 'Project-Wide'}`,
      rightCardX + 10,
      doc.y + 2,
      { width: cardW - 20 },
    );
    doc.text(`Stage / Kind: ${r.paymentType} (${r.paymentKind})`, rightCardX + 10, doc.y + 1, {
      width: cardW - 20,
    });
    doc.text(`Received By: ${r.receivedByName}`, rightCardX + 10, doc.y + 1, {
      width: cardW - 20,
    });

    doc.y = cardY + cardH + 18;

    // Structured Payment Particulars Table
    const tblY = doc.y;
    doc.rect(left, tblY, totalW, 24).fill('#0F172A');
    doc.fillColor('#FFFFFF').fontSize(8.5).font('Helvetica-Bold');
    doc.text('PARTICULARS', left + 10, tblY + 8, { width: 220 });
    doc.text('PAYMENT DETAILS', left + 235, tblY + 8, { width: 155 });
    doc.text('AMOUNT (INR)', right - 120, tblY + 8, { width: 110, align: 'right' });
    doc.y = tblY + 24;

    const drawTableRow = (
      col1: string,
      col2: string,
      col3: string,
      shaded: boolean,
      bold = false,
    ) => {
      const y = doc.y;
      const rowH = Math.max(
        26,
        doc.heightOfString(col1, { width: 215 }) + 12,
        doc.heightOfString(col2, { width: 150 }) + 12,
      );
      doc.rect(left, y, totalW, rowH).fillAndStroke(shaded ? '#F8FAFC' : '#FFFFFF', '#E2E8F0');
      doc
        .fillColor('#0F172A')
        .fontSize(9)
        .font(bold ? 'Helvetica-Bold' : 'Helvetica')
        .text(col1, left + 10, y + 8, { width: 215 });
      doc
        .fillColor('#334155')
        .fontSize(8.5)
        .font('Helvetica')
        .text(col2, left + 235, y + 8, { width: 150 });
      doc
        .fillColor('#0F172A')
        .fontSize(9)
        .font(bold ? 'Helvetica-Bold' : 'Helvetica')
        .text(col3, right - 120, y + 8, { width: 110, align: 'right' });
      doc.y = y + rowH;
    };

    drawTableRow(
      `${r.paymentType} Payment Received towards ${projectLabel}`,
      `Method: ${r.paymentMode}`,
      this.fmtINR(r.amount),
      false,
      true,
    );

    drawTableRow(
      'Transaction / Instrument Reference',
      r.transactionReference || 'Not Specified',
      '-',
      true,
    );

    if (r.bankUpiDetails) {
      drawTableRow('Bank / UPI Account Details', r.bankUpiDetails, '-', false);
    }

    if (Number(r.retentionAmount) > 0) {
      drawTableRow('Retention Held / Security Deposit', 'Held per contract terms', this.fmtINR(r.retentionAmount), true);
    }

    if (r.notes) {
      drawTableRow('Remarks / Notes', r.notes, '-', false);
    }

    doc.y += 16;

    // Amount in Words + Highlighted Grand Total Box
    const sumY = doc.y;
    const wordsText = amountInWordsINR(Number(r.amount));
    const wordsBoxH = Math.max(54, doc.heightOfString(wordsText, { width: 280 }) + 30);

    doc.rect(left, sumY, 300, wordsBoxH).fillAndStroke('#F8FAFC', '#CBD5E1');
    doc.fillColor('#64748B').fontSize(7.5).font('Helvetica-Bold').text('AMOUNT IN WORDS', left + 12, sumY + 10);
    doc
      .fillColor('#0F172A')
      .fontSize(9.5)
      .font('Helvetica-Bold')
      .text(wordsText, left + 12, sumY + 24, { width: 276 });

    const totalBoxX = left + 315;
    const totalBoxW = totalW - 315; // 200
    doc.rect(totalBoxX, sumY, totalBoxW, wordsBoxH).fillAndStroke('#FEF3C7', '#D97706');
    doc
      .fillColor('#92400E')
      .fontSize(8)
      .font('Helvetica-Bold')
      .text('TOTAL AMOUNT RECEIVED', totalBoxX + 12, sumY + 10, { width: totalBoxW - 24, align: 'right' });
    doc
      .fillColor('#0F172A')
      .fontSize(15)
      .font('Helvetica-Bold')
      .text(this.fmtINR(r.amount), totalBoxX + 12, sumY + 26, { width: totalBoxW - 24, align: 'right' });

    // Signature Section
    const sigY = Math.max(sumY + wordsBoxH + 54, 670);
    doc.moveTo(left, sigY + 24).lineTo(left + 170, sigY + 24).strokeColor('#94A3B8').lineWidth(0.8).stroke();
    doc.fillColor('#475569').fontSize(8.5).font('Helvetica').text('Customer / Payer Signature', left, sigY + 30, {
      width: 170,
      align: 'center',
    });

    doc
      .fillColor('#0F172A')
      .fontSize(8.5)
      .font('Helvetica-Bold')
      .text(`For ${r.company.name}`, right - 190, sigY - 8, { width: 190, align: 'right' });
    doc.moveTo(right - 190, sigY + 24).lineTo(right, sigY + 24).strokeColor('#94A3B8').lineWidth(0.8).stroke();
    doc.fillColor('#475569').fontSize(8.5).font('Helvetica').text('Authorized Signatory', right - 190, sigY + 30, {
      width: 190,
      align: 'right',
    });

    // Footer
    const prevBottom = doc.page.margins.bottom;
    doc.page.margins.bottom = 0;
    const footY = 772;
    doc.moveTo(left, footY).lineTo(right, footY).strokeColor('#E2E8F0').lineWidth(0.8).stroke();
    doc
      .fillColor('#64748B')
      .fontSize(7.5)
      .font('Helvetica')
      .text('Thank you for your payment. Computer-generated receipt via MasTec ERP.', left, footY + 8, {
        width: 340,
        lineBreak: false,
      });
    doc
      .text(`Receipt: ${r.receiptNumber}  |  Printed: ${new Date().toISOString().slice(0, 10)}`, right - 180, footY + 8, {
        width: 180,
        align: 'right',
        lineBreak: false,
      });
    doc.page.margins.bottom = prevBottom;

    return {
      buffer: await this.toBuffer(doc),
      filename: `${r.receiptNumber}.pdf`,
    };
  }

  async generateSiteStatementPdf(companyId: string, projectId: string, siteId?: string) {
    const company = await this.prisma.company.findUnique({ where: { id: companyId } });
    if (!company) throw new NotFoundException('Company not found');
    const data = await this.service.getProjectFinancialSummary(companyId, projectId, siteId);
    const s = data.summary;
    const p = data.project;
    const site = siteId ? p.sites.find((x: any) => x.id === siteId) : p.sites[0];

    const doc = new PDFDocument({ size: 'A4', margin: 40 });
    const left = 40;
    const right = 555;
    const totalW = right - left; // 515

    this.drawCompanyHeader(doc, company, 'SITE FINANCIAL STATEMENT', [
      `Project Code: ${p.code}`,
      `Generated: ${new Date().toISOString().slice(0, 10)}`,
    ]);

    // 2-Column Project / Site Cards
    const cardY = doc.y;
    const cardW = 250;
    const cardH = 72;
    const rightCardX = left + cardW + 15;

    doc.rect(left, cardY, cardW, cardH).fillAndStroke('#F8FAFC', '#CBD5E1');
    doc.fillColor('#0F172A').fontSize(9.5).font('Helvetica-Bold').text(`${p.name} (${p.code})`, left + 10, cardY + 10, {
      width: cardW - 20,
    });
    doc.fontSize(8.5).font('Helvetica').fillColor('#334155');
    doc.text(`Customer: ${p.customerName}`, left + 10, doc.y + 3, { width: cardW - 20 });
    doc.text(`Division: ${p.projectCategory || 'CONSTRUCTION'}`, left + 10, doc.y + 2, { width: cardW - 20 });

    doc.rect(rightCardX, cardY, cardW, cardH).fillAndStroke('#F8FAFC', '#CBD5E1');
    doc
      .fillColor('#0F172A')
      .fontSize(9.5)
      .font('Helvetica-Bold')
      .text(site ? `${site.name} (${site.code})` : 'All Sites Combined', rightCardX + 10, cardY + 10, {
        width: cardW - 20,
      });
    doc.fontSize(8.5).font('Helvetica').fillColor('#334155');
    doc.text(`Manager: ${site?.siteManager?.fullName || '-'}`, rightCardX + 10, doc.y + 3, { width: cardW - 20 });
    doc.text(
      `Timeline: ${this.fmtDate(p.startDate)} to ${this.fmtDate(p.expectedEndDate)}`,
      rightCardX + 10,
      doc.y + 2,
      { width: cardW - 20 },
    );

    doc.y = cardY + cardH + 14;

    const drawSection = (
      title: string,
      items: Array<[string, number, boolean?]>,
    ) => {
      if (doc.y > 680) doc.addPage();
      const hdrY = doc.y;
      doc.rect(left, hdrY, totalW, 20).fill('#0F172A');
      doc.fillColor('#FFFFFF').fontSize(8.5).font('Helvetica-Bold').text(title, left + 10, hdrY + 6);
      doc.y = hdrY + 20;

      items.forEach(([label, val, bold], idx) => {
        if (doc.y > 745) doc.addPage();
        const ry = doc.y;
        const bg = bold ? '#FEF3C7' : idx % 2 === 1 ? '#F8FAFC' : '#FFFFFF';
        const border = bold ? '#D97706' : '#E2E8F0';
        doc.rect(left, ry, totalW, 19).fillAndStroke(bg, border);
        doc
          .fillColor('#0F172A')
          .font(bold ? 'Helvetica-Bold' : 'Helvetica')
          .fontSize(8.5)
          .text(label, left + 10, ry + 5, { width: 340 });
        doc.text(this.fmtINR(val), right - 150, ry + 5, { width: 140, align: 'right' });
        doc.y = ry + 19;
      });
      doc.y += 10;
    };

    drawSection('1. QUOTATION SUMMARY', [
      ['Original Quotation Amount', s.originalQuotationAmount],
      ['Approved Variations', s.approvedVariations],
      ['Approved Revised Quotation', s.approvedRevisedQuotationAmount],
      ['Total Contract Value', s.totalProjectContractValue, true],
    ]);

    drawSection('2. PAYMENT SUMMARY (ADVANCE INCLUDED ONCE IN TOTAL RECEIVED)', [
      ['Advance Received', s.totalAdvanceReceived],
      ['Progress Payments Received', s.totalProgressPaymentsReceived],
      ['Other / Final / Invoice Payments', s.totalOtherPaymentsReceived],
      ['Refunds & Credit Notes', -s.totalRefundsAndCredits],
      ['Total Amount Received', s.totalAmountReceived, true],
      ['Total Amount Invoiced', s.totalAmountInvoiced],
      ['Outstanding Balance', s.totalOutstandingAmount, true],
    ]);

    drawSection('3. EXPENSE SUMMARY', [
      ['Material Purchase Cost', s.totalMaterialPurchaseCost],
      ['Labour Payments', s.totalLabourPayment],
      ['Contractor Payments', s.totalContractorPayment],
      ['Transportation Expenses', s.transportationExpenses],
      ['Equipment Expenses', s.equipmentExpenses],
      ['Other Site Expenses', s.miscSiteExpenses],
      ['Total Project Expenses', s.totalProjectExpenses, true],
    ]);

    drawSection('4. PROFITABILITY & BUDGET POSITION', [
      ['Recognized Revenue (Accounting Ledger)', s.recognizedRevenue],
      ['Estimated Profit', s.estimatedProfit],
      ['Actual Profit (Recognized Revenue - Total Expenses)', s.actualProfit, true],
      ['Remaining Project Budget', s.remainingProjectBudget, true],
    ]);

    if (doc.y > 700) doc.addPage();
    const sigY = doc.y + 20;
    doc
      .fillColor('#0F172A')
      .fontSize(8.5)
      .font('Helvetica-Bold')
      .text(`For ${company.name}`, right - 180, sigY, { width: 180, align: 'right' });
    doc.moveTo(right - 180, sigY + 32).lineTo(right, sigY + 32).strokeColor('#94A3B8').stroke();
    doc
      .fillColor('#475569')
      .fontSize(8)
      .font('Helvetica')
      .text('Authorized Signatory', right - 180, sigY + 37, { width: 180, align: 'right' });

    return {
      buffer: await this.toBuffer(doc),
      filename: `Financial-Statement-${p.code}.pdf`,
    };
  }

  async generateCompanyOverviewPdf(companyId: string, query: any) {
    const company = await this.prisma.company.findUnique({ where: { id: companyId } });
    if (!company) throw new NotFoundException('Company not found');
    const overview = await this.service.getCompanyOverview(companyId, query);

    const doc = new PDFDocument({ size: 'A4', layout: 'landscape', margin: 35 });
    const left = 35;
    const right = 807;
    const totalW = right - left; // 772

    doc.rect(left, 24, totalW, 5).fill('#0F172A');
    doc.rect(left, 29, totalW, 2).fill('#D97706');
    const ovLogoBuf = resolveCompanyLogoBuffer(company?.logoUrl);
    if (ovLogoBuf) {
      try {
        doc.image(ovLogoBuf, left, 35, { fit: [62, 32] });
      } catch {
        // ignore
      }
    }
    const ovBrandX = ovLogoBuf ? left + 68 : left;
    doc.fillColor('#0F172A').fontSize(15).font('Helvetica-Bold').text(`${company.name} — Site Financial Portfolio`, ovBrandX, 38);
    doc
      .fontSize(8.5)
      .font('Helvetica')
      .fillColor('#475569')
      .text(`GSTIN: ${company.gstin || 'N/A'}  |  Generated: ${new Date().toISOString().slice(0, 10)}`, ovBrandX, 56);
    doc.y = 74;

    const cols = [
      { label: 'Project / Job', x: 38, w: 172, align: 'left' as const },
      { label: 'Customer', x: 214, w: 112, align: 'left' as const },
      { label: 'Quotation', x: 330, w: 80, align: 'right' as const },
      { label: 'Advance', x: 414, w: 72, align: 'right' as const },
      { label: 'Received', x: 490, w: 80, align: 'right' as const },
      { label: 'Outstanding', x: 574, w: 80, align: 'right' as const },
      { label: 'Expenses', x: 658, w: 72, align: 'right' as const },
      { label: 'Profit', x: 734, w: 70, align: 'right' as const },
    ];

    const drawHeader = () => {
      doc.rect(left, doc.y, totalW, 22).fill('#0F172A');
      const hy = doc.y + 7;
      doc.fillColor('#FFFFFF').fontSize(7.5).font('Helvetica-Bold');
      cols.forEach((c) => doc.text(c.label, c.x, hy, { width: c.w, align: c.align }));
      doc.y += 22;
    };

    drawHeader();

    let totQuote = 0;
    let totAdv = 0;
    let totRec = 0;
    let totOut = 0;
    let totExp = 0;
    let totProf = 0;

    overview.rows.forEach((r: any, idx: number) => {
      if (doc.y > 530) {
        doc.addPage();
        doc.y = 35;
        drawHeader();
      }
      const ry = doc.y;
      doc.rect(left, ry, totalW, 18).fillAndStroke(idx % 2 === 1 ? '#F8FAFC' : '#FFFFFF', '#E2E8F0');
      doc.fillColor('#0F172A').fontSize(7.5).font('Helvetica');
      doc.text(`${r.code} ${r.title}`.slice(0, 34), cols[0].x, ry + 5, { width: cols[0].w });
      doc.text(String(r.customerName).slice(0, 22), cols[1].x, ry + 5, { width: cols[1].w });
      doc.text(this.fmtINR(r.quotationAmount), cols[2].x, ry + 5, { width: cols[2].w, align: 'right' });
      doc.text(this.fmtINR(r.advanceReceived), cols[3].x, ry + 5, { width: cols[3].w, align: 'right' });
      doc.text(this.fmtINR(r.totalReceived), cols[4].x, ry + 5, { width: cols[4].w, align: 'right' });
      doc.text(this.fmtINR(r.outstanding), cols[5].x, ry + 5, { width: cols[5].w, align: 'right' });
      doc.text(this.fmtINR(r.expenses), cols[6].x, ry + 5, { width: cols[6].w, align: 'right' });
      doc.text(this.fmtINR(r.profit), cols[7].x, ry + 5, { width: cols[7].w, align: 'right' });
      doc.y = ry + 18;

      totQuote += Number(r.quotationAmount || 0);
      totAdv += Number(r.advanceReceived || 0);
      totRec += Number(r.totalReceived || 0);
      totOut += Number(r.outstanding || 0);
      totExp += Number(r.expenses || 0);
      totProf += Number(r.profit || 0);
    });

    // Totals row
    const ty = doc.y;
    doc.rect(left, ty, totalW, 20).fillAndStroke('#FEF3C7', '#D97706');
    doc.fillColor('#0F172A').fontSize(7.5).font('Helvetica-Bold');
    doc.text('PORTFOLIO TOTALS', cols[0].x, ty + 6, { width: cols[0].w });
    doc.text(this.fmtINR(totQuote), cols[2].x, ty + 6, { width: cols[2].w, align: 'right' });
    doc.text(this.fmtINR(totAdv), cols[3].x, ty + 6, { width: cols[3].w, align: 'right' });
    doc.text(this.fmtINR(totRec), cols[4].x, ty + 6, { width: cols[4].w, align: 'right' });
    doc.text(this.fmtINR(totOut), cols[5].x, ty + 6, { width: cols[5].w, align: 'right' });
    doc.text(this.fmtINR(totExp), cols[6].x, ty + 6, { width: cols[6].w, align: 'right' });
    doc.text(this.fmtINR(totProf), cols[7].x, ty + 6, { width: cols[7].w, align: 'right' });

    return {
      buffer: await this.toBuffer(doc),
      filename: `Company-Site-Financials-${new Date().toISOString().slice(0, 10)}.pdf`,
    };
  }
}
