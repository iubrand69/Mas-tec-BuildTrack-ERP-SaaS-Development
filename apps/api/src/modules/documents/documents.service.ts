import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DocumentActionType } from '@prisma/client';
import PDFDocument from 'pdfkit';
import {
  amountInWordsINR,
  calculateGstBreakdown,
  DOCUMENT_TYPE_LABELS,
  DocumentType,
  Permission,
  roundMoney,
} from '@buildtrack/shared';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../../common/audit/audit.service';
import { AuthUser } from '../../common/decorators/current-user.decorator';
import { resolveCompanyLogoBuffer } from '../../common/pdf-logo.helper';

export interface DocumentQuery {
  documentType: DocumentType;
  bookingId?: string;
  invoiceId?: string;
  quotationId?: string;
  technicianId?: string;
  amcId?: string;
  warrantyId?: string;
  projectId?: string;
  action?: DocumentActionType;
  includePhotos?: boolean;
}

const ACCOUNTANT_DOCS = new Set<DocumentType>([
  DocumentType.CUSTOMER_INVOICE,
  DocumentType.PAYMENT_RECEIPT,
  DocumentType.SERVICE_QUOTATION,
  DocumentType.CUSTOMER_APPROVED_ESTIMATE,
  DocumentType.CUSTOMER_BOOKING_RECEIPT,
]);

const TECHNICIAN_DOCS = new Set<DocumentType>([
  DocumentType.JOB_DETAILS_REPORT,
  DocumentType.TECHNICIAN_ASSIGNMENT_SHEET,
  DocumentType.SERVICE_INSPECTION_REPORT,
  DocumentType.MATERIAL_CONSUMPTION_REPORT,
  DocumentType.JOB_COMPLETION_REPORT,
  DocumentType.BEFORE_AFTER_PHOTOS_REPORT,
  DocumentType.TECHNICIAN_WORK_REPORT,
  DocumentType.TECHNICIAN_EARNINGS_STATEMENT,
]);

const SERVICE_MANAGER_DOCS = new Set<DocumentType>([
  ...TECHNICIAN_DOCS,
  DocumentType.CUSTOMER_BOOKING_RECEIPT,
  DocumentType.CUSTOMER_COMPLETION_ACK,
  DocumentType.WARRANTY_CERTIFICATE,
  DocumentType.AMC_SERVICE_REPORT,
]);

const CUSTOMER_DOCS = new Set<DocumentType>([
  DocumentType.CUSTOMER_BOOKING_RECEIPT,
  DocumentType.JOB_DETAILS_REPORT,
  DocumentType.SERVICE_QUOTATION,
  DocumentType.CUSTOMER_APPROVED_ESTIMATE,
  DocumentType.CUSTOMER_COMPLETION_ACK,
  DocumentType.CUSTOMER_INVOICE,
  DocumentType.PAYMENT_RECEIPT,
  DocumentType.WARRANTY_CERTIFICATE,
]);

@Injectable()
export class DocumentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  private assertRoleDocAllowed(user: AuthUser, docType: DocumentType) {
    if (user.isSuperAdmin) return;
    const perms = new Set(user.permissions || []);
    if (perms.has(Permission.DOCUMENTS_READ_ALL)) {
      return;
    }
    if (user.roleName === 'CUSTOMER') {
      if (!CUSTOMER_DOCS.has(docType)) {
        throw new ForbiddenException('Customers may only access customer-facing booking, estimate, invoice, receipt, and warranty documents');
      }
      return;
    }
    if (user.roleName === 'TECHNICIAN') {
      if (!TECHNICIAN_DOCS.has(docType)) {
        throw new ForbiddenException(`Technicians are not authorized to access ${docType}`);
      }
      return;
    }
    if (perms.has(Permission.DOCUMENTS_INVOICE_PAYMENT) && ACCOUNTANT_DOCS.has(docType)) {
      return;
    }
    if (perms.has(Permission.DOCUMENTS_JOB_TECH) && SERVICE_MANAGER_DOCS.has(docType)) {
      return;
    }
    throw new ForbiddenException(`Access denied for document type ${docType}`);
  }

  private assertScopedOwnership(
    user: AuthUser,
    opts: { technicianUserId?: string | null; customerEmail?: string | null },
  ) {
    if (user.isSuperAdmin) return;
    const perms = new Set(user.permissions || []);
    if (perms.has(Permission.DOCUMENTS_READ_ALL)) {
      return;
    }
    if (user.roleName === 'TECHNICIAN') {
      if (!opts.technicianUserId || opts.technicianUserId !== user.userId) {
        throw new ForbiddenException('Technicians may only access documents for their assigned jobs/earnings');
      }
      return;
    }
    if (user.roleName === 'CUSTOMER') {
      if (!opts.customerEmail || opts.customerEmail.toLowerCase() !== user.email.toLowerCase()) {
        throw new ForbiddenException('Customers may only access their own documents');
      }
    }
  }

  async getDocumentPayload(user: AuthUser, query: DocumentQuery) {
    const docType = query.documentType;
    if (!Object.values(DocumentType).includes(docType)) {
      throw new BadRequestException(`Unsupported documentType: ${docType}`);
    }
    this.assertRoleDocAllowed(user, docType);

    const companyId = user.companyId;
    if (!companyId) {
      throw new BadRequestException('Company context required for document generation');
    }

    const company = await this.prisma.company.findUnique({ where: { id: companyId } });
    if (!company) throw new NotFoundException('Company not found');

    let booking: any = null;
    let invoice: any = null;
    let quotation: any = null;
    let technician: any = null;
    let amc: any = null;
    let warranty: any = null;
    let technicianEarningsList: any[] = [];

    if (query.bookingId) {
      booking = await this.prisma.serviceBooking.findFirst({
        where: { id: query.bookingId, companyId },
        include: {
          customer: true,
          project: true,
          site: true,
          serviceItem: true,
          technician: true,
          amcContract: true,
          warranty: true,
          materialsUsed: { include: { material: true, warehouse: true } },
          quotations: { orderBy: { createdAt: 'desc' } },
          invoices: { include: { payments: true }, orderBy: { createdAt: 'desc' } },
          technicianEarnings: true,
        },
      });
      if (!booking) throw new NotFoundException('Service booking not found');
    }

    if (query.invoiceId) {
      invoice = await this.prisma.serviceInvoice.findFirst({
        where: { id: query.invoiceId, companyId },
        include: {
          customer: true,
          project: true,
          amcContract: true,
          booking: {
            include: {
              customer: true,
              serviceItem: true,
              technician: true,
              materialsUsed: { include: { material: true } },
            },
          },
          payments: { orderBy: { paymentDate: 'asc' } },
        },
      });
      if (!invoice) throw new NotFoundException('Service invoice not found');
      if (!booking && invoice.booking) {
        booking = await this.prisma.serviceBooking.findFirst({
          where: { id: invoice.booking.id, companyId },
          include: {
            customer: true,
            project: true,
            site: true,
            serviceItem: true,
            technician: true,
            amcContract: true,
            warranty: true,
            materialsUsed: { include: { material: true, warehouse: true } },
            quotations: { orderBy: { createdAt: 'desc' } },
            invoices: { include: { payments: true }, orderBy: { createdAt: 'desc' } },
            technicianEarnings: true,
          },
        });
      }
    } else if (booking?.invoices?.length) {
      invoice = booking.invoices[0];
    }

    if (query.quotationId) {
      quotation = await this.prisma.serviceQuotation.findFirst({
        where: { id: query.quotationId, companyId },
        include: { customer: true, booking: true },
      });
      if (!quotation) throw new NotFoundException('Service quotation not found');
    } else if (booking?.quotations?.length) {
      quotation =
        docType === DocumentType.CUSTOMER_APPROVED_ESTIMATE
          ? booking.quotations.find((q: any) => q.status === 'APPROVED') ?? null
          : booking.quotations[0];
    }

    if (docType === DocumentType.CUSTOMER_APPROVED_ESTIMATE) {
      if (!quotation || quotation.status !== 'APPROVED') {
        throw new BadRequestException(
          'No customer-approved estimate found for this job. Approve a quotation first.',
        );
      }
    }

    if (query.technicianId || booking?.technicianId) {
      const tid = query.technicianId || booking?.technicianId;
      technician = await this.prisma.technician.findFirst({
        where: { id: tid, companyId },
      });
      if (technician) {
        technicianEarningsList = await this.prisma.technicianEarning.findMany({
          where: { companyId, technicianId: technician.id },
          include: { booking: true },
          orderBy: { earningDate: 'desc' },
          take: 50,
        });
      }
    }

    if (query.amcId || booking?.amcContractId) {
      const aid = query.amcId || booking?.amcContractId;
      amc = await this.prisma.amcContract.findFirst({
        where: { id: aid, companyId },
        include: {
          customer: true,
          project: true,
          bookings: { include: { technician: true }, orderBy: { scheduledAt: 'desc' } },
          preventiveSchedules: true,
          invoices: true,
        },
      });
    }

    if (query.warrantyId || booking?.warrantyId) {
      const wid = query.warrantyId || booking?.warrantyId;
      warranty = await this.prisma.warrantyRecord.findFirst({
        where: { id: wid, companyId },
        include: { customer: true, project: true, serviceBooking: true },
      });
    } else if (booking) {
      warranty = await this.prisma.warrantyRecord.findFirst({
        where: { companyId, serviceBookingId: booking.id },
        include: { customer: true, project: true, serviceBooking: true },
      });
    }

    const customer =
      booking?.customer || invoice?.customer || quotation?.customer || amc?.customer || warranty?.customer || null;

    this.assertScopedOwnership(user, {
      technicianUserId: technician?.userId ?? booking?.technician?.userId ?? null,
      customerEmail: customer?.email ?? null,
    });

    if (docType === DocumentType.SERVICE_QUOTATION && !quotation) {
      throw new BadRequestException('No quotation created yet for this job. Create a quotation first.');
    }
    if (docType === DocumentType.CUSTOMER_INVOICE && !invoice) {
      throw new BadRequestException('No invoice exists yet for this booking/contract');
    }
    if (
      docType === DocumentType.PAYMENT_RECEIPT &&
      !invoice?.payments?.length &&
      Number(invoice?.paidAmount ?? 0) <= 0 &&
      Number(booking?.advanceReceived ?? 0) <= 0
    ) {
      throw new BadRequestException(
        'No payment or advance recorded yet on this booking. Collect a payment first to print a Payment Receipt.',
      );
    }
    if (docType === DocumentType.AMC_SERVICE_REPORT && !amc) {
      throw new BadRequestException('No AMC contract linked to generate AMC Service Report');
    }
    if (docType === DocumentType.WARRANTY_CERTIFICATE && !warranty) {
      throw new BadRequestException('No Warranty Record found to generate Warranty Certificate');
    }

    // Compute accurate financial summary matching DB & accounting
    let financial: any = null;
    if (booking || invoice || quotation) {
      const visiting = Number(quotation?.visitingCharge ?? booking?.visitingCharge ?? 0);
      const labour = Number(quotation?.labourCharge ?? booking?.labourCharge ?? 0);
      const material = Number(quotation?.materialCharge ?? booking?.materialCharge ?? 0);
      const transport = Number(quotation?.transportCharge ?? booking?.transportCharge ?? 0);
      const additional = Number(quotation?.additionalCharge ?? booking?.additionalCharge ?? 0);
      const discount = Number(quotation?.discountAmount ?? booking?.discountAmount ?? 0);
      const advance = Number(booking?.advanceReceived ?? 0);

      if (invoice) {
        const total = Number(invoice.totalAmount);
        const paid = Number(invoice.paidAmount);
        financial = {
          visitingCharge: visiting,
          labourCharge: labour,
          materialCharge: material,
          transportCharge: transport,
          additionalCharge: additional,
          discountAmount: discount,
          taxableAmount: Number(invoice.subtotal),
          cgstAmount: Number(invoice.cgstAmount),
          sgstAmount: Number(invoice.sgstAmount),
          igstAmount: Number(invoice.igstAmount),
          gstTotal: roundMoney(
            Number(invoice.cgstAmount) + Number(invoice.sgstAmount) + Number(invoice.igstAmount),
          ),
          totalAmount: total,
          advanceReceived: advance,
          amountPaid: paid,
          outstandingBalance: Math.max(0, roundMoney(total - paid)),
          amountInWords: amountInWordsINR(total),
        };
      } else {
        const taxable = Math.max(
          0,
          roundMoney(visiting + labour + material + transport + additional - discount),
        );
        const gstRate = Number(quotation?.gstRate ?? booking?.serviceItem?.gstRate ?? 18);
        const gst = calculateGstBreakdown(taxable, gstRate, company.stateCode, customer?.stateCode);
        financial = {
          visitingCharge: visiting,
          labourCharge: labour,
          materialCharge: material,
          transportCharge: transport,
          additionalCharge: additional,
          discountAmount: discount,
          taxableAmount: gst.taxableAmount,
          cgstAmount: gst.cgstAmount,
          sgstAmount: gst.sgstAmount,
          igstAmount: gst.igstAmount,
          gstTotal: gst.totalTax,
          totalAmount: gst.totalAmount,
          advanceReceived: advance,
          amountPaid: advance,
          outstandingBalance: Math.max(0, roundMoney(gst.totalAmount - advance)),
          amountInWords: amountInWordsINR(gst.totalAmount),
        };
      }
    }

    const entityType = booking
      ? 'ServiceBooking'
      : invoice
        ? 'ServiceInvoice'
        : amc
          ? 'AmcContract'
          : warranty
            ? 'WarrantyRecord'
            : technician
              ? 'Technician'
              : 'Company';
    const entityId =
      booking?.id || invoice?.id || amc?.id || warranty?.id || technician?.id || company.id;

    const action = query.action ?? DocumentActionType.PREVIEW;
    await this.prisma.documentAccessLog.create({
      data: {
        companyId,
        actorUserId: user.userId,
        entityType,
        entityId,
        documentType: docType,
        action,
        metadata: {
          bookingNumber: booking?.bookingNumber,
          invoiceNumber: invoice?.invoiceNumber,
          quotationNumber: quotation?.quotationNumber,
        },
      },
    });
    await this.audit.log({
      companyId,
      actorUserId: user.userId,
      entityType,
      entityId,
      action: `DOCUMENT_${action}`,
      afterData: { documentType: docType },
    });

    return {
      documentType: docType,
      documentTitle: DOCUMENT_TYPE_LABELS[docType],
      generatedAt: new Date().toISOString(),
      includePhotos: query.includePhotos ?? true,
      company: {
        id: company.id,
        code: company.code,
        name: company.name,
        legalName: company.legalName,
        gstin: company.gstin,
        pan: company.pan,
        stateCode: company.stateCode,
        address: company.address,
        city: company.city,
        phone: company.phone,
        email: company.email,
        logoUrl: company.logoUrl,
        bankName: company.bankName,
        bankAccountNo: company.bankAccountNo,
        bankIfsc: company.bankIfsc,
        upiId: company.upiId,
        invoicePrefix: company.invoicePrefix,
        currency: company.currency,
      },
      booking,
      customer,
      technician,
      quotation,
      invoice,
      amc,
      warranty,
      technicianEarningsList,
      financial,
    };
  }

  async generatePdfBuffer(user: AuthUser, query: DocumentQuery): Promise<{ filename: string; buffer: Buffer }> {
    const payload = await this.getDocumentPayload(user, {
      ...query,
      action: DocumentActionType.DOWNLOAD_PDF,
    });

    const doc = new PDFDocument({
      size: 'A4',
      margin: 32,
      bufferPages: true,
    });
    const chunks: Buffer[] = [];
    doc.on('data', (chunk) => chunks.push(chunk));

    const done = new Promise<Buffer>((resolve, reject) => {
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);
    });

    const left = 36;
    const right = 559;
    const totalW = right - left; // 523

    const fmtInr = (val: number | string | null | undefined) => {
      const n = Number(val ?? 0);
      return `Rs. ${n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    };

    const fmtDate = (val: any) => {
      if (!val) return '—';
      const d = val instanceof Date ? val : new Date(val);
      return Number.isNaN(d.getTime()) ? String(val).slice(0, 10) : d.toISOString().slice(0, 10);
    };

    const ensureSpace = (needed: number) => {
      if (doc.y + needed > 785) {
        doc.addPage();
        doc.y = 32;
      }
    };

    const cleanTitle = payload.documentTitle.replace(/^\d+\.\s*/, '').toUpperCase();

    // Top Accent Bar
    doc.rect(left, 20, totalW, 5).fill('#0F172A');
    doc.rect(left, 25, totalW, 2).fill('#D97706');

    // Company Header (Left) & Document Badge (Right)
    const logoBuf = resolveCompanyLogoBuffer(payload.company.logoUrl);
    if (logoBuf) {
      try {
        doc.image(logoBuf, left, 34, { fit: [68, 36] });
      } catch {
        // ignore invalid image
      }
    }
    const brandX = logoBuf ? left + 74 : left;
    const brandW = logoBuf ? 231 : 305;
    doc.fillColor('#0F172A').fontSize(16).font('Helvetica-Bold').text(payload.company.name, brandX, 34, {
      width: brandW,
    });
    const addrLine = [payload.company.address, payload.company.city].filter(Boolean).join(', ');
    const contactParts = [
      payload.company.phone ? `Ph: ${payload.company.phone}` : null,
      payload.company.email ? payload.company.email : null,
      `GSTIN: ${payload.company.gstin || 'Unregistered'}`,
      payload.company.pan ? `PAN: ${payload.company.pan}` : null,
    ].filter(Boolean);

    doc.fontSize(8).font('Helvetica').fillColor('#475569');
    if (addrLine) doc.text(addrLine, brandX, doc.y + 1, { width: brandW });
    doc.text(contactParts.join('  |  '), brandX, doc.y + 1, { width: brandW });
    if (logoBuf && doc.y < 74) doc.y = 74;

    const badgeW = 202;
    const badgeX = right - badgeW;
    doc.rect(badgeX, 34, badgeW, 20).fill('#0F172A');
    doc
      .fillColor('#FFFFFF')
      .fontSize(8.5)
      .font('Helvetica-Bold')
      .text(cleanTitle, badgeX + 6, 40, { width: badgeW - 12, align: 'center' });

    let metaY = 58;
    doc.fontSize(8).fillColor('#0F172A');
    if (payload.invoice) {
      doc.font('Helvetica-Bold').text(`Invoice No: ${payload.invoice.invoiceNumber}`, badgeX, metaY, {
        width: badgeW,
        align: 'right',
      });
      metaY += 10;
      doc
        .font('Helvetica')
        .fillColor('#334155')
        .text(`Date: ${fmtDate(payload.invoice.invoiceDate)}  |  Status: ${payload.invoice.status}`, badgeX, metaY, {
          width: badgeW,
          align: 'right',
        });
      metaY += 10;
    }
    if (payload.booking) {
      doc
        .font('Helvetica')
        .fillColor('#334155')
        .text(`Job: ${payload.booking.jobCode || '—'}  |  Booking: ${payload.booking.bookingNumber}`, badgeX, metaY, {
          width: badgeW,
          align: 'right',
        });
      metaY += 10;
    }
    doc
      .font('Helvetica')
      .fillColor('#64748B')
      .text(`Generated: ${fmtDate(payload.generatedAt)}`, badgeX, metaY, {
        width: badgeW,
        align: 'right',
      });
    metaY += 10;

    const headerBottom = Math.max(doc.y + 6, metaY + 2, 92);
    doc.moveTo(left, headerBottom).lineTo(right, headerBottom).strokeColor('#CBD5E1').lineWidth(1).stroke();
    doc.y = headerBottom + 9;

    if (payload.invoice?.status === 'CANCELLED') {
      doc.rect(left, doc.y, totalW, 24).fillAndStroke('#FEE2E2', '#DC2626');
      doc
        .fillColor('#991B1B')
        .fontSize(9.5)
        .font('Helvetica-Bold')
        .text(`CANCELLED INVOICE — ${payload.invoice.cancelReason || 'Cancelled'}`, left, doc.y + 7, {
          width: totalW,
          align: 'center',
        });
      doc.y += 34;
    }

    // Helper for 2-column or full-width Info Cards
    const drawCardLines = (
      x: number,
      y: number,
      w: number,
      h: number,
      title: string,
      lines: Array<[string, string]>,
    ) => {
      doc.rect(x, y, w, h).fillAndStroke('#FFFFFF', '#CBD5E1');
      doc.rect(x, y, w, 17).fill('#F1F5F9');
      doc.fillColor('#334155').fontSize(7.5).font('Helvetica-Bold').text(title, x + 8, y + 5, { width: w - 16 });
      let cy = y + 21;
      for (const [k, v] of lines) {
        doc.fontSize(8).font('Helvetica-Bold').fillColor('#334155').text(`${k}: `, x + 8, cy, {
          width: w - 16,
          continued: true,
        });
        doc.font('Helvetica').fillColor('#0F172A').text(v || '—');
        cy = doc.y + 1.5;
      }
    };

    const measureCardHeight = (w: number, lines: Array<[string, string]>) => {
      let h = 23;
      for (const [k, v] of lines) {
        h += doc.fontSize(8).font('Helvetica').heightOfString(`${k}: ${v || '—'}`, { width: w - 16 }) + 1.5;
      }
      return Math.max(h + 4, 42);
    };

    // Customer & Job/Invoice 2-Column Info Cards
    if (payload.customer || payload.booking || payload.invoice) {
      const custLines: Array<[string, string]> = payload.customer
        ? [
            ['Name', `${payload.customer.name} (${payload.customer.code})`],
            ['Mobile', `${payload.customer.phone || '—'}${payload.customer.email ? ` | ${payload.customer.email}` : ''}`],
            ['GSTIN', payload.customer.gstin || 'Unregistered'],
            ['Address', payload.booking?.serviceAddress || payload.customer.address || payload.customer.city || '—'],
          ]
        : [];

      const jobLines: Array<[string, string]> = [];
      if (payload.invoice) {
        jobLines.push(['Invoice #', `${payload.invoice.invoiceNumber} (${payload.invoice.status})`]);
        jobLines.push(['SAC / HSN', payload.invoice.sacCode || '9954']);
      }
      if (payload.booking) {
        jobLines.push(['Category', `${payload.booking.serviceCategory || payload.booking.serviceItem?.category || 'GENERAL_HANDYMAN'}`]);
        jobLines.push(['Service', payload.booking.title || '—']);
        jobLines.push(['Schedule', `${fmtDate(payload.booking.scheduledAt)} | Priority: ${payload.booking.priority}`]);
      }

      const halfW = 254;
      const cardW = custLines.length && jobLines.length ? halfW : totalW;
      const cardH = Math.max(
        custLines.length ? measureCardHeight(cardW, custLines) : 0,
        jobLines.length ? measureCardHeight(cardW, jobLines) : 0,
      );
      ensureSpace(cardH + 10);
      const cardY = doc.y;
      if (custLines.length && jobLines.length) {
        drawCardLines(left, cardY, halfW, cardH, 'BILL TO / CUSTOMER INFORMATION', custLines);
        drawCardLines(left + halfW + 15, cardY, halfW, cardH, payload.booking ? 'JOB & SERVICE DETAILS' : 'INVOICE DETAILS', jobLines);
      } else if (custLines.length) {
        drawCardLines(left, cardY, totalW, cardH, 'BILL TO / CUSTOMER INFORMATION', custLines);
      } else if (jobLines.length) {
        drawCardLines(left, cardY, totalW, cardH, 'JOB & INVOICE DETAILS', jobLines);
      }
      doc.y = cardY + cardH + 9;
    }

    // Technician & Work Details Card (when booking or technician present)
    if (payload.booking || payload.technician) {
      const workLines: Array<[string, string]> = [];
      if (payload.technician) {
        workLines.push([
          'Technician',
          `${payload.technician.fullName} (${payload.technician.code}) • ${payload.technician.specialty}${payload.technician.phone ? ` • Ph: ${payload.technician.phone}` : ''}`,
        ]);
      }
      if (payload.booking?.customerComplaint) workLines.push(['Complaint', payload.booking.customerComplaint]);
      if (payload.booking?.inspectionFindings) workLines.push(['Inspection', payload.booking.inspectionFindings]);
      if (payload.booking?.workPerformed) workLines.push(['Work Done', payload.booking.workPerformed]);
      if (payload.booking?.additionalWorkApproved) {
        workLines.push(['Additional Work', payload.booking.additionalWorkApproved]);
      }
      if (payload.booking) {
        workLines.push([
          'Completion',
          `${fmtDate(payload.booking.completedAt)} | Admin Approval: ${payload.booking.adminApproved ? 'YES' : 'PENDING'}`,
        ]);
      }
      if (workLines.length) {
        const wH = measureCardHeight(totalW, workLines);
        ensureSpace(wH + 10);
        const wy = doc.y;
        drawCardLines(left, wy, totalW, wH, 'WORK, INSPECTION & TECHNICIAN SUMMARY', workLines);
        doc.y = wy + wH + 9;
      }
    }

    // Reusable Table Drawer
    const drawStyledTable = (
      title: string,
      headers: Array<{ label: string; w: number; align?: 'left' | 'right' }>,
      rows: Array<{ cells: string[]; bold?: boolean; highlight?: boolean }>,
    ) => {
      ensureSpace(46);
      doc.fillColor('#0F172A').fontSize(8.5).font('Helvetica-Bold').text(title, left, doc.y);
      doc.y += 4;

      const drawHdr = () => {
        const hy = doc.y;
        doc.rect(left, hy, totalW, 19).fill('#0F172A');
        doc.fillColor('#FFFFFF').fontSize(7.5).font('Helvetica-Bold');
        let cx = left + 8;
        headers.forEach((h) => {
          doc.text(h.label, cx, hy + 6, { width: h.w - 10, align: h.align || 'left' });
          cx += h.w;
        });
        doc.y = hy + 19;
      };

      drawHdr();

      rows.forEach((r, idx) => {
        let rowH = 18;
        headers.forEach((h, ci) => {
          const ch = doc.fontSize(8).font(r.bold ? 'Helvetica-Bold' : 'Helvetica').heightOfString(r.cells[ci] || '—', {
            width: h.w - 10,
          });
          rowH = Math.max(rowH, ch + 8);
        });
        if (doc.y + rowH > 780) {
          doc.addPage();
          doc.y = 32;
          drawHdr();
        }
        const ry = doc.y;
        const bg = r.highlight ? '#FEF3C7' : idx % 2 === 1 ? '#F8FAFC' : '#FFFFFF';
        const border = r.highlight ? '#D97706' : '#E2E8F0';
        doc.rect(left, ry, totalW, rowH).fillAndStroke(bg, border);
        doc.fillColor('#0F172A').fontSize(8).font(r.bold ? 'Helvetica-Bold' : 'Helvetica');
        let cx = left + 8;
        headers.forEach((h, ci) => {
          doc.text(r.cells[ci] || '—', cx, ry + 5, { width: h.w - 10, align: h.align || 'left' });
          cx += h.w;
        });
        doc.y = ry + rowH;
      });
      doc.y += 8;
    };

    // Quotation Table
    if (payload.quotation) {
      const qRows: Array<{ cells: string[]; bold?: boolean; highlight?: boolean }> = [];
      if (Array.isArray(payload.quotation.items) && payload.quotation.items.length > 0) {
        for (const it of payload.quotation.items) {
          qRows.push({
            cells: [
              it.description || 'Service Item',
              it.hsnSac || '9954',
              String(it.qty ?? 1),
              fmtInr(it.unitPrice),
              fmtInr(it.total),
            ],
          });
        }
      }
      qRows.push({
        cells: [
          `Estimate ${payload.quotation.quotationNumber} (${payload.quotation.status})`,
          '',
          '',
          'Total Estimate',
          fmtInr(payload.quotation.totalAmount),
        ],
        bold: true,
        highlight: true,
      });
      drawStyledTable(
        `QUOTATION / ESTIMATE SUMMARY (${payload.quotation.quotationNumber})`,
        [
          { label: 'Description', w: 233 },
          { label: 'SAC/HSN', w: 65 },
          { label: 'Qty', w: 50, align: 'right' },
          { label: 'Unit Price', w: 85, align: 'right' },
          { label: 'Amount', w: 90, align: 'right' },
        ],
        qRows,
      );
    }

    // Materials & Spare Parts Table
    if (payload.booking?.materialsUsed?.length) {
      drawStyledTable(
        'MATERIALS & SPARE PARTS USED',
        [
          { label: 'Material (SKU)', w: 233 },
          { label: 'HSN', w: 65 },
          { label: 'Qty', w: 70, align: 'right' },
          { label: 'Rate', w: 75, align: 'right' },
          { label: 'Total', w: 80, align: 'right' },
        ],
        payload.booking.materialsUsed.map((m: any) => ({
          cells: [
            `${m.material.name} (${m.material.sku})`,
            m.material.hsnCode || '—',
            `${m.quantity} ${m.material.uom}`,
            fmtInr(m.unitCost),
            fmtInr(m.totalCost),
          ],
        })),
      );
    }

    // Financial & GST Summary Table + Highlighted Total Cards
    if (payload.invoice || payload.financial) {
      const fRows: Array<{ cells: string[]; bold?: boolean; highlight?: boolean }> = [];
      if (payload.financial) {
        if (Number(payload.financial.visitingCharge) > 0) {
          fRows.push({ cells: ['Visiting / Inspection Charges', fmtInr(payload.financial.visitingCharge)] });
        }
        if (Number(payload.financial.labourCharge) > 0) {
          fRows.push({ cells: ['Labour / Service Charges', fmtInr(payload.financial.labourCharge)] });
        }
        if (Number(payload.financial.materialCharge) > 0) {
          fRows.push({ cells: ['Materials & Spare Parts Charges', fmtInr(payload.financial.materialCharge)] });
        }
        if (Number(payload.financial.transportCharge) + Number(payload.financial.additionalCharge) > 0) {
          fRows.push({
            cells: [
              'Transportation & Additional Charges',
              fmtInr(Number(payload.financial.transportCharge) + Number(payload.financial.additionalCharge)),
            ],
          });
        }
        if (Number(payload.financial.discountAmount) > 0) {
          fRows.push({ cells: ['Discount', `-${fmtInr(payload.financial.discountAmount)}`] });
        }
      }

      if (payload.invoice) {
        fRows.push({ cells: ['Taxable Subtotal', fmtInr(payload.invoice.subtotal)], bold: true });
        if (Number(payload.invoice.cgstAmount) > 0 || Number(payload.invoice.sgstAmount) > 0) {
          fRows.push({ cells: ['CGST', fmtInr(payload.invoice.cgstAmount)] });
          fRows.push({ cells: ['SGST', fmtInr(payload.invoice.sgstAmount)] });
        }
        if (Number(payload.invoice.igstAmount) > 0) {
          fRows.push({ cells: ['IGST', fmtInr(payload.invoice.igstAmount)] });
        }
      } else if (payload.financial) {
        fRows.push({ cells: ['Taxable Amount', fmtInr(payload.financial.taxableAmount)], bold: true });
        fRows.push({ cells: ['Total GST', fmtInr(payload.financial.gstTotal)] });
      }

      drawStyledTable(
        payload.invoice
          ? `GST INVOICE BREAKDOWN (SAC/HSN: ${payload.invoice.sacCode || '9954'})`
          : 'FINANCIAL & GST SUMMARY',
        [
          { label: 'Description', w: 383 },
          { label: 'Amount (INR)', w: 140, align: 'right' },
        ],
        fRows,
      );

      // Amount in Words + Highlighted Grand Total Card
      const totalVal = payload.invoice ? Number(payload.invoice.totalAmount) : Number(payload.financial.totalAmount);
      const paidVal = payload.invoice ? Number(payload.invoice.paidAmount) : Number(payload.financial.amountPaid);
      const balVal = Math.max(0, totalVal - paidVal);
      const wordsStr = amountInWordsINR(totalVal);
      const wordsBoxH = Math.max(52, doc.fontSize(8.5).font('Helvetica-Bold').heightOfString(wordsStr, { width: 284 }) + 24);
      ensureSpace(wordsBoxH + 12);
      const boxY = doc.y;

      doc.rect(left, boxY, 308, wordsBoxH).fillAndStroke('#F8FAFC', '#CBD5E1');
      doc.fillColor('#64748B').fontSize(7.5).font('Helvetica-Bold').text('AMOUNT IN WORDS', left + 10, boxY + 8);
      doc
        .fillColor('#0F172A')
        .fontSize(8.5)
        .font('Helvetica-Bold')
        .text(wordsStr, left + 10, boxY + 21, { width: 288 });

      const totX = left + 320;
      const totW = totalW - 320; // 203
      doc.rect(totX, boxY, totW, wordsBoxH).fillAndStroke('#FEF3C7', '#D97706');
      doc
        .fillColor('#92400E')
        .fontSize(7.5)
        .font('Helvetica-Bold')
        .text(payload.invoice ? `GRAND TOTAL (${payload.invoice.status})` : 'GRAND TOTAL', totX + 10, boxY + 7, {
          width: totW - 20,
          align: 'right',
        });
      doc
        .fillColor('#0F172A')
        .fontSize(13.5)
        .font('Helvetica-Bold')
        .text(fmtInr(totalVal), totX + 10, boxY + 18, { width: totW - 20, align: 'right' });
      doc
        .fillColor('#065F46')
        .fontSize(7.5)
        .font('Helvetica-Bold')
        .text(`Paid: ${fmtInr(paidVal)}  |  Bal: ${fmtInr(balVal)}`, totX + 10, boxY + 37, {
          width: totW - 20,
          align: 'right',
        });

      doc.y = boxY + wordsBoxH + 9;
    }

    // Payment Receipts Table (for Invoices & Payment Receipts)
    if (payload.invoice?.payments?.length) {
      drawStyledTable(
        'RECORDED PAYMENT RECEIPTS',
        [
          { label: 'Payment Date', w: 110 },
          { label: 'Payment Method', w: 120 },
          { label: 'Transaction / Ref #', w: 173 },
          { label: 'Amount Paid', w: 120, align: 'right' },
        ],
        payload.invoice.payments.map((p: any) => ({
          cells: [fmtDate(p.paymentDate), p.paymentMode, p.referenceNo || '—', fmtInr(p.amount)],
          bold: true,
        })),
      );
    }

    // AMC / Warranty / Technician Earnings
    if (payload.amc) {
      drawStyledTable(
        'AMC CONTRACT SUMMARY',
        [
          { label: 'Contract # & Title', w: 220 },
          { label: 'Validity & Status', w: 135 },
          { label: 'Visits', w: 65, align: 'right' },
          { label: 'Value', w: 95, align: 'right' },
        ],
        [
          {
            cells: [
              `${payload.amc.contractNumber} — ${payload.amc.title}`,
              `${fmtDate(payload.amc.startDate)} to ${fmtDate(payload.amc.endDate)} (${payload.amc.status})`,
              `${payload.amc.usedVisits}/${payload.amc.includedVisits}`,
              fmtInr(payload.amc.contractValue),
            ],
            bold: true,
          },
        ],
      );
    }

    if (payload.warranty) {
      drawStyledTable(
        'WARRANTY CERTIFICATE DETAILS',
        [
          { label: 'Warranty # & Type', w: 145 },
          { label: 'Covered Scope', w: 225 },
          { label: 'Validity & Status', w: 145 },
        ],
        [
          {
            cells: [
              `${payload.warranty.warrantyNumber} (${payload.warranty.warrantyType})`,
              payload.warranty.itemOrWorkDescription,
              `${fmtDate(payload.warranty.startDate)} to ${fmtDate(payload.warranty.endDate)} (${payload.warranty.status})`,
            ],
            bold: true,
          },
        ],
      );
    }

    if (payload.technicianEarningsList?.length) {
      drawStyledTable(
        'TECHNICIAN EARNINGS STATEMENT',
        [
          { label: 'Date', w: 80 },
          { label: 'Booking / Job', w: 205 },
          { label: 'Job Value', w: 80, align: 'right' },
          { label: 'Earning', w: 80, align: 'right' },
          { label: 'Status', w: 70, align: 'right' },
        ],
        payload.technicianEarningsList.map((e: any) => ({
          cells: [
            fmtDate(e.earningDate),
            `${e.booking?.bookingNumber || ''} ${e.booking?.title || ''}`,
            fmtInr(e.grossJobAmount),
            fmtInr(e.earningAmount),
            e.status,
          ],
          bold: true,
        })),
      );
    }

    // Bank & UPI Payment Details Box
    if (payload.company.bankName || payload.company.upiId) {
      ensureSpace(46);
      const bankY = doc.y;
      doc.rect(left, bankY, totalW, 38).fillAndStroke('#F8FAFC', '#CBD5E1');
      doc
        .fillColor('#334155')
        .fontSize(8)
        .font('Helvetica-Bold')
        .text('BANK & UPI PAYMENT DETAILS', left + 10, bankY + 7);
      doc
        .fillColor('#0F172A')
        .fontSize(8.5)
        .font('Helvetica')
        .text(
          `Bank: ${payload.company.bankName || '—'}   |   A/C: ${payload.company.bankAccountNo || '—'}   |   IFSC: ${payload.company.bankIfsc || '—'}   |   UPI ID: ${payload.company.upiId || '—'}`,
          left + 10,
          bankY + 20,
          { width: totalW - 20 },
        );
      doc.y = bankY + 48;
    }

    // Clean 3-Column Signature Block (Never Wraps)
    ensureSpace(48);
    const sigY = Math.max(doc.y + 12, Math.min(735, doc.y + 16));
    const sigCols = [
      { x: left, w: 158, label: 'Customer Signature', align: 'center' as const },
      { x: left + 182, w: 158, label: 'Technician Signature', align: 'center' as const },
      { x: left + 364, w: 158, label: 'Authorized Signatory', align: 'center' as const },
    ];
    doc
      .fillColor('#0F172A')
      .fontSize(7.5)
      .font('Helvetica-Bold')
      .text(`For ${payload.company.name}`, sigCols[2].x, sigY, { width: sigCols[2].w, align: 'center' });
    sigCols.forEach((sc) => {
      doc.moveTo(sc.x, sigY + 26).lineTo(sc.x + sc.w, sigY + 26).strokeColor('#94A3B8').lineWidth(0.8).stroke();
      doc
        .fillColor('#475569')
        .fontSize(8)
        .font('Helvetica')
        .text(sc.label, sc.x, sigY + 30, { width: sc.w, align: sc.align });
    });

    const range = doc.bufferedPageRange();
    for (let i = range.start; i < range.start + range.count; i++) {
      doc.switchToPage(i);
      const prevBottom = doc.page.margins.bottom;
      doc.page.margins.bottom = 0;
      const footY = doc.page.height - 30;
      doc.moveTo(left, footY).lineTo(right, footY).strokeColor('#E2E8F0').lineWidth(0.8).stroke();
      doc
        .fontSize(7.5)
        .font('Helvetica')
        .fillColor('#64748B')
        .text(`${payload.company.name} — ${cleanTitle}`, left, footY + 6, { width: 350, lineBreak: false });
      doc.text(`Page ${i + 1} of ${range.count}`, right - 120, footY + 6, {
        width: 120,
        align: 'right',
        lineBreak: false,
      });
      doc.page.margins.bottom = prevBottom;
    }

    doc.end();
    const buffer = await done;
    const ref =
      payload.invoice?.invoiceNumber ||
      payload.booking?.bookingNumber ||
      payload.amc?.contractNumber ||
      payload.warranty?.warrantyNumber ||
      'document';
    return {
      filename: `${payload.documentType.toLowerCase()}-${ref}.pdf`,
      buffer,
    };
  }

  async listAccessLogs(companyId: string, entityId?: string) {
    return this.prisma.documentAccessLog.findMany({
      where: {
        companyId,
        ...(entityId ? { entityId } : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }
}
