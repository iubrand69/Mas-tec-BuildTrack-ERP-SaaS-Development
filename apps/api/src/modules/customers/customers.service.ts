import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { CustomerType } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../../common/audit/audit.service';

@Injectable()
export class CustomersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async listCustomers(companyId: string) {
    return this.prisma.customer.findMany({
      where: { companyId },
      include: {
        _count: {
          select: {
            projects: true,
            serviceBookings: true,
            amcContracts: true,
            warrantyRecords: true,
            serviceInvoices: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getCustomer360(companyId: string, customerId: string) {
    const customer = await this.prisma.customer.findFirst({
      where: { id: customerId, companyId },
      include: {
        projects: { orderBy: { createdAt: 'desc' } },
        serviceBookings: {
          include: {
            technician: { select: { id: true, fullName: true } },
            serviceItem: { select: { id: true, name: true } },
          },
          orderBy: { scheduledAt: 'desc' },
        },
        amcContracts: { orderBy: { createdAt: 'desc' } },
        warrantyRecords: { orderBy: { createdAt: 'desc' } },
        serviceInvoices: { orderBy: { invoiceDate: 'desc' } },
      },
    });
    if (!customer) {
      throw new NotFoundException('Customer not found in company');
    }
    return customer;
  }

  async createCustomer(
    companyId: string,
    actorUserId: string,
    dto: {
      code: string;
      name: string;
      customerType?: CustomerType;
      companyName?: string;
      contactPerson?: string;
      phone?: string;
      whatsappPhone?: string;
      email?: string;
      gstin?: string;
      pan?: string;
      stateCode?: string;
      address?: string;
      billingAddress?: string;
      siteAddress?: string;
      city?: string;
      pinCode?: string;
      country?: string;
      notes?: string;
      additionalContacts?: any[];
      additionalAddresses?: any[];
    },
  ) {
    const cleanCode = dto.code.trim().toUpperCase();
    const exists = await this.prisma.customer.findUnique({
      where: { companyId_code: { companyId, code: cleanCode } },
    });
    if (exists) {
      throw new ConflictException(`Customer code ${cleanCode} already exists`);
    }

    const customer = await this.prisma.customer.create({
      data: {
        companyId,
        code: cleanCode,
        name: dto.name.trim(),
        customerType: dto.customerType ?? CustomerType.RESIDENTIAL,
        companyName: dto.companyName?.trim() || null,
        contactPerson: dto.contactPerson?.trim() || null,
        phone: dto.phone?.trim() || null,
        whatsappPhone: dto.whatsappPhone?.trim() || null,
        email: dto.email?.trim() || null,
        gstin: dto.gstin?.trim().toUpperCase() || null,
        pan: dto.pan?.trim().toUpperCase() || null,
        stateCode: dto.stateCode?.trim() || '27',
        address: dto.address?.trim() || dto.billingAddress?.trim() || null,
        billingAddress: dto.billingAddress?.trim() || dto.address?.trim() || null,
        siteAddress: dto.siteAddress?.trim() || null,
        city: dto.city?.trim() || null,
        pinCode: dto.pinCode?.trim() || null,
        country: dto.country?.trim() || 'India',
        notes: dto.notes?.trim() || null,
        additionalContacts: (dto.additionalContacts ?? []) as any,
        additionalAddresses: (dto.additionalAddresses ?? []) as any,
      },
    });

    await this.audit.log({
      companyId,
      actorUserId,
      entityType: 'Customer',
      entityId: customer.id,
      action: 'CREATED',
      afterData: customer,
    });

    return customer;
  }

  async updateCustomer(
    companyId: string,
    actorUserId: string,
    id: string,
    dto: {
      name?: string;
      customerType?: CustomerType;
      companyName?: string;
      contactPerson?: string;
      phone?: string;
      whatsappPhone?: string;
      email?: string;
      gstin?: string;
      pan?: string;
      stateCode?: string;
      address?: string;
      billingAddress?: string;
      siteAddress?: string;
      city?: string;
      pinCode?: string;
      country?: string;
      notes?: string;
      additionalContacts?: any[];
      additionalAddresses?: any[];
    },
  ) {
    const before = await this.prisma.customer.findFirst({ where: { id, companyId } });
    if (!before) {
      throw new NotFoundException('Customer not found in company');
    }

    const updated = await this.prisma.customer.update({
      where: { id },
      data: {
        ...(dto.name ? { name: dto.name.trim() } : {}),
        ...(dto.customerType !== undefined ? { customerType: dto.customerType } : {}),
        ...(dto.companyName !== undefined ? { companyName: dto.companyName?.trim() || null } : {}),
        ...(dto.contactPerson !== undefined ? { contactPerson: dto.contactPerson?.trim() || null } : {}),
        ...(dto.phone !== undefined ? { phone: dto.phone?.trim() || null } : {}),
        ...(dto.whatsappPhone !== undefined ? { whatsappPhone: dto.whatsappPhone?.trim() || null } : {}),
        ...(dto.email !== undefined ? { email: dto.email?.trim() || null } : {}),
        ...(dto.gstin !== undefined ? { gstin: dto.gstin?.trim().toUpperCase() || null } : {}),
        ...(dto.pan !== undefined ? { pan: dto.pan?.trim().toUpperCase() || null } : {}),
        ...(dto.stateCode ? { stateCode: dto.stateCode.trim() } : {}),
        ...(dto.address !== undefined ? { address: dto.address?.trim() || null } : {}),
        ...(dto.billingAddress !== undefined ? { billingAddress: dto.billingAddress?.trim() || null } : {}),
        ...(dto.siteAddress !== undefined ? { siteAddress: dto.siteAddress?.trim() || null } : {}),
        ...(dto.city !== undefined ? { city: dto.city?.trim() || null } : {}),
        ...(dto.pinCode !== undefined ? { pinCode: dto.pinCode?.trim() || null } : {}),
        ...(dto.country !== undefined ? { country: dto.country?.trim() || 'India' } : {}),
        ...(dto.notes !== undefined ? { notes: dto.notes?.trim() || null } : {}),
        ...(dto.additionalContacts !== undefined
          ? { additionalContacts: dto.additionalContacts as any }
          : {}),
        ...(dto.additionalAddresses !== undefined
          ? { additionalAddresses: dto.additionalAddresses as any }
          : {}),
      },
    });

    await this.audit.log({
      companyId,
      actorUserId,
      entityType: 'Customer',
      entityId: updated.id,
      action: 'UPDATED',
      beforeData: before,
      afterData: updated,
    });

    return updated;
  }
}
