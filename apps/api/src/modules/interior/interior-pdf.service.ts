import { Injectable, NotFoundException } from '@nestjs/common';
import { DocumentActionType } from '@prisma/client';
import PDFDocument from 'pdfkit';
import { INTERIOR_PROJECT_TYPE_LABELS, InteriorProjectType } from '@buildtrack/shared';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthUser } from '../../common/decorators/current-user.decorator';
import { resolveCompanyLogoBuffer } from '../../common/pdf-logo.helper';

export type InteriorReportMode =
  | 'FULL_PROJECT'
  | 'ROOM'
  | 'CATEGORY'
  | 'PRODUCT_SHEET'
  | 'COMPARISON'
  | 'CLIENT_APPROVAL';

@Injectable()
export class InteriorPdfService {
  constructor(private readonly prisma: PrismaService) {}

  private decodeDataUrlImage(src?: string | null): Buffer | null {
    if (!src || !src.startsWith('data:image/')) return null;
    try {
      const idx = src.indexOf('base64,');
      if (idx === -1) return null;
      return Buffer.from(src.slice(idx + 7), 'base64');
    } catch {
      return null;
    }
  }

  private fmtINR(val: any): string {
    return `Rs. ${Number(val || 0).toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }

  async generatePdf(
    companyId: string,
    user: AuthUser,
    projectId: string,
    options?: {
      mode?: InteriorReportMode;
      roomId?: string;
      categoryName?: string;
      selectionId?: string;
      selectionIds?: string[];
      combinedScheduleId?: string;
    },
  ): Promise<{ buffer: Buffer; filename: string }> {
    const proj = await this.prisma.interiorProject.findFirst({
      where: { id: projectId, companyId },
      include: {
        company: true,
        project: true,
        site: true,
        customer: true,
        floors: { orderBy: { levelOrder: 'asc' } },
        rooms: {
          include: { floor: true },
          orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
        },
        selections: {
          include: { room: { include: { floor: true } } },
          orderBy: [{ room: { sortOrder: 'asc' } }, { sortOrder: 'asc' }],
        },
        approvals: { orderBy: { decidedAt: 'desc' }, take: 30 },
        budget: true,
      },
    });
    if (!proj) throw new NotFoundException('Interior project not found');

    const mode: InteriorReportMode = options?.mode || 'FULL_PROJECT';
    const isCustomer = !user.isSuperAdmin && user.roleName === 'CUSTOMER';
    const showPrices = !isCustomer || proj.clientPriceVisible;

    let combinedSchedule: any = null;
    if (options?.combinedScheduleId) {
      combinedSchedule = await this.prisma.clientMaterialSchedule.findFirst({
        where: { id: options.combinedScheduleId, companyId },
        include: { items: { orderBy: [{ stageOrder: 'asc' }, { sortOrder: 'asc' }] } },
      });
    }

    await this.prisma.documentAccessLog.create({
      data: {
        companyId,
        actorUserId: user.userId,
        entityType: 'InteriorProject',
        entityId: proj.id,
        documentType: 'CUSTOM_SPEC_SCHEDULE',
        action: DocumentActionType.DOWNLOAD_PDF,
        metadata: { code: proj.code, mode, roomId: options?.roomId, categoryName: options?.categoryName },
      },
    });

    const doc = new PDFDocument({ size: 'A4', margin: 40, bufferPages: true });
    const chunks: Buffer[] = [];
    doc.on('data', (c) => chunks.push(c));

    const left = 40;
    const width = 515;
    const logoBuf = resolveCompanyLogoBuffer(proj.company.logoUrl);

    const drawHeader = (subtitle: string) => {
      doc.rect(0, 0, doc.page.width, 80).fill('#0F172A');
      doc.rect(0, 80, doc.page.width, 2).fill('#D97706');
      if (logoBuf) {
        try {
          doc.image(logoBuf, left, 16, { fit: [78, 46] });
        } catch {
          // ignore
        }
      }
      const brandX = logoBuf ? left + 86 : left;
      const brandW = logoBuf ? 215 : 300;
      const cname = proj.company.name || 'MasTec ERP';
      doc
        .fillColor('#FFFFFF')
        .fontSize(cname.length > 24 ? 10.5 : 13)
        .font('Helvetica-Bold')
        .text(cname, brandX, 14, { width: brandW });
      const contactLine = [
        [proj.company.address, proj.company.city].filter(Boolean).join(', '),
        proj.company.phone ? `Ph: ${proj.company.phone}` : '',
        proj.company.email || '',
        proj.company.gstin ? `GSTIN: ${proj.company.gstin}` : '',
      ]
        .filter(Boolean)
        .join('  •  ');
      doc
        .fillColor('#CBD5E1')
        .fontSize(7.6)
        .font('Helvetica')
        .text(contactLine, brandX, doc.y + 3, { width: brandW });

      doc
        .fillColor('#F59E0B')
        .fontSize(8.5)
        .font('Helvetica-Bold')
        .text('INTERIOR DESIGN – PRODUCT &', 345, 14, { width: 210, align: 'right' });
      doc
        .fillColor('#FFFFFF')
        .fontSize(8.5)
        .font('Helvetica-Bold')
        .text('MATERIAL SPECIFICATION SCHEDULE', 345, doc.y + 1, { width: 210, align: 'right' });
      doc
        .fillColor('#E2E8F0')
        .fontSize(7.6)
        .font('Helvetica')
        .text(`${proj.code}  |  ${subtitle}  |  ${new Date().toISOString().slice(0, 10)}`, 345, doc.y + 3, {
          width: 210,
          align: 'right',
        });

      doc.x = left;
      doc.y = 94;
    };

    const modeSubtitleMap: Record<InteriorReportMode, string> = {
      FULL_PROJECT: 'FULL PROJECT REPORT',
      ROOM: 'ROOM-WISE REPORT',
      CATEGORY: 'CATEGORY REPORT',
      PRODUCT_SHEET: 'PRODUCT SPEC SHEET',
      COMPARISON: 'PRODUCT COMPARISON',
      CLIENT_APPROVAL: 'CLIENT APPROVAL REPORT',
    };

    drawHeader(modeSubtitleMap[mode]);

    // Client & Project Summary Card
    const typeLabel =
      INTERIOR_PROJECT_TYPE_LABELS[proj.projectType as InteriorProjectType] || proj.projectType;
    const floorNames = proj.floors.map((f) => f.name).join(', ') || 'Default Floor';

    doc.rect(left, doc.y, width, 66).fill('#F8FAFC').stroke('#CBD5E1');
    const cardTop = doc.y + 8;
    doc.fillColor('#0F172A').fontSize(8).font('Helvetica-Bold');
    doc.text(`Project: ${proj.title}`, left + 10, cardTop, { width: 255 });
    doc.font('Helvetica').fillColor('#334155');
    doc.text(`Type: ${typeLabel} (${proj.packageTier} Package)`, left + 10, cardTop + 12, { width: 255 });
    doc.text(`Floors: ${floorNames}`, left + 10, cardTop + 24, { width: 255 });
    doc.text(`Address: ${proj.siteAddress || proj.customer?.siteAddress || '-'}`, left + 10, cardTop + 36, {
      width: 255,
    });

    doc.font('Helvetica-Bold').fillColor('#0F172A');
    doc.text(`Client: ${proj.customer?.name || proj.clientName || '-'}`, left + 275, cardTop, { width: 230 });
    doc.font('Helvetica').fillColor('#334155');
    doc.text(`Phone: ${proj.customer?.phone || '-'} | Email: ${proj.customer?.email || '-'}`, left + 275, cardTop + 12, {
      width: 230,
    });
    doc.text(`Area: ${Number(proj.areaSqFt || 0).toLocaleString('en-IN')} Sq. Ft. | Rooms: ${proj.rooms.length}`, left + 275, cardTop + 24, {
      width: 230,
    });
    if (showPrices && proj.budget) {
      doc.font('Helvetica-Bold').fillColor('#B45309').text(
        `Estimated Interior Budget: ${this.fmtINR(proj.budget.finalEstimatedBudget)}`,
        left + 275,
        cardTop + 36,
        { width: 230 },
      );
    }

    doc.y = cardTop + 68;

    // Filter selections according to report mode
    let items = proj.selections.filter((s) => !s.isAlternative || mode === 'COMPARISON');
    if (mode === 'ROOM' && options?.roomId) {
      items = items.filter((s) => s.roomId === options.roomId);
    } else if (mode === 'CATEGORY' && options?.categoryName) {
      const target = options.categoryName.toLowerCase();
      items = items.filter(
        (s) =>
          s.categoryName.toLowerCase().includes(target) ||
          s.budgetGroup.toLowerCase().includes(target),
      );
    } else if (mode === 'PRODUCT_SHEET' && options?.selectionId) {
      items = proj.selections.filter((s) => s.id === options.selectionId);
    } else if (mode === 'COMPARISON' && options?.selectionIds?.length) {
      items = proj.selections.filter((s) => options.selectionIds!.includes(s.id));
    }

    if (mode === 'COMPARISON' && items.length > 0) {
      doc.fillColor('#0F172A').fontSize(10.5).font('Helvetica-Bold').text('SIDE-BY-SIDE PRODUCT COMPARISON', left, doc.y);
      doc.moveDown(0.5);
      const colW = Math.floor((width - 115) / Math.min(4, items.length));
      const shown = items.slice(0, 4);
      const rows: Array<[string, (s: any) => string]> = [
        ['Product Name', (s) => s.productName || '-'],
        ['Room', (s) => s.room?.name || '-'],
        ['Brand', (s) => s.brand || '-'],
        ['Model Number', (s) => s.modelNumber || '-'],
        ['Material / Grade', (s) => [s.materialType, s.materialGrade].filter(Boolean).join(' • ') || '-'],
        ['Dimensions / Thick', (s) => [s.dimensions, s.thickness].filter(Boolean).join(' • ') || '-'],
        ['Colour & Finish', (s) => [s.colour, s.finish].filter(Boolean).join(' • ') || '-'],
        ['Technical Specs', (s) => s.technicalSpecs || '-'],
        ['Warranty', (s) => s.warranty || '-'],
        ...(showPrices
          ? ([
              ['Qty & Unit', (s) => `${Number(s.quantity)} ${s.unit}`],
              ['Rate (INR)', (s) => this.fmtINR(s.estimatedRate)],
              ['Total (INR)', (s) => this.fmtINR(s.totalAmount)],
            ] as Array<[string, (s: any) => string]>)
          : []),
        ['Status', (s) => s.approvalStatus],
      ];

      let cy = doc.y;
      doc.rect(left, cy, width, 18).fill('#1E293B');
      doc.fillColor('#FFFFFF').fontSize(7.5).font('Helvetica-Bold');
      doc.text('SPECIFICATION', left + 5, cy + 5, { width: 105 });
      shown.forEach((s, idx) => {
        doc.text(`OPTION ${idx + 1}: ${s.productName}`.slice(0, 26), left + 115 + idx * colW, cy + 5, {
          width: colW - 6,
        });
      });
      cy += 20;

      for (const [label, fn] of rows) {
        doc.font('Helvetica').fontSize(7.5);
        const h =
          Math.max(
            18,
            ...shown.map((s) => doc.heightOfString(fn(s), { width: colW - 6 }) + 6),
          );
        if (cy + h > 745) {
          doc.addPage();
          drawHeader(modeSubtitleMap[mode]);
          cy = doc.y;
        }
        doc.fillColor('#0F172A').font('Helvetica-Bold').text(label, left + 5, cy + 3, { width: 105 });
        doc.font('Helvetica').fillColor('#334155');
        shown.forEach((s, idx) => {
          doc.text(fn(s), left + 115 + idx * colW, cy + 3, { width: colW - 6 });
        });
        doc.moveTo(left, cy + h - 1).lineTo(left + width, cy + h - 1).stroke('#E2E8F0');
        cy += h;
      }
      doc.y = cy + 12;
    } else if (mode === 'PRODUCT_SHEET' && items.length > 0) {
      const s = items[0];
      doc.fillColor('#0F172A').fontSize(12).font('Helvetica-Bold').text(`PRODUCT SPECIFICATION SHEET: ${s.productName}`, left, doc.y);
      doc.moveDown(0.4);
      const imgBuf = this.decodeDataUrlImage(s.primaryImageUrl);
      if (imgBuf) {
        try {
          doc.image(imgBuf, left, doc.y, { fit: [140, 110] });
          doc.y += 118;
        } catch {
          // ignore
        }
      }
      const specPairs: Array<[string, string]> = [
        ['Room & Floor', `${s.room?.name || '-'} (${s.room?.floor?.name || '-'})`],
        ['Category / Subcategory', `${s.categoryName}${s.subcategoryName ? ` / ${s.subcategoryName}` : ''}`],
        ['Brand / Manufacturer', [s.brand, s.manufacturer].filter(Boolean).join(' • ') || '-'],
        ['Model / SKU', [s.modelNumber, s.sku].filter(Boolean).join(' • ') || '-'],
        ['Material & Grade', [s.materialType, s.materialGrade].filter(Boolean).join(' • ') || '-'],
        ['Dimensions & Thickness', [s.dimensions, s.thickness].filter(Boolean).join(' • ') || '-'],
        ['Colour / Finish / Texture', [s.colour, s.finish, s.texture, s.designPattern].filter(Boolean).join(' • ') || '-'],
        ['Technical Specifications', s.technicalSpecs || '-'],
        ['Installation Method', s.installationMethod || '-'],
        ['Warranty', s.warranty || '-'],
        ['Quantity & Unit', `${Number(s.quantity)} ${s.unit}`],
        ...(showPrices
          ? ([
              ['Pricing Mode', s.pricingMode],
              ['Estimated Rate', this.fmtINR(s.estimatedRate)],
              ['Total Amount', this.fmtINR(s.totalAmount)],
            ] as Array<[string, string]>)
          : []),
        ['Approval Status', `${s.approvalStatus} (V${s.versionNumber})`],
        ['Remarks', s.remarks || '-'],
      ];
      let sy = doc.y;
      for (const [k, v] of specPairs) {
        doc.font('Helvetica').fontSize(8);
        const h = Math.max(17, doc.heightOfString(v, { width: 355 }) + 5);
        doc.fillColor('#0F172A').font('Helvetica-Bold').text(k, left + 4, sy + 2, { width: 145 });
        doc.font('Helvetica').fillColor('#334155').text(v, left + 155, sy + 2, { width: 355 });
        doc.moveTo(left, sy + h - 1).lineTo(left + width, sy + h - 1).stroke('#E2E8F0');
        sy += h;
      }
      doc.y = sy + 10;
    } else {
      // Room-wise tables (FULL_PROJECT, ROOM, CATEGORY, CLIENT_APPROVAL)
      const drawTableHeader = (topY: number) => {
        doc.rect(left, topY, width, 18).fill('#1E293B');
        doc.fillColor('#FFFFFF').fontSize(7.2).font('Helvetica-Bold');
        doc.text('IMG', left + 4, topY + 5, { width: 32 });
        doc.text('PRODUCT & CATEGORY', left + 38, topY + 5, { width: 112 });
        doc.text('BRAND & MODEL', left + 152, topY + 5, { width: 88 });
        doc.text('SPECIFICATIONS / FINISH', left + 242, topY + 5, { width: showPrices ? 130 : 185 });
        if (showPrices) {
          doc.text('QTY / UNIT', left + 374, topY + 5, { width: 55 });
          doc.text('AMOUNT', left + 431, topY + 5, { width: 80, align: 'right' });
        } else {
          doc.text('QTY & STATUS', left + 430, topY + 5, { width: 82 });
        }
        return topY + 21;
      };

      let y = drawTableHeader(doc.y);
      let lastRoomName: string | null = null;

      for (const it of items) {
        const roomLabel = `${it.room?.name || 'General'} ${it.room?.floor?.name ? `(${it.room.floor.name})` : ''}`.trim();
        if (lastRoomName !== roomLabel) {
          if (lastRoomName !== null) {
            doc.moveTo(left, y).lineTo(left + width, y).strokeColor('#94A3B8').lineWidth(1).stroke();
            y += 5;
          }
          if (y + 42 > 745) {
            doc.addPage();
            drawHeader(modeSubtitleMap[mode]);
            y = drawTableHeader(doc.y);
          }
          doc.rect(left, y, width, 18).fillAndStroke('#F1F5F9', '#CBD5E1');
          doc.rect(left, y, 3.5, 18).fill('#D97706');
          doc
            .fillColor('#0F172A')
            .fontSize(8)
            .font('Helvetica-Bold')
            .text(`ROOM: ${roomLabel.toUpperCase()}`, left + 9, y + 5, { width: width - 16 });
          y += 20;
          lastRoomName = roomLabel;
        }

        const specText =
          [
            it.materialType,
            it.dimensions,
            it.colour ? `Colour: ${it.colour}` : '',
            it.finish ? `Finish: ${it.finish}` : '',
            it.technicalSpecs,
            `Status: ${it.approvalStatus} (V${it.versionNumber})`,
          ]
            .filter(Boolean)
            .join(' | ') || '-';
        const brandText = [it.brand, it.modelNumber].filter(Boolean).join(' • ') || '-';
        const prodText = `${it.productName}\n${it.categoryName}${it.subcategoryName ? ` / ${it.subcategoryName}` : ''}`;

        doc.font('Helvetica').fontSize(7.2);
        const specW = showPrices ? 130 : 185;
        const imgBuf = this.decodeDataUrlImage(it.primaryImageUrl);
        const rowH = Math.max(
          imgBuf ? 34 : 22,
          doc.heightOfString(prodText, { width: 112 }) + 6,
          doc.heightOfString(brandText, { width: 88 }) + 6,
          doc.heightOfString(specText, { width: specW }) + 6,
        );

        if (y + rowH > 745) {
          doc.addPage();
          drawHeader(modeSubtitleMap[mode]);
          y = drawTableHeader(doc.y);
        }

        if (imgBuf) {
          try {
            doc.image(imgBuf, left + 4, y + 2, { fit: [28, 28] });
          } catch {
            // ignore
          }
        } else {
          doc.rect(left + 4, y + 3, 28, 20).stroke('#CBD5E1');
          doc.fillColor('#94A3B8').fontSize(6).text('NO IMG', left + 5, y + 10, { width: 26, align: 'center' });
        }

        doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(7.3).text(prodText, left + 38, y + 2, { width: 112 });
        doc.fillColor('#334155').font('Helvetica').fontSize(7.2).text(brandText, left + 152, y + 2, { width: 88 });
        doc.text(specText, left + 242, y + 2, { width: specW });

        if (showPrices) {
          doc.text(`${Number(it.quantity)} ${it.unit}\n@${this.fmtINR(it.estimatedRate)}`, left + 374, y + 2, {
            width: 55,
          });
          doc
            .fillColor('#0F172A')
            .font('Helvetica-Bold')
            .text(this.fmtINR(it.totalAmount), left + 431, y + 2, { width: 80, align: 'right' });
        } else {
          doc.text(`${Number(it.quantity)} ${it.unit}\n${it.approvalStatus}`, left + 430, y + 2, { width: 82 });
        }

        doc.moveTo(left, y + rowH - 1).lineTo(left + width, y + rowH - 1).stroke('#E2E8F0');
        y += rowH;
      }
      doc.y = y + 10;
    }

    // Room-Wise & Category-Wise Budget Summary (when visible)
    if (showPrices && proj.budget && mode !== 'PRODUCT_SHEET' && mode !== 'COMPARISON') {
      if (doc.y > 610) {
        doc.addPage();
        drawHeader('BUDGET SUMMARY');
      }
      doc.fillColor('#0F172A').fontSize(10).font('Helvetica-Bold').text('ROOM-WISE & CATEGORY BUDGET SUMMARY', left, doc.y);
      doc.moveDown(0.4);

      const roomRows = Array.isArray(proj.budget.roomBreakdown) ? (proj.budget.roomBreakdown as any[]) : [];
      if (roomRows.length) {
        for (const r of roomRows) {
          if (doc.y > 740) {
            doc.addPage();
            drawHeader('BUDGET SUMMARY');
          }
          const ry = doc.y;
          doc.fontSize(8).font('Helvetica').fillColor('#334155').text(
            `${r.roomName} (${r.floorName}) — ${r.itemCount} items`,
            left + 6,
            ry,
            { width: 350 },
          );
          doc.font('Helvetica-Bold').fillColor('#0F172A').text(this.fmtINR(r.roomTotal), left + 360, ry, {
            width: 150,
            align: 'right',
          });
          doc.y = ry + 13;
        }
      }

      doc.moveDown(0.4);
      const catBreakdown = (proj.budget.categoryBreakdown || {}) as Record<string, any>;
      const catEntries = Object.entries(catBreakdown).filter(
        ([k, v]) => k !== 'pricingModes' && typeof v === 'number' && v > 0,
      );
      if (catEntries.length) {
        doc.fontSize(8.5).font('Helvetica-Bold').fillColor('#0F172A').text('Category-Wise Breakdown:', left, doc.y);
        doc.moveDown(0.2);
        for (const [k, v] of catEntries) {
          const cy = doc.y;
          doc.fontSize(8).font('Helvetica').fillColor('#334155').text(k, left + 10, cy, { width: 340 });
          doc.font('Helvetica-Bold').fillColor('#0F172A').text(this.fmtINR(v), left + 360, cy, {
            width: 150,
            align: 'right',
          });
          doc.y = cy + 12;
        }
      }

      doc.moveDown(0.5);
      const bx = doc.y;
      doc.rect(left, bx, width, 74).fill('#F8FAFC').stroke('#CBD5E1');
      doc.fontSize(8).font('Helvetica').fillColor('#334155');
      doc.text(`Products Subtotal: ${this.fmtINR(proj.budget.productTotal)}`, left + 10, bx + 8, { width: 240 });
      doc.text(`Installation & Labour: ${this.fmtINR(proj.budget.installationCost)}`, left + 10, bx + 20, { width: 240 });
      doc.text(`Transport & Other: ${this.fmtINR(Number(proj.budget.transportCost) + Number(proj.budget.otherCharges))}`, left + 10, bx + 32, { width: 240 });
      doc.text(`Discount: -${this.fmtINR(proj.budget.discountAmount)} | Tax (${Number(proj.taxRate)}%): ${this.fmtINR(proj.budget.taxAmount)}`, left + 10, bx + 44, { width: 260 });
      doc.fontSize(10.5).font('Helvetica-Bold').fillColor('#0F172A').text(
        `FINAL ESTIMATED INTERIOR BUDGET: ${this.fmtINR(proj.budget.finalEstimatedBudget)}`,
        left + 265,
        bx + 26,
        { width: 240, align: 'right' },
      );
      doc.y = bx + 82;
    }

    // Optional separate Construction Material Selection section (never mixed!)
    if (combinedSchedule && Array.isArray(combinedSchedule.items) && combinedSchedule.items.length > 0) {
      doc.addPage();
      drawHeader(`COMBINED CONSTRUCTION SPEC (${combinedSchedule.scheduleNumber})`);
      doc
        .fillColor('#0F172A')
        .fontSize(10.5)
        .font('Helvetica-Bold')
        .text(`SECTION B — CONSTRUCTION MATERIAL SPECIFICATION SCHEDULE (${combinedSchedule.scheduleNumber})`, left, doc.y);
      doc.moveDown(0.5);
      for (const ci of combinedSchedule.items.filter((x: any) => !x.isAlternative)) {
        if (doc.y > 745) {
          doc.addPage();
          drawHeader(`CONSTRUCTION SPEC (${combinedSchedule.scheduleNumber})`);
        }
        const cy = doc.y;
        doc.fontSize(7.5).font('Helvetica-Bold').fillColor('#0F172A').text(
          `[${ci.stageTitle}] ${ci.materialName}`,
          left + 4,
          cy,
          { width: 200 },
        );
        doc.font('Helvetica').fillColor('#334155').text(
          [ci.brandName, ci.grade, ci.size, ci.technicalSpec, ci.applicationArea].filter(Boolean).join(' • ') || '-',
          left + 210,
          cy,
          { width: 300 },
        );
        doc.y = Math.max(doc.y, cy + 14) + 3;
      }
    }

    // Terms & Signatures
    if (doc.y > 670) {
      doc.addPage();
      drawHeader('APPROVAL & SIGNATURES');
    }
    doc.fontSize(8).font('Helvetica-Bold').fillColor('#0F172A').text('Terms & Approval Conditions:', left, doc.y);
    doc.fontSize(7.5).font('Helvetica').fillColor('#475569').text(proj.termsAndConditions || '-', left, doc.y + 2, {
      width,
    });
    doc.moveDown(1.5);
    const sigY = doc.y;
    doc.rect(left, sigY, 245, 52).stroke('#CBD5E1');
    doc.rect(left + 270, sigY, 245, 52).stroke('#CBD5E1');
    doc.fillColor('#0F172A').fontSize(8).font('Helvetica-Bold');
    doc.text('Interior Designer / Company Sign-off', left + 8, sigY + 6);
    doc.text('Client Approval & Signature', left + 278, sigY + 6);
    doc.fontSize(7.2).font('Helvetica').fillColor('#64748B');
    doc.text(proj.company.name, left + 8, sigY + 34);
    doc.text(proj.customer?.name || proj.clientName || 'Client', left + 278, sigY + 34);

    // Page Footer
    const range = doc.bufferedPageRange();
    for (let i = 0; i < range.count; i++) {
      doc.switchToPage(i);
      doc
        .fontSize(7)
        .font('Helvetica')
        .fillColor('#64748B')
        .text(
          `${proj.company.name} | ${proj.code} | Interior Design Product & Material Specification | Page ${i + 1} of ${range.count}`,
          left,
          792,
          { width, align: 'center' },
        );
    }

    doc.end();
    const buffer = await new Promise<Buffer>((resolve) =>
      doc.on('end', () => resolve(Buffer.concat(chunks))),
    );

    return {
      buffer,
      filename: `${proj.code}-interior-${mode.toLowerCase()}.pdf`,
    };
  }
}
