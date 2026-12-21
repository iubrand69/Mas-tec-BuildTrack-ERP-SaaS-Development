import { Injectable, NotFoundException } from '@nestjs/common';
import { DocumentActionType, QuotationPricingFormat } from '@prisma/client';
import PDFDocument from 'pdfkit';
import { amountInWordsINR, QUOTATION_SCOPE_KEYS, roundMoney } from '@buildtrack/shared';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthUser } from '../../common/decorators/current-user.decorator';
import { resolveCompanyLogoBuffer } from '../../common/pdf-logo.helper';

@Injectable()
export class QuotationPdfService {
  constructor(private readonly prisma: PrismaService) {}

  private fmtINR(n: any): string {
    const val = Number(n || 0);
    return `Rs. ${val.toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }

  private fmtDate(d: any): string {
    if (!d) return '-';
    return new Date(d).toISOString().slice(0, 10);
  }

  async generatePdf(
    companyId: string,
    user: AuthUser,
    quotationId: string,
    formatOverride?: QuotationPricingFormat,
  ): Promise<{ buffer: Buffer; filename: string }> {
    const q = await this.prisma.quotation.findFirst({
      where: { id: quotationId, companyId },
      include: {
        company: true,
        customer: true,
        preparedBy: { select: { fullName: true } },
        salesperson: { select: { fullName: true } },
        sections: { orderBy: { sortOrder: 'asc' } },
        items: { orderBy: { sortOrder: 'asc' } },
        attachments: { where: { includeInPdf: true }, orderBy: { createdAt: 'asc' } },
        approvals: { orderBy: { decidedAt: 'desc' }, take: 1 },
        materialSpecSchedule: {
          include: { items: { orderBy: [{ stageOrder: 'asc' }, { sortOrder: 'asc' }] } },
        },
      },
    });

    if (!q) {
      throw new NotFoundException('Quotation / Estimate not found');
    }

    await this.prisma.documentAccessLog.create({
      data: {
        companyId,
        actorUserId: user.userId,
        entityType: 'Quotation',
        entityId: q.id,
        documentType: q.docMode === 'ESTIMATE' ? 'PROJECT_ESTIMATE' : 'CUSTOMER_QUOTATION',
        action: DocumentActionType.DOWNLOAD_PDF,
        metadata: { format: formatOverride || q.pricingFormat, version: q.versionNumber },
      },
    });

    const format = formatOverride || q.pricingFormat || QuotationPricingFormat.DETAILED;
    const isTurnkey = Boolean(q.isTurnkeyPackage || format === QuotationPricingFormat.TURNKEY_SQFT);
    const turnkey = (q.turnkeyPackage || {}) as Record<string, any>;
    const rawSnap = (q.customerSnapshot || {}) as Record<string, any>;
    const snap =
      rawSnap?.id && q.customer?.id && rawSnap.id !== q.customer.id
        ? (q.customer as unknown as Record<string, any>)
        : rawSnap;
    const divDetails = (q.divisionDetails || {}) as Record<string, any>;
    const scope = (q.scopeSections || {}) as Record<string, string>;
    const customClauses = Array.isArray(q.customClauses) ? (q.customClauses as any[]) : [];

    const doc = new PDFDocument({
      size: 'A4',
      margin: 40,
      bufferPages: true,
    });

    const chunks: Buffer[] = [];
    doc.on('data', (c) => chunks.push(c));

    const companyLogoBuf = resolveCompanyLogoBuffer(q.company.logoUrl);

    const drawPageHeader = (subtitle: string) => {
      // Executive Navy + Gold top accent strip
      doc.rect(40, 16, 515, 4).fill('#0F172A');
      doc.rect(40, 20, 515, 1.5).fill('#D97706');

      if (companyLogoBuf) {
        try {
          doc.image(companyLogoBuf, 40, 27, { fit: [68, 36] });
        } catch {
          // ignore invalid image buffer
        }
      }
      const brandX = companyLogoBuf ? 114 : 40;
      const brandW = companyLogoBuf ? 235 : 305;
      const cname = q.company.name || 'MasTec ERP';
      doc.fillColor('#0F172A').fontSize(cname.length > 24 ? 11 : 13.5).font('Helvetica-Bold').text(cname, brandX, 29, { width: brandW });
      const addrLine = `${q.company.address || ''} ${q.company.city || ''}`.trim();
      const line1Parts = [addrLine || null, `GSTIN: ${q.company.gstin || 'N/A'}`].filter(Boolean).join(' | ');
      const line2Parts = [
        `Ph: ${q.company.phone || '-'}`,
        q.company.email ? `Email: ${q.company.email}` : null,
      ]
        .filter(Boolean)
        .join(' | ');
      doc
        .fontSize(7.6)
        .font('Helvetica')
        .fillColor('#475569')
        .text(`${line1Parts}\n${line2Parts}`, brandX, doc.y + 2, { width: brandW });
      const leftEndY = Math.max(doc.y, companyLogoBuf ? 65 : 0);

      doc
        .fontSize(subtitle.length > 24 ? 8.5 : 9.5)
        .font('Helvetica-Bold')
        .fillColor('#B45309')
        .text(subtitle, 355, 30, { width: 200, align: 'right' });
      doc
        .fontSize(8)
        .font('Helvetica')
        .fillColor('#334155')
        .text(`${q.quotationNumber} (V${q.versionNumber}) | ${this.fmtDate(q.quotationDate)}`, 355, doc.y + 3, {
          width: 200,
          align: 'right',
        });
      const rightEndY = doc.y;

      const lineY = Math.max(leftEndY, rightEndY, 66) + 6;
      doc.moveTo(40, lineY).lineTo(555, lineY).strokeColor('#CBD5E1').lineWidth(0.9).stroke();
      doc.x = 40;
      doc.y = lineY + 12;
    };

    const ensureSpace = (needed: number, headerTitle: string) => {
      if (doc.y + needed > 755) {
        doc.addPage();
        drawPageHeader(headerTitle);
        return true;
      }
      return false;
    };

    const drawSectionTitle = (title: string, accentColor = '#D97706') => {
      const sy = doc.y;
      doc.rect(40, sy, 3.5, 13).fill(accentColor);
      doc.fillColor('#0F172A').fontSize(10).font('Helvetica-Bold').text(title, 49, sy + 1, { width: 506 });
      const ulY = Math.max(doc.y, sy + 14) + 3;
      doc.moveTo(40, ulY).lineTo(555, ulY).strokeColor('#E2E8F0').lineWidth(0.7).stroke();
      doc.x = 40;
      doc.y = ulY + 7;
    };

    const docLabel = isTurnkey
      ? 'COMPLETE TURNKEY CONSTRUCTION QUOTATION'
      : q.docMode === 'ESTIMATE'
        ? 'COST ESTIMATE'
        : `CUSTOMER QUOTATION (${format.replace('_', ' ')})`;

    // ================= PAGE 1: COVER / CUSTOMER / PROJECT INFO =================
    drawPageHeader(docLabel);

    doc
      .fillColor('#0F172A')
      .fontSize(16)
      .font('Helvetica-Bold')
      .text(q.subject || q.projectName, 40, doc.y, { width: 515 });
    doc.moveDown(0.3);
    if (q.description) {
      doc.fontSize(9.5).font('Helvetica').fillColor('#334155').text(q.description, 40, doc.y, { width: 515 });
      doc.moveDown(0.5);
    }

    const metaTop = doc.y + 6;
    const custNameText = snap.name || q.customer.name;
    const custAddr =
      [
        snap.billingAddress || q.customer.billingAddress || q.customer.address,
        snap.city || q.customer.city,
        snap.pinCode || q.customer.pinCode,
      ]
        .filter(Boolean)
        .join(', ') || '-';
    const custRows: Array<[string, string, boolean?]> = [
      ['Client', custNameText, true],
      ...(snap.companyName || q.customer.companyName ? ([['Company', String(snap.companyName || q.customer.companyName)]] as Array<[string, string]>) : []),
      ...(snap.contactPerson ? ([['Contact', String(snap.contactPerson)]] as Array<[string, string]>) : []),
      ['Phone', snap.phone || q.customer.phone || '-'],
      ['Email', snap.email || q.customer.email || '-'],
      ['GSTIN', snap.gstin || q.customer.gstin || 'Unregistered'],
      ['Address', custAddr],
    ];

    const qRows: Array<[string, string, boolean?]> = [
      ['Quotation #', `${q.quotationNumber} (V${q.versionNumber})`, true],
      ['Date', `${this.fmtDate(q.quotationDate)}   |   Valid: ${this.fmtDate(q.validUntil)}`],
      ['Division', `${q.division.replace('_', ' ')} (${q.status})`],
      ['Project', q.projectName || '-', true],
      ['Location', q.projectLocation || '-'],
      ['Prepared By', q.preparedBy?.fullName || '-'],
    ];

    const measureCardRows = (rowsList: Array<[string, string, boolean?]>) => {
      let totalH = 28; // header 20 + 8 top pad
      for (const [, val, bold] of rowsList) {
        doc.fontSize(bold ? 8.8 : 8.1).font(bold ? 'Helvetica-Bold' : 'Helvetica');
        const vh = doc.heightOfString(val, { width: 162 });
        totalH += Math.max(13, vh + 5);
      }
      return totalH + 6;
    };

    const boxHeight = Math.max(measureCardRows(custRows), measureCardRows(qRows), 108);

    const drawMetaCard = (
      x: number,
      title: string,
      rowsList: Array<[string, string, boolean?]>,
    ) => {
      doc.rect(x, metaTop, 250, boxHeight).fill('#FFFFFF');
      doc.rect(x, metaTop, 250, 20).fill('#0F172A');
      doc.rect(x, metaTop + 20, 250, 1.5).fill('#D97706');
      doc.fontSize(7.6).font('Helvetica-Bold').fillColor('#FFFFFF').text(title, x + 10, metaTop + 6, { width: 230 });

      let ry = metaTop + 27;
      rowsList.forEach(([lbl, val, bold], idx) => {
        if (idx > 0) {
          doc.moveTo(x + 10, ry - 2.5).lineTo(x + 240, ry - 2.5).strokeColor('#F1F5F9').lineWidth(0.6).stroke();
        }
        doc.fontSize(7.5).font('Helvetica-Bold').fillColor('#64748B').text(lbl, x + 10, ry, { width: 62 });
        doc.fontSize(bold ? 8.8 : 8.1).font(bold ? 'Helvetica-Bold' : 'Helvetica').fillColor('#0F172A').text(val, x + 76, ry, { width: 164 });
        const rowEnd = doc.y;
        ry = Math.max(rowEnd + 4.5, ry + 13.5);
      });

      doc.rect(x, metaTop, 250, boxHeight).strokeColor('#CBD5E1').lineWidth(0.8).stroke();
    };

    drawMetaCard(40, 'PREPARED FOR (CLIENT DETAILS)', custRows);
    drawMetaCard(305, 'QUOTATION & PROJECT REFERENCE', qRows);

    doc.x = 40;
    doc.y = metaTop + boxHeight + 12;

    // Executive Commercial Proposal Highlight Banner
    if (isTurnkey || Number(q.grandTotal) > 0) {
      const banY = doc.y;
      doc.roundedRect(40, banY, 515, 48, 4).fill('#0F172A');
      doc.rect(40, banY, 4, 48).fill('#D97706');
      if (isTurnkey) {
        const tkAreaCover = Number(turnkey.chargeableAreaSqFt || divDetails.builtUpArea || 0);
        const tkRateCover = Number(turnkey.ratePerSqFt || 0);
        doc.fillColor('#94A3B8').fontSize(7.2).font('Helvetica-Bold').text('CHARGEABLE AREA', 54, banY + 9, { width: 120 });
        doc.fillColor('#FFFFFF').fontSize(11).font('Helvetica-Bold').text(`${tkAreaCover.toLocaleString('en-IN')} Sq. Ft.`, 54, banY + 21, { width: 120 });

        doc.fillColor('#94A3B8').fontSize(7.2).font('Helvetica-Bold').text('ALL-INCLUSIVE RATE', 185, banY + 9, { width: 145 });
        doc.fillColor('#FFFFFF').fontSize(11).font('Helvetica-Bold').text(`${this.fmtINR(tkRateCover)} / Sq. Ft.`, 185, banY + 21, { width: 145 });
      } else {
        doc.fillColor('#94A3B8').fontSize(7.2).font('Helvetica-Bold').text('QUOTATION SCOPE', 54, banY + 9, { width: 250 });
        doc.fillColor('#FFFFFF').fontSize(10.5).font('Helvetica-Bold').text(`${q.items.length} Line Item(s) • ${q.division.replace('_', ' ')}`, 54, banY + 21, { width: 250 });
      }
      doc.fillColor('#FBBF24').fontSize(7.2).font('Helvetica-Bold').text('TOTAL CONTRACT VALUE (INCL. TAXES)', 340, banY + 9, { width: 202, align: 'right' });
      doc.fillColor('#FFFFFF').fontSize(13).font('Helvetica-Bold').text(this.fmtINR(q.grandTotal), 340, banY + 20, { width: 202, align: 'right' });
      doc.x = 40;
      doc.y = banY + 58;
    }

    // Division specific highlights
    const divPairs: string[] = [];
    if (q.division === 'HANDYMAN') {
      if (divDetails.serviceCategory) divPairs.push(`Service Category: ${divDetails.serviceCategory}`);
      if (divDetails.serviceName) divPairs.push(`Service: ${divDetails.serviceName}`);
      if (divDetails.problemDescription) divPairs.push(`Complaint / Issue: ${divDetails.problemDescription}`);
      if (divDetails.inspectionFindings) divPairs.push(`Inspection: ${divDetails.inspectionFindings}`);
      if (divDetails.expectedWorkDate) divPairs.push(`Expected Date: ${divDetails.expectedWorkDate}`);
    } else if (q.division === 'NEW_CONSTRUCTION') {
      if (divDetails.plotArea) divPairs.push(`Plot Area: ${divDetails.plotArea}`);
      if (divDetails.builtUpArea) divPairs.push(`Built-up Area: ${divDetails.builtUpArea}`);
      if (divDetails.floorsCount) divPairs.push(`Floors: ${divDetails.floorsCount}`);
      if (divDetails.buildingType) divPairs.push(`Building Type: ${divDetails.buildingType}`);
      if (divDetails.projectDuration) divPairs.push(`Duration: ${divDetails.projectDuration}`);
    } else if (q.division === 'RENOVATION') {
      if (divDetails.propertyType) divPairs.push(`Property Type: ${divDetails.propertyType}`);
      if (divDetails.renovationArea) divPairs.push(`Renovation Area: ${divDetails.renovationArea}`);
      if (divDetails.roomsCount) divPairs.push(`Rooms: ${divDetails.roomsCount}`);
      if (divDetails.existingCondition) divPairs.push(`Existing Condition: ${divDetails.existingCondition}`);
    }

    if (divPairs.length > 0) {
      drawSectionTitle('Project & Technical Overview');
      doc.fontSize(8.5).font('Helvetica').fillColor('#334155').text(divPairs.join('   •   '), 40, doc.y, { width: 515 });
      doc.moveDown(0.7);
    }

    if (scope.introduction) {
      drawSectionTitle('Executive Introduction');
      doc.fontSize(8.5).font('Helvetica').fillColor('#334155').text(scope.introduction, 40, doc.y, { width: 515 });
      doc.moveDown(0.5);
    }

    // ================= PAGE 2+: DETAILED WORK ESTIMATE OR TURNKEY PACKAGE =================
    doc.addPage();
    drawPageHeader(isTurnkey ? 'TURNKEY PACKAGE & SCOPE' : 'WORK ESTIMATE');

    if (isTurnkey) {
      const tkArea = Number(turnkey.chargeableAreaSqFt || divDetails.builtUpArea || 0);
      const tkRate = Number(turnkey.ratePerSqFt || 0);
      const tkBaseAmt = roundMoney(tkArea * tkRate);
      const tkAddWork = Number(turnkey.approvedAdditionalWork || 0);
      const floors = Array.isArray(turnkey.floorAreas) ? turnkey.floorAreas : [];

      drawSectionTitle('Foundation to Final Handover — Complete Turnkey Package Summary');

      // Executive 2x3 KPI Grid Card
      const tkBoxY = doc.y;
      const bTypeVal = String(divDetails.buildingType || turnkey.buildingType || '-');
      const flCountVal = String(divDetails.floorsCount || turnkey.numberOfFloors || floors.length || 1);
      const durVal = String(turnkey.projectDuration || divDetails.projectDuration || '-');
      const areaVal = `${tkArea.toLocaleString('en-IN')} Sq. Ft.`;
      const rateVal = `${this.fmtINR(tkRate)} / Sq. Ft.`;
      const addVal = tkAddWork > 0 ? this.fmtINR(tkAddWork) : 'Nil';

      const kpiH = 104;
      doc.roundedRect(40, tkBoxY, 515, kpiH, 4).fillAndStroke('#F8FAFC', '#CBD5E1');
      // Grid lines (3 columns, 2 info rows + bottom contract banner)
      doc.moveTo(211, tkBoxY).lineTo(211, tkBoxY + 74).strokeColor('#E2E8F0').lineWidth(0.7).stroke();
      doc.moveTo(383, tkBoxY).lineTo(383, tkBoxY + 74).strokeColor('#E2E8F0').lineWidth(0.7).stroke();
      doc.moveTo(40, tkBoxY + 37).lineTo(555, tkBoxY + 37).strokeColor('#E2E8F0').lineWidth(0.7).stroke();

      const drawKpi = (x: number, y: number, w: number, label: string, val: string) => {
        doc.fillColor('#64748B').fontSize(6.8).font('Helvetica-Bold').text(label.toUpperCase(), x + 10, y + 7, { width: w - 20 });
        doc.fillColor('#0F172A').fontSize(9).font('Helvetica-Bold').text(val, x + 10, y + 18, { width: w - 20, ellipsis: true });
      };
      drawKpi(40, tkBoxY, 171, 'Building Type', bTypeVal);
      drawKpi(211, tkBoxY, 172, 'Floors / Levels', flCountVal);
      drawKpi(383, tkBoxY, 172, 'Project Duration', durVal);
      drawKpi(40, tkBoxY + 37, 171, 'Total Chargeable Area', areaVal);
      drawKpi(211, tkBoxY + 37, 172, 'All-Inclusive Rate', rateVal);
      drawKpi(383, tkBoxY + 37, 172, 'Approved Add-on Work', addVal);

      // Dark bottom strip of KPI card
      doc.rect(40, tkBoxY + 74, 515, 30).fill('#0F172A');
      doc.fillColor('#FBBF24').fontSize(8).font('Helvetica-Bold').text('BASE TURNKEY CONTRACT VALUE', 50, tkBoxY + 84, { width: 220 });
      doc.fillColor('#FFFFFF').fontSize(11).font('Helvetica-Bold').text(
        `${this.fmtINR(tkBaseAmt)}${tkAddWork > 0 ? `  (+ Add-on ${this.fmtINR(tkAddWork)})` : ''}`,
        270,
        tkBoxY + 82,
        { width: 275, align: 'right' },
      );
      doc.x = 40;
      doc.y = tkBoxY + kpiH + 14;

      // Floor-wise Area Table
      if (floors.length > 0) {
        ensureSpace(70, 'TURNKEY PACKAGE & SCOPE');
        drawSectionTitle('Floor-Wise Construction Area Breakdown');
        const drawFloorHeader = () => {
          doc.rect(40, doc.y, 515, 18).fill('#0F172A');
          const fhy = doc.y + 5;
          doc.fillColor('#FFFFFF').fontSize(7.5).font('Helvetica-Bold');
          doc.text('#', 48, fhy, { width: 25 });
          doc.text('Floor / Level Description', 80, fhy, { width: 260 });
          doc.text('Built-Up Area (Sq. Ft.)', 350, fhy, { width: 115, align: 'right' });
          doc.text('Share %', 475, fhy, { width: 70, align: 'right' });
          doc.x = 40;
          doc.y += 18;
        };
        drawFloorHeader();
        const floorSum = floors.reduce((s: number, fl: any) => s + Number(fl.areaSqFt || 0), 0);
        floors.forEach((fl: any, fIdx: number) => {
          if (ensureSpace(20, 'TURNKEY PACKAGE & SCOPE')) drawFloorHeader();
          const fy = doc.y;
          const fArea = Number(fl.areaSqFt || 0);
          const pct = floorSum > 0 ? ((fArea / floorSum) * 100).toFixed(1) : '0.0';
          doc.rect(40, fy, 515, 17).fillAndStroke(fIdx % 2 === 1 ? '#F8FAFC' : '#FFFFFF', '#E2E8F0');
          doc.fillColor('#475569').fontSize(8).font('Helvetica').text(String(fIdx + 1), 48, fy + 5, { width: 25 });
          doc.fillColor('#0F172A').font('Helvetica-Bold').text(fl.floor || `Floor ${fIdx + 1}`, 80, fy + 5, { width: 260 });
          doc.font('Helvetica').text(`${fArea.toLocaleString('en-IN')} Sq. Ft.`, 350, fy + 5, { width: 115, align: 'right' });
          doc.fillColor('#475569').text(`${pct}%`, 475, fy + 5, { width: 70, align: 'right' });
          doc.x = 40;
          doc.y = fy + 17;
        });
        doc.moveDown(0.7);
      }

      // 12-Stage Scope Matrix grouped cleanly in a 2-column Specification Table
      const matrix = Array.isArray(turnkey.scopeMatrix) ? turnkey.scopeMatrix : [];
      const includedRows = matrix.filter((r: any) => r.status === 'INCLUDED');
      const excludedRows = matrix.filter((r: any) => r.status === 'EXCLUDED');
      const upgradeRows = matrix.filter((r: any) => ['OPTIONAL_UPGRADE', 'SEPARATELY_CHARGED', 'CLIENT_SUPPLIED'].includes(r.status));

      if (includedRows.length > 0) {
        ensureSpace(70, 'INCLUDED TURNKEY SCOPE');
        drawSectionTitle('Included Turnkey Scope Matrix (Foundation to Final Handover)');
        const byStage = new Map<string, string[]>();
        for (const r of includedRows) {
          const arr = byStage.get(r.stageTitle) || [];
          arr.push(r.notes ? `${r.itemName} (${r.notes})` : r.itemName);
          byStage.set(r.stageTitle, arr);
        }
        const drawScopeTblHeader = () => {
          doc.rect(40, doc.y, 515, 19).fill('#0F172A');
          const hy = doc.y + 5.5;
          doc.fillColor('#FFFFFF').fontSize(7.5).font('Helvetica-Bold');
          doc.text('CONSTRUCTION STAGE', 48, hy, { width: 148 });
          doc.text('INCLUDED DELIVERABLES & WORK SPECIFICATIONS', 204, hy, { width: 342 });
          doc.x = 40;
          doc.y += 19;
        };
        drawScopeTblHeader();
        let stIdx = 0;
        for (const [stTitle, stItems] of byStage.entries()) {
          const itemsStr = stItems.join('  •  ');
          doc.fontSize(8).font('Helvetica-Bold');
          const h1 = doc.heightOfString(stTitle, { width: 146 });
          doc.fontSize(7.8).font('Helvetica');
          const h2 = doc.heightOfString(itemsStr, { width: 342 });
          const rowH = Math.max(22, Math.max(h1, h2) + 12);

          if (ensureSpace(rowH + 6, 'INCLUDED TURNKEY SCOPE')) {
            drawScopeTblHeader();
          }
          const ry = doc.y;
          doc.rect(40, ry, 515, rowH).fillAndStroke(stIdx % 2 === 1 ? '#F8FAFC' : '#FFFFFF', '#E2E8F0');
          doc.moveTo(198, ry).lineTo(198, ry + rowH).strokeColor('#E2E8F0').lineWidth(0.6).stroke();
          doc.fillColor('#0F172A').fontSize(8).font('Helvetica-Bold').text(stTitle, 48, ry + 6, { width: 144 });
          doc.fillColor('#334155').fontSize(7.8).font('Helvetica').text(itemsStr, 204, ry + 6, { width: 342 });
          doc.x = 40;
          doc.y = ry + rowH;
          stIdx += 1;
        }
        doc.moveDown(0.7);
      }

      if (turnkey.electricalInclusionsNote || turnkey.plumbingInclusionsNote) {
        const mepText = [
          turnkey.electricalInclusionsNote ? `Electrical: ${turnkey.electricalInclusionsNote}` : null,
          turnkey.plumbingInclusionsNote ? `Plumbing & Sanitary: ${turnkey.plumbingInclusionsNote}` : null,
        ].filter(Boolean) as string[];
        doc.fontSize(8).font('Helvetica');
        const mepH = 26 + mepText.reduce((s, t) => s + doc.heightOfString(t, { width: 492 }) + 4, 0);
        ensureSpace(mepH + 12, 'MEP FIXTURES INCLUSION');
        const my = doc.y;
        doc.roundedRect(40, my, 515, mepH, 4).fillAndStroke('#FFFBEB', '#FCD34D');
        doc.rect(40, my, 4, mepH).fill('#D97706');
        doc.fillColor('#92400E').fontSize(8.5).font('Helvetica-Bold').text('ELECTRICAL & PLUMBING FIXTURES COVERAGE', 52, my + 8, { width: 492 });
        let curMepY = my + 22;
        doc.fillColor('#334155').fontSize(8).font('Helvetica');
        for (const t of mepText) {
          doc.text(t, 52, curMepY, { width: 492 });
          curMepY = doc.y + 3;
        }
        doc.x = 40;
        doc.y = my + mepH + 12;
      }

      if (upgradeRows.length > 0) {
        ensureSpace(55, 'OPTIONAL UPGRADES & CLIENT SUPPLIED');
        drawSectionTitle('Optional Upgrades, Separately Charged & Client-Supplied Items', '#2563EB');
        const drawUpgHdr = () => {
          doc.rect(40, doc.y, 515, 18).fill('#1E293B');
          const uy = doc.y + 5;
          doc.fillColor('#FFFFFF').fontSize(7.5).font('Helvetica-Bold');
          doc.text('STAGE & ITEM', 48, uy, { width: 280 });
          doc.text('CLASSIFICATION', 335, uy, { width: 110 });
          doc.text('REMARKS', 450, uy, { width: 98 });
          doc.x = 40;
          doc.y += 18;
        };
        drawUpgHdr();
        upgradeRows.forEach((u: any, idx: number) => {
          const leftTxt = `${u.stageTitle} — ${u.itemName}`;
          const clsTxt = String(u.status || '').replace(/_/g, ' ');
          const noteTxt = u.notes || '-';
          doc.fontSize(7.8).font('Helvetica');
          const rowH = Math.max(18, doc.heightOfString(leftTxt, { width: 276 }), doc.heightOfString(noteTxt, { width: 96 })) + 8;
          if (ensureSpace(rowH + 4, 'OPTIONAL UPGRADES')) drawUpgHdr();
          const ry = doc.y;
          doc.rect(40, ry, 515, rowH).fillAndStroke(idx % 2 === 1 ? '#F8FAFC' : '#FFFFFF', '#E2E8F0');
          doc.fillColor('#0F172A').fontSize(7.8).font('Helvetica-Bold').text(leftTxt, 48, ry + 4, { width: 276 });
          doc.fillColor('#1D4ED8').font('Helvetica-Bold').text(clsTxt, 335, ry + 4, { width: 110 });
          doc.fillColor('#475569').font('Helvetica').text(noteTxt, 450, ry + 4, { width: 98 });
          doc.x = 40;
          doc.y = ry + rowH;
        });
        doc.moveDown(0.7);
      }

      const explicitExcl = Array.isArray(turnkey.exclusionsMatrix) ? turnkey.exclusionsMatrix : [];
      const exclPairs: Array<{ cat: string; desc: string }> = [
        ...excludedRows.map((x: any) => ({
          cat: x.stageTitle,
          desc: `${x.itemName}${x.notes ? ` (${x.notes})` : ''}`,
        })),
        ...explicitExcl
          .filter((x: any) => x.status === 'EXCLUDED')
          .map((x: any) => ({
            cat: 'Contract Exclusion',
            desc: `${x.itemName}${x.notes ? ` — ${x.notes}` : ''}`,
          })),
      ];
      if (exclPairs.length > 0) {
        ensureSpace(65, 'EXCLUSIONS & SPECIAL CONDITIONS');
        drawSectionTitle('Excluded Work & Special Exclusions', '#991B1B');
        const drawExclHdr = () => {
          doc.rect(40, doc.y, 515, 18).fill('#7F1D1D');
          const ey = doc.y + 5;
          doc.fillColor('#FFFFFF').fontSize(7.5).font('Helvetica-Bold');
          doc.text('STAGE / CATEGORY', 48, ey, { width: 158 });
          doc.text('EXCLUDED SCOPE / SPECIAL CONDITION', 212, ey, { width: 335 });
          doc.x = 40;
          doc.y += 18;
        };
        drawExclHdr();
        exclPairs.forEach((ex, idx) => {
          doc.fontSize(7.8).font('Helvetica');
          const rowH = Math.max(17, doc.heightOfString(ex.cat, { width: 154 }), doc.heightOfString(ex.desc, { width: 332 })) + 7;
          if (ensureSpace(rowH + 4, 'EXCLUSIONS & SPECIAL CONDITIONS')) drawExclHdr();
          const ry = doc.y;
          doc.rect(40, ry, 515, rowH).fillAndStroke(idx % 2 === 1 ? '#FEF2F2' : '#FFFFFF', '#FECACA');
          doc.moveTo(206, ry).lineTo(206, ry + rowH).strokeColor('#FECACA').lineWidth(0.6).stroke();
          doc.fillColor('#7F1D1D').fontSize(7.6).font('Helvetica-Bold').text(ex.cat, 48, ry + 4, { width: 154 });
          doc.fillColor('#334155').fontSize(7.8).font('Helvetica').text(ex.desc, 212, ry + 4, { width: 332 });
          doc.x = 40;
          doc.y = ry + rowH;
        });
        doc.moveDown(0.7);
      }

      // Payment Milestones Schedule Table
      const paySched = Array.isArray(q.paymentSchedule) ? (q.paymentSchedule as any[]) : [];
      if (paySched.length > 0) {
        ensureSpace(95, 'PAYMENT MILESTONES');
        drawSectionTitle('Stage-Wise Payment Milestone Schedule');
        const drawPayHdr = () => {
          doc.rect(40, doc.y, 515, 19).fill('#0F172A');
          const mHeadY = doc.y + 5.5;
          doc.fillColor('#FFFFFF').fontSize(7.5).font('Helvetica-Bold');
          doc.text('#', 48, mHeadY, { width: 22 });
          doc.text('MILESTONE / CONSTRUCTION STAGE', 74, mHeadY, { width: 290 });
          doc.text('SHARE %', 370, mHeadY, { width: 58, align: 'right' });
          doc.text('PAYABLE AMOUNT (INR)', 434, mHeadY, { width: 112, align: 'right' });
          doc.x = 40;
          doc.y += 19;
        };
        drawPayHdr();
        let pctTotal = 0;
        paySched.forEach((m: any, mIdx: number) => {
          doc.fontSize(8).font('Helvetica');
          const mLabel = m.milestone || '-';
          const rowH = Math.max(18, doc.heightOfString(mLabel, { width: 290 }) + 8);
          if (ensureSpace(rowH + 6, 'PAYMENT MILESTONES')) drawPayHdr();
          const pct = Number(m.percent || 0);
          pctTotal += pct;
          const mAmt = roundMoney((Number(q.grandTotal) * pct) / 100);
          const my = doc.y;
          doc.rect(40, my, 515, rowH).fillAndStroke(mIdx % 2 === 1 ? '#F8FAFC' : '#FFFFFF', '#E2E8F0');
          doc.fillColor('#64748B').fontSize(7.8).font('Helvetica').text(String(mIdx + 1), 48, my + 4.5, { width: 22 });
          doc.fillColor('#0F172A').fontSize(8).font('Helvetica-Bold').text(mLabel, 74, my + 4.5, { width: 290 });
          doc.fillColor('#334155').font('Helvetica').text(`${pct}%`, 370, my + 4.5, { width: 58, align: 'right' });
          doc.fillColor('#0F172A').font('Helvetica-Bold').text(this.fmtINR(mAmt), 434, my + 4.5, { width: 112, align: 'right' });
          doc.x = 40;
          doc.y = my + rowH;
        });
        // Total row
        if (ensureSpace(22, 'PAYMENT MILESTONES')) drawPayHdr();
        const ty = doc.y;
        doc.rect(40, ty, 515, 20).fillAndStroke('#F1F5F9', '#CBD5E1');
        doc.fillColor('#0F172A').fontSize(8.2).font('Helvetica-Bold');
        doc.text('TOTAL CONTRACT PAYMENT SCHEDULE', 74, ty + 6, { width: 290 });
        doc.text(`${Math.round(pctTotal * 100) / 100}%`, 370, ty + 6, { width: 58, align: 'right' });
        doc.text(this.fmtINR(q.grandTotal), 434, ty + 6, { width: 112, align: 'right' });
        doc.x = 40;
        doc.y = ty + 28;
      }

      if (turnkey.warrantyPeriod || turnkey.defectLiabilityTerms) {
        const wLines = [
          turnkey.warrantyPeriod ? `Structural & Material Warranty: ${turnkey.warrantyPeriod}` : null,
          turnkey.defectLiabilityTerms ? `Defect Liability Period: ${turnkey.defectLiabilityTerms}` : null,
        ].filter(Boolean) as string[];
        doc.fontSize(8).font('Helvetica');
        const wH = 26 + wLines.reduce((s, t) => s + doc.heightOfString(t, { width: 492 }) + 4, 0);
        ensureSpace(wH + 12, 'WARRANTY & DLP');
        const wy = doc.y;
        doc.roundedRect(40, wy, 515, wH, 4).fillAndStroke('#F8FAFC', '#CBD5E1');
        doc.rect(40, wy, 4, wH).fill('#0F172A');
        doc.fillColor('#0F172A').fontSize(8.5).font('Helvetica-Bold').text('WARRANTY & DEFECT LIABILITY TERMS', 52, wy + 8, { width: 492 });
        let curWy = wy + 22;
        doc.fillColor('#334155').fontSize(8).font('Helvetica');
        for (const t of wLines) {
          doc.text(t, 52, curWy, { width: 492 });
          curWy = doc.y + 3;
        }
        doc.x = 40;
        doc.y = wy + wH + 12;
      }
    } else if (format === QuotationPricingFormat.LUMP_SUM) {
      doc.fontSize(11).font('Helvetica-Bold').fillColor('#0F172A').text('Lump-Sum Project Quotation Summary', 40, doc.y, { width: 515 });
      doc.moveDown(0.4);
      doc
        .fontSize(9)
        .font('Helvetica')
        .fillColor('#334155')
        .text(
          scope.detailedScope ||
            q.description ||
            `Complete turnkey execution of ${q.projectName} covering ${q.items.length} specified work items across ${q.sections.length || 1} work section(s).`,
          40,
          doc.y,
          { width: 515 },
        );
      doc.moveDown(0.8);
      const secList = q.sections.length > 0 ? q.sections : [{ title: 'Included Scope Categories', notes: '' }];
      secList.forEach((s: any, idx: number) => {
        ensureSpace(22, 'WORK ESTIMATE');
        doc.fontSize(9).font('Helvetica-Bold').fillColor('#0F172A').text(`${idx + 1}. ${s.roomName ? `${s.roomName} — ` : ''}${s.title}`, 40, doc.y, { width: 515 });
        if (s.notes) {
          doc.fontSize(8).font('Helvetica').fillColor('#475569').text(s.notes, 40, doc.y, { width: 515, indent: 12 });
        }
      });
    } else if (format === QuotationPricingFormat.SUMMARY) {
      doc.fontSize(11).font('Helvetica-Bold').fillColor('#0F172A').text('Category / Section-Wise Cost Summary', 40, doc.y, { width: 515 });
      doc.moveDown(0.4);
      const groups = new Map<string, { label: string; count: number; total: number }>();
      const secMap = new Map(q.sections.map((s) => [s.id, s]));
      for (const it of q.items) {
        const sec = it.sectionId ? secMap.get(it.sectionId) : null;
        const key = sec ? `${sec.roomName ? `${sec.roomName} - ` : ''}${sec.title}` : it.workCategory;
        const curr = groups.get(key) || { label: key, count: 0, total: 0 };
        curr.count += 1;
        curr.total = roundMoney(curr.total + Number(it.lineTotal) - Number(it.discountAmount));
        groups.set(key, curr);
      }
      doc.rect(40, doc.y, 515, 20).fill('#0F172A');
      const hY = doc.y + 6;
      doc.fillColor('#FFFFFF').fontSize(8.5).font('Helvetica-Bold');
      doc.text('#', 46, hY, { width: 25 });
      doc.text('Work Section / Category', 75, hY, { width: 280 });
      doc.text('Items', 360, hY, { width: 60, align: 'right' });
      doc.text('Amount (INR)', 430, hY, { width: 118, align: 'right' });
      doc.y += 22;

      Array.from(groups.values()).forEach((g, idx) => {
        ensureSpace(22, 'WORK ESTIMATE');
        const rY = doc.y;
        if (idx % 2 === 1) doc.rect(40, rY, 515, 19).fill('#F8FAFC');
        doc.fillColor('#0F172A').fontSize(8.5).font('Helvetica');
        doc.text(String(idx + 1), 46, rY + 5, { width: 25 });
        doc.text(g.label, 75, rY + 5, { width: 280 });
        doc.text(String(g.count), 360, rY + 5, { width: 60, align: 'right' });
        doc.font('Helvetica-Bold').text(this.fmtINR(g.total), 430, rY + 5, { width: 118, align: 'right' });
        doc.y = rY + 20;
      });
    } else {
      // DETAILED, ITEM_WISE, LABOUR_ONLY, MATERIAL_ONLY
      const drawTableHeader = () => {
        doc.rect(40, doc.y, 515, 20).fill('#0F172A');
        const hy = doc.y + 6;
        doc.fillColor('#FFFFFF').fontSize(8).font('Helvetica-Bold');
        doc.text('Sr', 44, hy, { width: 22 });
        doc.text('Description & Specifications', 68, hy, { width: 228 });
        doc.text('Unit', 300, hy, { width: 42 });
        doc.text('Qty', 344, hy, { width: 42, align: 'right' });
        doc.text('Rate', 390, hy, { width: 72, align: 'right' });
        doc.text('Amount', 466, hy, { width: 84, align: 'right' });
        doc.y += 22;
      };

      const renderItems = (itemsList: any[]) => {
        drawTableHeader();
        for (const it of itemsList) {
          const descLines = [it.description];
          const specParts: string[] = [];
          if (it.specifications) specParts.push(it.specifications);
          if (it.brandMaterial) specParts.push(`Brand: ${it.brandMaterial}`);
          if (it.sizeDimensions) specParts.push(`Size: ${it.sizeDimensions}`);
          if (it.warrantyText) specParts.push(`Warranty: ${it.warrantyText}`);
          if (specParts.length > 0) descLines.push(specParts.join(' | '));
          const descText = descLines.join('\n');

          const effectiveRate =
            format === QuotationPricingFormat.LABOUR_ONLY
              ? Number(it.labourRate)
              : format === QuotationPricingFormat.MATERIAL_ONLY
                ? Number(it.materialRate)
                : Number(it.unitRate);
          const effectiveAmount =
            format === QuotationPricingFormat.LABOUR_ONLY ||
            format === QuotationPricingFormat.MATERIAL_ONLY
              ? roundMoney(Number(it.quantity) * effectiveRate)
              : Number(it.lineTotal);

          doc.fontSize(8).font('Helvetica');
          const rowHeight = Math.max(22, doc.heightOfString(descText, { width: 226 }) + 10);
          ensureSpace(rowHeight + 10, 'WORK ESTIMATE');

          const ry = doc.y;
          doc
            .moveTo(40, ry + rowHeight)
            .lineTo(555, ry + rowHeight)
            .strokeColor('#E2E8F0')
            .lineWidth(0.5)
            .stroke();

          doc.fillColor('#0F172A').fontSize(8).font('Helvetica-Bold').text(String(it.srNo), 44, ry + 5, { width: 22 });
          doc.font('Helvetica-Bold').text(it.description, 68, ry + 5, { width: 226 });
          if (specParts.length > 0) {
            doc
              .fontSize(7)
              .font('Helvetica')
              .fillColor('#475569')
              .text(specParts.join(' | '), 68, doc.y + 1, { width: 226 });
          }
          doc.fillColor('#0F172A').fontSize(8).font('Helvetica');
          doc.text(it.customUnit || it.unit, 300, ry + 5, { width: 42 });
          doc.text(Number(it.quantity).toFixed(2), 344, ry + 5, { width: 42, align: 'right' });
          doc.text(this.fmtINR(effectiveRate), 390, ry + 5, { width: 72, align: 'right' });
          doc.font('Helvetica-Bold').text(this.fmtINR(effectiveAmount), 466, ry + 5, { width: 84, align: 'right' });
          doc.y = ry + rowHeight + 2;
        }
      };

      if (format === QuotationPricingFormat.ITEM_WISE || q.sections.length === 0) {
        renderItems(q.items);
      } else {
        for (const sec of q.sections) {
          const secItems = q.items.filter((it) => it.sectionId === sec.id);
          if (secItems.length === 0) continue;
          ensureSpace(46, 'WORK ESTIMATE');
          doc
            .fillColor('#B45309')
            .fontSize(9.5)
            .font('Helvetica-Bold')
            .text(`${sec.roomName ? `${sec.roomName} — ` : ''}${sec.title}`, 40, doc.y + 4);
          doc.moveDown(0.3);
          renderItems(secItems);
          doc.moveDown(0.3);
        }
        const ungrouped = q.items.filter((it) => !it.sectionId);
        if (ungrouped.length > 0) {
          ensureSpace(40, 'WORK ESTIMATE');
          doc.fillColor('#B45309').fontSize(9.5).font('Helvetica-Bold').text('Additional Items', 40, doc.y + 4);
          doc.moveDown(0.3);
          renderItems(ungrouped);
        }
      }
    }

    // ================= FINAL SUMMARY, TERMS & SIGNATURES =================
    ensureSpace(220, 'FINANCIAL SUMMARY & TERMS');
    drawSectionTitle('Commercial Summary & Payment Information');

    const sumX = 310;
    const sumW = 245;
    const sumTop = doc.y;

    const rows: Array<[string, string, boolean?]> = [
      ['Subtotal (incl. Transport & Other)', this.fmtINR(q.subtotal)],
      ['Item + Overall Discount', `- ${this.fmtINR(roundMoney(Number(q.itemDiscountTotal) + Number(q.overallDiscountAmount)))}`],
      ['Taxable Value', this.fmtINR(q.taxableAmount)],
    ];
    if (Number(q.cgstAmount) > 0) rows.push(['CGST', this.fmtINR(q.cgstAmount)]);
    if (Number(q.sgstAmount) > 0) rows.push(['SGST', this.fmtINR(q.sgstAmount)]);
    if (Number(q.igstAmount) > 0) rows.push(['IGST', this.fmtINR(q.igstAmount)]);
    if (Number(q.roundOffAmount) !== 0) rows.push(['Round Off', this.fmtINR(q.roundOffAmount)]);
    rows.push(['GRAND TOTAL', this.fmtINR(q.grandTotal), true]);
    if (Number(q.advanceAmount) > 0) {
      rows.push([`Advance Required (${Number(q.advancePercent)}%)`, this.fmtINR(q.advanceAmount)]);
      rows.push(['Balance Payable', this.fmtINR(q.balanceAmount)]);
    }

    const totalRowsH = 24 + rows.reduce((s, r) => s + (r[2] ? 20 : 15), 10);
    const sumBoxH = Math.max(126, totalRowsH);
    doc.rect(sumX, sumTop, sumW, sumBoxH).fill('#FFFFFF');
    doc.rect(sumX, sumTop, sumW, 20).fill('#0F172A');
    doc.rect(sumX, sumTop + 20, sumW, 1.5).fill('#D97706');
    doc.fillColor('#FFFFFF').fontSize(7.6).font('Helvetica-Bold').text('COMMERCIAL SUMMARY', sumX + 10, sumTop + 6, { width: sumW - 20 });

    let sy = sumTop + 27;
    for (const [lbl, val, bold] of rows) {
      if (bold) {
        doc.rect(sumX, sy - 2, sumW, 19).fill('#F1F5F9');
        doc.moveTo(sumX, sy - 2).lineTo(sumX + sumW, sy - 2).strokeColor('#CBD5E1').lineWidth(0.7).stroke();
      }
      doc
        .font(bold ? 'Helvetica-Bold' : 'Helvetica')
        .fontSize(bold ? 9.5 : 8.2)
        .fillColor(bold ? '#0F172A' : '#334155')
        .text(lbl, sumX + 10, sy + (bold ? 2 : 0), { width: 138 });
      doc.text(val, sumX + 150, sy + (bold ? 2 : 0), { width: 85, align: 'right' });
      sy += bold ? 20 : 15;
    }
    doc.rect(sumX, sumTop, sumW, sumBoxH).strokeColor('#CBD5E1').lineWidth(0.8).stroke();

    // Left Card: Amount in Words & Bank Details
    doc.rect(40, sumTop, 255, sumBoxH).fill('#F8FAFC');
    doc.rect(40, sumTop, 255, 20).fill('#0F172A');
    doc.rect(40, sumTop + 20, 255, 1.5).fill('#D97706');
    doc.fillColor('#FFFFFF').fontSize(7.6).font('Helvetica-Bold').text('AMOUNT IN WORDS & PAYMENT INFO', 50, sumTop + 6, { width: 235 });
    doc.fillColor('#0F172A').fontSize(8.3).font('Helvetica-Bold').text(amountInWordsINR(Number(q.grandTotal)), 50, sumTop + 29, { width: 235 });

    if (q.company.bankName || q.company.upiId) {
      const bankY = Math.max(doc.y + 8, sumTop + 64);
      doc.moveTo(50, bankY - 4).lineTo(285, bankY - 4).strokeColor('#CBD5E1').lineWidth(0.6).stroke();
      doc.fontSize(7.5).font('Helvetica-Bold').fillColor('#64748B').text('BANK & UPI PAYMENT DETAILS', 50, bankY, { width: 235 });
      doc
        .fontSize(8)
        .font('Helvetica')
        .fillColor('#334155')
        .text(
          [
            q.company.bankName ? `Bank: ${q.company.bankName}` : null,
            q.company.bankAccountNo ? `A/C No: ${q.company.bankAccountNo}` : null,
            q.company.bankIfsc ? `IFSC: ${q.company.bankIfsc}` : null,
            q.company.upiId ? `UPI ID: ${q.company.upiId}` : null,
          ]
            .filter(Boolean)
            .join('\n'),
          50,
          doc.y + 2,
          { width: 235 },
        );
    }
    doc.rect(40, sumTop, 255, sumBoxH).strokeColor('#CBD5E1').lineWidth(0.8).stroke();

    doc.x = 40;
    doc.y = Math.max(doc.y, sumTop + sumBoxH + 14);

    // Scope of Work & Terms
    const populatedScope = QUOTATION_SCOPE_KEYS.filter(
      (k) => k.key !== 'introduction' && scope[k.key]?.trim(),
    );
    if (populatedScope.length > 0 || customClauses.length > 0) {
      ensureSpace(80, 'SCOPE, TERMS & CONDITIONS');
      drawSectionTitle('Terms, Specifications & Conditions');

      for (const s of populatedScope) {
        ensureSpace(35, 'SCOPE, TERMS & CONDITIONS');
        doc.fontSize(8.3).font('Helvetica-Bold').fillColor('#0F172A').text(s.label, 40, doc.y, { width: 515 });
        doc.fontSize(7.9).font('Helvetica').fillColor('#334155').text(scope[s.key], 40, doc.y + 1, { width: 515 });
        doc.moveDown(0.35);
      }

      for (const c of customClauses) {
        if (!c?.title && !c?.content) continue;
        ensureSpace(35, 'SCOPE, TERMS & CONDITIONS');
        doc.fontSize(8.3).font('Helvetica-Bold').fillColor('#0F172A').text(c.title || 'Additional Clause', 40, doc.y, { width: 515 });
        doc.fontSize(7.9).font('Helvetica').fillColor('#334155').text(c.content || '', 40, doc.y + 1, { width: 515 });
        doc.moveDown(0.35);
      }
    }

    // Selected Attachments
    if (q.attachments.length > 0) {
      ensureSpace(80, 'ATTACHMENTS');
      doc.fontSize(10.5).font('Helvetica-Bold').fillColor('#0F172A').text('Included Attachments & Drawings', 40, doc.y);
      doc.moveDown(0.3);
      for (const att of q.attachments) {
        ensureSpace(40, 'ATTACHMENTS');
        doc.fontSize(8.5).font('Helvetica-Bold').fillColor('#334155').text(`• [${att.category}] ${att.title} (${att.fileName})`, 40, doc.y);
        if (att.fileDataUrl?.startsWith('data:image/') && att.fileDataUrl.includes('base64,')) {
          try {
            ensureSpace(170, 'ATTACHMENTS');
            const b64 = att.fileDataUrl.split('base64,')[1];
            const imgBuf = Buffer.from(b64, 'base64');
            doc.image(imgBuf, 48, doc.y + 4, { fit: [240, 140] });
            doc.y += 150;
          } catch {
            // Skip invalid image encoding gracefully
          }
        }
      }
    }

    // Signature Section (Framed Dual Cards)
    ensureSpace(95, 'ACCEPTANCE & SIGNATURES');
    const sigY = doc.y + 12;
    doc.roundedRect(40, sigY, 245, 76, 4).fillAndStroke('#F8FAFC', '#CBD5E1');
    doc.fontSize(8.2).font('Helvetica-Bold').fillColor('#0F172A').text(`For ${q.company.name}`, 50, sigY + 8, { width: 225 });
    doc.moveTo(50, sigY + 50).lineTo(270, sigY + 50).strokeColor('#94A3B8').lineWidth(0.7).stroke();
    doc.fontSize(7.8).font('Helvetica').fillColor('#475569').text('Authorized Signatory', 50, sigY + 55, { width: 225 });

    doc.roundedRect(310, sigY, 245, 76, 4).fillAndStroke('#F8FAFC', '#CBD5E1');
    doc.fontSize(8.2).font('Helvetica-Bold').fillColor('#0F172A').text('Customer Acceptance & Signature', 320, sigY + 8, { width: 225 });
    doc.moveTo(320, sigY + 50).lineTo(540, sigY + 50).strokeColor('#94A3B8').lineWidth(0.7).stroke();
    const latestApp = q.approvals?.[0];
    doc
      .fontSize(7.8)
      .font('Helvetica')
      .fillColor('#475569')
      .text(
        latestApp?.decision === 'ACCEPTED'
          ? `Signed by: ${latestApp.customerName} on ${this.fmtDate(latestApp.decidedAt)}`
          : `Name: ${snap.name || q.customer.name}   Date: ____________`,
        320,
        sigY + 55,
        { width: 225 },
      );

    // APPENDIX A: APPROVED CLIENT MATERIAL SELECTION SCHEDULE (No internal purchase prices shown)
    if (q.materialSpecSchedule?.items?.length) {
      doc.addPage();
      drawPageHeader('APPENDIX A — CLIENT MATERIAL SELECTION');
      drawSectionTitle(`Material Selection Report: ${q.materialSpecSchedule.scheduleNumber} (${q.materialSpecSchedule.title} • Rev V${q.materialSpecSchedule.revisionNumber} • ${q.materialSpecSchedule.status})`);
      const drawAppHdr = () => {
        doc.rect(40, doc.y, 515, 18).fill('#0F172A');
        const ahY = doc.y + 5;
        doc.fillColor('#FFFFFF').fontSize(7.5).font('Helvetica-Bold');
        doc.text('STAGE', 44, ahY, { width: 85 });
        doc.text('MATERIAL', 132, ahY, { width: 105 });
        doc.text('BRAND / PRODUCT', 240, ahY, { width: 90 });
        doc.text('GRADE / SIZE / FINISH / SPEC', 332, ahY, { width: 130 });
        doc.text('APPLICATION', 465, ahY, { width: 85 });
        doc.x = 40;
        doc.y += 18;
      };
      drawAppHdr();

      let lastAppStage: string | null = null;
      q.materialSpecSchedule.items
        .filter((x) => !x.isAlternative)
        .forEach((mi, miIdx) => {
          const curStage = (mi.materialCategory || 'General').trim();
          if (lastAppStage !== curStage) {
            if (lastAppStage !== null) {
              // Visual separation line + breathing space after the previous stage (e.g. Electrical, Plumbing & Sanitary, Painting, etc.)
              doc.moveTo(40, doc.y).lineTo(555, doc.y).strokeColor('#94A3B8').lineWidth(1.2).stroke();
              doc.y += 6;
            }
            if (doc.y + 38 > 755) {
              doc.addPage();
              drawPageHeader('APPENDIX A — CLIENT MATERIAL SELECTION');
              drawAppHdr();
            }
            const ghY = doc.y;
            doc.rect(40, ghY, 515, 18).fillAndStroke('#F1F5F9', '#CBD5E1');
            doc.rect(40, ghY, 3.5, 18).fill('#D97706');
            doc.fillColor('#0F172A').fontSize(8).font('Helvetica-Bold').text(curStage.toUpperCase(), 49, ghY + 5, { width: 500 });
            doc.x = 40;
            doc.y = ghY + 18;
            lastAppStage = curStage;
          }

          const specStr = [mi.grade, mi.size, mi.thickness, mi.colour, mi.finish, mi.technicalSpec]
            .filter(Boolean)
            .join(' | ') || '-';
          doc.font('Helvetica').fontSize(7.5);
          const h = Math.max(
            18,
            doc.heightOfString(mi.materialCategory, { width: 85 }),
            doc.heightOfString(mi.materialName, { width: 105 }),
            doc.heightOfString(specStr, { width: 130 }),
          ) + 7;
          if (doc.y + h > 755) {
            doc.addPage();
            drawPageHeader('APPENDIX A — CLIENT MATERIAL SELECTION');
            drawAppHdr();
            const contY = doc.y;
            doc.rect(40, contY, 515, 18).fillAndStroke('#F1F5F9', '#CBD5E1');
            doc.rect(40, contY, 3.5, 18).fill('#D97706');
            doc.fillColor('#0F172A').fontSize(8).font('Helvetica-Bold').text(`${curStage.toUpperCase()} (CONTD.)`, 49, contY + 5, { width: 500 });
            doc.x = 40;
            doc.y = contY + 18;
          }
          const curY = doc.y;
          doc.rect(40, curY, 515, h).fillAndStroke(miIdx % 2 === 1 ? '#F8FAFC' : '#FFFFFF', '#E2E8F0');
          doc.fillColor('#0F172A').font('Helvetica-Bold').text(mi.materialCategory, 44, curY + 4, { width: 85 });
          doc.text(mi.materialName, 132, curY + 4, { width: 105 });
          doc.font('Helvetica').fillColor('#1E293B').text([mi.brandName, mi.modelNumber].filter(Boolean).join(' • ') || '-', 240, curY + 4, { width: 90 });
          doc.text(specStr, 332, curY + 4, { width: 130 });
          doc.text(mi.applicationArea || mi.floorName || '-', 465, curY + 4, { width: 85 });
          doc.x = 40;
          doc.y = curY + h;
        });
    }

    // Page X of Y footer across all pages
    const range = doc.bufferedPageRange();
    for (let i = 0; i < range.count; i++) {
      doc.switchToPage(range.start + i);
      doc.moveTo(40, 784).lineTo(555, 784).strokeColor('#CBD5E1').lineWidth(0.6).stroke();
      doc
        .fontSize(7.5)
        .font('Helvetica')
        .fillColor('#64748B')
        .text(
          `${q.company.name} | ${q.quotationNumber} (V${q.versionNumber}) | Page ${i + 1} of ${range.count}`,
          40,
          790,
          { width: 515, align: 'center' },
        );
    }

    doc.end();
    const buffer = await new Promise<Buffer>((resolve) => {
      doc.on('end', () => resolve(Buffer.concat(chunks)));
    });

    return {
      buffer,
      filename: `${q.quotationNumber}-V${q.versionNumber}.pdf`,
    };
  }
}
