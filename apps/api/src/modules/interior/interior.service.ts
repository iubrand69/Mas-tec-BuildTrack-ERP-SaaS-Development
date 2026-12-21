import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  BusinessDivision,
  PurchaseRequisitionStatus,
  QuotationDocMode,
  QuotationPricingFormat,
  TaxMode,
} from '@prisma/client';
import {
  classifyInteriorBudgetGroup,
  INTERIOR_BUDGET_GROUPS,
  INTERIOR_PACKAGE_PRESETS,
  INTERIOR_PRICING_MODES,
  INTERIOR_PROJECT_TYPE_LABELS,
  INTERIOR_PROJECT_TYPES,
  INTERIOR_ROOM_CATEGORIES,
  INTERIOR_SELECTION_STATUSES,
  INTERIOR_UNITS,
  Permission,
  roundMoney,
  roundQty,
} from '@buildtrack/shared';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../../common/audit/audit.service';
import { AuthUser } from '../../common/decorators/current-user.decorator';

@Injectable()
export class InteriorService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  private hasBudgetAccess(user?: AuthUser): boolean {
    if (!user) return true;
    if (user.isSuperAdmin) return true;
    return (
      user.permissions?.includes(Permission.INTERIOR_BUDGET_READ) ||
      user.permissions?.includes(Permission.QUOTATIONS_COSTING_READ) ||
      false
    );
  }

  private isCustomerUser(user?: AuthUser): boolean {
    return Boolean(user && !user.isSuperAdmin && user.roleName === 'CUSTOMER');
  }

  private inferDefaultUnit(itemName: string, categoryCode: string): string {
    const n = itemName.toLowerCase();
    if (
      categoryCode === 'FLOORING_SURFACES' ||
      categoryCode === 'CEILING_WALL_DESIGN' ||
      n.includes('tile') ||
      n.includes('cladding') ||
      n.includes('panel') ||
      n.includes('wallpaper') ||
      n.includes('paint') ||
      n.includes('ceiling') ||
      n.includes('grass') ||
      n.includes('flooring') ||
      n.includes('countertop') ||
      n.includes('backsplash')
    ) {
      return 'Sq. Ft.';
    }
    if (n.includes('curtain') || n.includes('blind') || n.includes('skirting') || n.includes('railing') || n.includes('handrail') || n.includes('profile')) {
      return 'Rft.';
    }
    if (n.includes('hinge') || n.includes('channel') || n.includes('drawer') || n.includes('fixture') || n.includes('accessories')) {
      return 'Set';
    }
    if (n === 'modular kitchen') {
      return 'Lot';
    }
    return 'Nos.';
  }

  private async ensureDefaultCatalogData(companyId: string) {
    // 1. Ensure all 18 A-R categories exist
    const existingCats = await this.prisma.interiorCategory.findMany({
      where: { companyId },
      select: { id: true, code: true, name: true },
    });
    const catByCode = new Map(existingCats.map((c) => [c.code, c]));

    const missingCats = INTERIOR_ROOM_CATEGORIES.filter((c) => !catByCode.has(c.code));
    if (missingCats.length > 0) {
      await this.prisma.interiorCategory.createMany({
        data: missingCats.map((c) => ({
          companyId,
          code: c.code,
          name: `${c.letter}. ${c.name}`,
          budgetGroup: c.budgetGroup,
          description: c.items.join(', '),
          customFieldsSchema: [],
          isSystem: true,
          isActive: true,
          sortOrder: c.order,
        })),
        skipDuplicates: true,
      });
    }

    const allCats = await this.prisma.interiorCategory.findMany({
      where: { companyId },
      select: { id: true, code: true, name: true },
    });
    const allCatByCode = new Map(allCats.map((c) => [c.code, c]));

    // 2. Ensure all subcategories exist across A-R categories
    const subCount = await this.prisma.interiorSubcategory.count({ where: { companyId } });
    if (subCount < 200) {
      const subRows: Array<{
        companyId: string;
        categoryId: string;
        code: string;
        name: string;
        isActive: boolean;
        sortOrder: number;
      }> = [];
      for (const c of INTERIOR_ROOM_CATEGORIES) {
        const cat = allCatByCode.get(c.code);
        if (!cat) continue;
        c.items.forEach((itemName, idx) => {
          const subCode = itemName.toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_|_$/g, '');
          subRows.push({
            companyId,
            categoryId: cat.id,
            code: subCode,
            name: itemName,
            isActive: true,
            sortOrder: idx + 1,
          });
        });
      }
      if (subRows.length > 0) {
        await this.prisma.interiorSubcategory.createMany({
          data: subRows,
          skipDuplicates: true,
        });
      }
    }

    // 3. Ensure all 260 A-R interior catalog products are populated in InteriorProduct Master
    const seededProductCount = await this.prisma.interiorProduct.count({
      where: { companyId, sku: { startsWith: 'INT-' } },
    });
    if (seededProductCount < 200) {
      const allSubs = await this.prisma.interiorSubcategory.findMany({
        where: { companyId },
        select: { id: true, categoryId: true, code: true },
      });
      const subMap = new Map(allSubs.map((s) => [`${s.categoryId}:${s.code}`, s.id]));

      const productRows: Array<any> = [];
      for (const c of INTERIOR_ROOM_CATEGORIES) {
        const cat = allCatByCode.get(c.code);
        if (!cat) continue;
        c.items.forEach((itemName, idx) => {
          const subCode = itemName.toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_|_$/g, '');
          const sku = `INT-${c.letter}-${String(idx + 1).padStart(2, '0')}`;
          productRows.push({
            companyId,
            categoryId: cat.id,
            subcategoryId: subMap.get(`${cat.id}:${subCode}`) || null,
            sku,
            name: itemName,
            categoryName: `${c.letter}. ${c.name}`,
            subcategoryName: itemName,
            description: `${c.name} specification template: ${itemName}. Customize brand, model, dimensions, finish, and rate per project.`,
            defaultUnit: this.inferDefaultUnit(itemName, c.code),
            defaultRate: 0,
            pricingMode: 'SUPPLY_AND_INSTALL',
            customAttributes: {},
            isActive: true,
          });
        });
      }
      if (productRows.length > 0) {
        await this.prisma.interiorProduct.createMany({
          data: productRows,
          skipDuplicates: true,
        });
      }
    }
  }

  private async nextProjectCode(companyId: string): Promise<string> {
    const yr = new Date().getFullYear();
    const count = await this.prisma.interiorProject.count({ where: { companyId } });
    return `INT-${yr}-${String(count + 1).padStart(4, '0')}`;
  }

  private async nextProductSku(companyId: string): Promise<string> {
    const count = await this.prisma.interiorProduct.count({ where: { companyId } });
    return `IPRD-${String(count + 1).padStart(5, '0')}`;
  }

  async getMeta(companyId: string) {
    await this.ensureDefaultCatalogData(companyId);

    const [
      categories,
      projects,
      sites,
      customers,
      materials,
      constructionSchedules,
      quotations,
    ] = await Promise.all([
      this.prisma.interiorCategory.findMany({
        where: { companyId, isActive: true },
        include: {
          subcategories: { where: { isActive: true }, orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }] },
        },
        orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      }),
      this.prisma.project.findMany({
        where: { companyId },
        select: {
          id: true,
          code: true,
          name: true,
          projectCategory: true,
          status: true,
          customerId: true,
          clientName: true,
          customer: { select: { id: true, code: true, name: true } },
        },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.site.findMany({
        where: { companyId, isActive: true },
        select: { id: true, code: true, name: true, address: true, projectId: true },
        orderBy: { name: 'asc' },
      }),
      this.prisma.customer.findMany({
        where: { companyId, isActive: true },
        select: { id: true, code: true, name: true, companyName: true, phone: true, email: true, address: true, siteAddress: true },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.material.findMany({
        where: { companyId, isActive: true },
        select: { id: true, sku: true, name: true, category: true, uom: true, standardRate: true },
        orderBy: { name: 'asc' },
      }),
      this.prisma.clientMaterialSchedule.findMany({
        where: { companyId },
        select: { id: true, scheduleNumber: true, title: true, status: true, projectId: true },
        orderBy: { updatedAt: 'desc' },
      }),
      this.prisma.quotation.findMany({
        where: { companyId },
        select: { id: true, quotationNumber: true, projectName: true, status: true, grandTotal: true },
        orderBy: { createdAt: 'desc' },
        take: 50,
      }),
    ]);

    return {
      projectTypes: INTERIOR_PROJECT_TYPES.map((code) => ({
        code,
        label: INTERIOR_PROJECT_TYPE_LABELS[code],
      })),
      packagePresets: INTERIOR_PACKAGE_PRESETS,
      roomCategories: INTERIOR_ROOM_CATEGORIES,
      pricingModes: INTERIOR_PRICING_MODES,
      selectionStatuses: INTERIOR_SELECTION_STATUSES,
      units: INTERIOR_UNITS,
      budgetGroups: INTERIOR_BUDGET_GROUPS,
      categories,
      erpProjects: projects,
      erpSites: sites,
      customers,
      materials,
      constructionSchedules,
      quotations,
    };
  }

  async getDashboard(companyId: string) {
    const [projects, productCount, categoryCount] = await Promise.all([
      this.prisma.interiorProject.findMany({
        where: { companyId },
        include: {
          project: { select: { id: true, code: true, name: true } },
          site: { select: { id: true, code: true, name: true } },
          customer: { select: { id: true, code: true, name: true } },
          budget: true,
          _count: { select: { floors: true, rooms: true, selections: true, referenceImages: true } },
        },
        orderBy: { updatedAt: 'desc' },
      }),
      this.prisma.interiorProduct.count({ where: { companyId, isActive: true } }),
      this.prisma.interiorCategory.count({ where: { companyId, isActive: true } }),
    ]);

    const totalBudget = roundMoney(
      projects.reduce((s, p) => s + Number(p.budget?.finalEstimatedBudget || 0), 0),
    );
    const totalRooms = projects.reduce((s, p) => s + (p._count?.rooms || 0), 0);
    const totalSelections = projects.reduce((s, p) => s + (p._count?.selections || 0), 0);

    return {
      totalProjects: projects.length,
      totalRooms,
      totalSelections,
      catalogProductCount: productCount,
      categoryCount,
      totalEstimatedBudget: totalBudget,
      projects,
    };
  }

  // ==================== CATEGORIES & SUBCATEGORIES ====================

  async listCategories(companyId: string) {
    await this.ensureDefaultCatalogData(companyId);
    return this.prisma.interiorCategory.findMany({
      where: { companyId, isActive: true },
      include: {
        subcategories: { where: { isActive: true }, orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }] },
        _count: { select: { products: true, selections: true } },
      },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    });
  }

  async createCategory(
    companyId: string,
    actorUserId: string,
    dto: {
      code?: string;
      name: string;
      budgetGroup?: string;
      description?: string;
      customFieldsSchema?: Array<{ key: string; label: string; type?: string; options?: string[] }>;
      subcategories?: string[];
    },
  ) {
    const cleanName = dto.name?.trim();
    if (!cleanName) throw new BadRequestException('Category name is required');
    const code = (dto.code?.trim() || cleanName)
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, '_')
      .replace(/^_|_$/g, '');

    const cat = await this.prisma.interiorCategory.upsert({
      where: { companyId_code: { companyId, code } },
      update: {
        name: cleanName,
        budgetGroup: dto.budgetGroup?.trim() || classifyInteriorBudgetGroup(cleanName),
        description: dto.description?.trim() || null,
        customFieldsSchema: (dto.customFieldsSchema || []) as any,
        isActive: true,
      },
      create: {
        companyId,
        code,
        name: cleanName,
        budgetGroup: dto.budgetGroup?.trim() || classifyInteriorBudgetGroup(cleanName),
        description: dto.description?.trim() || null,
        customFieldsSchema: (dto.customFieldsSchema || []) as any,
        isSystem: false,
        sortOrder: 99,
      },
      include: { subcategories: true },
    });

    if (dto.subcategories?.length) {
      for (const [idx, sub] of dto.subcategories.entries()) {
        const subName = sub.trim();
        if (!subName) continue;
        const subCode = subName.toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_|_$/g, '');
        await this.prisma.interiorSubcategory.upsert({
          where: { categoryId_code: { categoryId: cat.id, code: subCode } },
          update: { name: subName, isActive: true },
          create: {
            companyId,
            categoryId: cat.id,
            code: subCode,
            name: subName,
            sortOrder: idx + 1,
          },
        });
      }
    }

    await this.audit.log({
      companyId,
      actorUserId,
      entityType: 'InteriorCategory',
      entityId: cat.id,
      action: 'UPSERTED',
      afterData: { code: cat.code, name: cat.name },
    });

    return this.prisma.interiorCategory.findUnique({
      where: { id: cat.id },
      include: { subcategories: true },
    });
  }

  async updateCategory(
    companyId: string,
    actorUserId: string,
    id: string,
    dto: {
      name?: string;
      budgetGroup?: string;
      description?: string;
      customFieldsSchema?: Array<{ key: string; label: string; type?: string; options?: string[] }>;
      isActive?: boolean;
    },
  ) {
    const existing = await this.prisma.interiorCategory.findFirst({
      where: { id, companyId },
    });
    if (!existing) throw new NotFoundException('Interior category not found');

    const updated = await this.prisma.interiorCategory.update({
      where: { id: existing.id },
      data: {
        ...(dto.name ? { name: dto.name.trim() } : {}),
        ...(dto.budgetGroup !== undefined ? { budgetGroup: dto.budgetGroup.trim() } : {}),
        ...(dto.description !== undefined ? { description: dto.description?.trim() || null } : {}),
        ...(dto.customFieldsSchema !== undefined
          ? { customFieldsSchema: dto.customFieldsSchema as any }
          : {}),
        ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
      },
      include: { subcategories: true },
    });

    await this.audit.log({
      companyId,
      actorUserId,
      entityType: 'InteriorCategory',
      entityId: id,
      action: 'UPDATED',
      afterData: { name: updated.name },
    });

    return updated;
  }

  async addSubcategory(
    companyId: string,
    categoryId: string,
    dto: { name: string },
  ) {
    const cat = await this.prisma.interiorCategory.findFirst({
      where: { id: categoryId, companyId },
    });
    if (!cat) throw new NotFoundException('Interior category not found');
    const subName = dto.name?.trim();
    if (!subName) throw new BadRequestException('Subcategory name is required');
    const code = subName.toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_|_$/g, '');

    return this.prisma.interiorSubcategory.upsert({
      where: { categoryId_code: { categoryId: cat.id, code } },
      update: { name: subName, isActive: true },
      create: {
        companyId,
        categoryId: cat.id,
        code,
        name: subName,
      },
    });
  }

  // ==================== REUSABLE PRODUCT CATALOGUE MASTER ====================

  async listProducts(
    companyId: string,
    filters?: {
      search?: string;
      categoryName?: string;
      brand?: string;
      materialType?: string;
      colour?: string;
      includeInactive?: boolean;
    },
  ) {
    await this.ensureDefaultCatalogData(companyId);
    const search = filters?.search?.trim();
    return this.prisma.interiorProduct.findMany({
      where: {
        companyId,
        ...(filters?.includeInactive ? {} : { isActive: true }),
        ...(filters?.categoryName ? { categoryName: { contains: filters.categoryName.trim(), mode: 'insensitive' } } : {}),
        ...(filters?.brand ? { brand: { contains: filters.brand.trim(), mode: 'insensitive' } } : {}),
        ...(filters?.materialType ? { materialType: { contains: filters.materialType.trim(), mode: 'insensitive' } } : {}),
        ...(filters?.colour ? { colour: { contains: filters.colour.trim(), mode: 'insensitive' } } : {}),
        ...(search
          ? {
              OR: [
                { name: { contains: search, mode: 'insensitive' } },
                { brand: { contains: search, mode: 'insensitive' } },
                { modelNumber: { contains: search, mode: 'insensitive' } },
                { sku: { contains: search, mode: 'insensitive' } },
                { categoryName: { contains: search, mode: 'insensitive' } },
                { materialType: { contains: search, mode: 'insensitive' } },
                { colour: { contains: search, mode: 'insensitive' } },
                { finish: { contains: search, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      include: {
        images: { orderBy: { sortOrder: 'asc' } },
        specifications: { orderBy: { sortOrder: 'asc' } },
        category: { select: { id: true, code: true, name: true, budgetGroup: true } },
        material: { select: { id: true, sku: true, name: true, uom: true } },
      },
      orderBy: [{ updatedAt: 'desc' }, { name: 'asc' }],
    });
  }

  async createProduct(companyId: string, actorUserId: string, dto: Record<string, any>) {
    const name = dto.name?.trim();
    const categoryName = dto.categoryName?.trim();
    if (!name || !categoryName) {
      throw new BadRequestException('Product name and category are required');
    }

    const sku = dto.sku?.trim() || (await this.nextProductSku(companyId));
    const galleryImages: Array<{ imageUrl: string; caption?: string }> = Array.isArray(dto.galleryImages)
      ? dto.galleryImages.filter((i: any) => i && typeof i.imageUrl === 'string' && i.imageUrl.trim())
      : [];
    const specs: Array<{ specKey: string; specValue: string; unit?: string }> = Array.isArray(dto.specifications)
      ? dto.specifications.filter((s: any) => s && s.specKey && s.specValue)
      : [];

    const created = await this.prisma.interiorProduct.create({
      data: {
        companyId,
        categoryId: dto.categoryId || null,
        subcategoryId: dto.subcategoryId || null,
        materialId: dto.materialId || null,
        sku,
        name,
        categoryName,
        subcategoryName: dto.subcategoryName?.trim() || null,
        brand: dto.brand?.trim() || null,
        manufacturer: dto.manufacturer?.trim() || null,
        modelNumber: dto.modelNumber?.trim() || null,
        description: dto.description?.trim() || null,
        materialType: dto.materialType?.trim() || null,
        materialGrade: dto.materialGrade?.trim() || null,
        dimensions: dto.dimensions?.trim() || null,
        thickness: dto.thickness?.trim() || null,
        colour: dto.colour?.trim() || null,
        finish: dto.finish?.trim() || null,
        texture: dto.texture?.trim() || null,
        designPattern: dto.designPattern?.trim() || null,
        technicalSpecs: dto.technicalSpecs?.trim() || null,
        installationMethod: dto.installationMethod?.trim() || null,
        warranty: dto.warranty?.trim() || null,
        manufacturerUrl: dto.manufacturerUrl?.trim() || null,
        productUrl: dto.productUrl?.trim() || null,
        datasheetUrl: dto.datasheetUrl?.trim() || null,
        primaryImageUrl: dto.primaryImageUrl?.trim() || galleryImages[0]?.imageUrl || null,
        defaultUnit: dto.defaultUnit?.trim() || 'Nos.',
        defaultRate: Number(dto.defaultRate || 0),
        pricingMode: dto.pricingMode || 'SUPPLY_AND_INSTALL',
        customAttributes: (dto.customAttributes || {}) as any,
        images: galleryImages.length
          ? {
              create: galleryImages.map((img, idx) => ({
                imageUrl: img.imageUrl.trim(),
                caption: img.caption?.trim() || null,
                sortOrder: idx,
              })),
            }
          : undefined,
        specifications: specs.length
          ? {
              create: specs.map((sp, idx) => ({
                specKey: sp.specKey.trim(),
                specValue: sp.specValue.trim(),
                unit: sp.unit?.trim() || null,
                sortOrder: idx,
              })),
            }
          : undefined,
      },
      include: {
        images: { orderBy: { sortOrder: 'asc' } },
        specifications: { orderBy: { sortOrder: 'asc' } },
        category: true,
      },
    });

    await this.audit.log({
      companyId,
      actorUserId,
      entityType: 'InteriorProduct',
      entityId: created.id,
      action: 'CREATED',
      afterData: { sku: created.sku, name: created.name, brand: created.brand },
    });

    return created;
  }

  async updateProduct(companyId: string, actorUserId: string, id: string, dto: Record<string, any>) {
    const existing = await this.prisma.interiorProduct.findFirst({
      where: { id, companyId },
    });
    if (!existing) throw new NotFoundException('Interior product not found');

    const updated = await this.prisma.$transaction(async (tx) => {
      if (Array.isArray(dto.galleryImages)) {
        await tx.interiorProductImage.deleteMany({ where: { productId: existing.id } });
        const imgs = dto.galleryImages.filter((i: any) => i && typeof i.imageUrl === 'string' && i.imageUrl.trim());
        if (imgs.length) {
          await tx.interiorProductImage.createMany({
            data: imgs.map((img: any, idx: number) => ({
              productId: existing.id,
              imageUrl: img.imageUrl.trim(),
              caption: img.caption?.trim() || null,
              sortOrder: idx,
            })),
          });
        }
      }
      if (Array.isArray(dto.specifications)) {
        await tx.interiorProductSpecification.deleteMany({ where: { productId: existing.id } });
        const specs = dto.specifications.filter((s: any) => s && s.specKey && s.specValue);
        if (specs.length) {
          await tx.interiorProductSpecification.createMany({
            data: specs.map((sp: any, idx: number) => ({
              productId: existing.id,
              specKey: sp.specKey.trim(),
              specValue: sp.specValue.trim(),
              unit: sp.unit?.trim() || null,
              sortOrder: idx,
            })),
          });
        }
      }

      return tx.interiorProduct.update({
        where: { id: existing.id },
        data: {
          ...(dto.name ? { name: dto.name.trim() } : {}),
          ...(dto.categoryName ? { categoryName: dto.categoryName.trim() } : {}),
          ...(dto.categoryId !== undefined ? { categoryId: dto.categoryId || null } : {}),
          ...(dto.subcategoryId !== undefined ? { subcategoryId: dto.subcategoryId || null } : {}),
          ...(dto.subcategoryName !== undefined ? { subcategoryName: dto.subcategoryName?.trim() || null } : {}),
          ...(dto.materialId !== undefined ? { materialId: dto.materialId || null } : {}),
          ...(dto.brand !== undefined ? { brand: dto.brand?.trim() || null } : {}),
          ...(dto.manufacturer !== undefined ? { manufacturer: dto.manufacturer?.trim() || null } : {}),
          ...(dto.modelNumber !== undefined ? { modelNumber: dto.modelNumber?.trim() || null } : {}),
          ...(dto.description !== undefined ? { description: dto.description?.trim() || null } : {}),
          ...(dto.materialType !== undefined ? { materialType: dto.materialType?.trim() || null } : {}),
          ...(dto.materialGrade !== undefined ? { materialGrade: dto.materialGrade?.trim() || null } : {}),
          ...(dto.dimensions !== undefined ? { dimensions: dto.dimensions?.trim() || null } : {}),
          ...(dto.thickness !== undefined ? { thickness: dto.thickness?.trim() || null } : {}),
          ...(dto.colour !== undefined ? { colour: dto.colour?.trim() || null } : {}),
          ...(dto.finish !== undefined ? { finish: dto.finish?.trim() || null } : {}),
          ...(dto.texture !== undefined ? { texture: dto.texture?.trim() || null } : {}),
          ...(dto.designPattern !== undefined ? { designPattern: dto.designPattern?.trim() || null } : {}),
          ...(dto.technicalSpecs !== undefined ? { technicalSpecs: dto.technicalSpecs?.trim() || null } : {}),
          ...(dto.installationMethod !== undefined ? { installationMethod: dto.installationMethod?.trim() || null } : {}),
          ...(dto.warranty !== undefined ? { warranty: dto.warranty?.trim() || null } : {}),
          ...(dto.manufacturerUrl !== undefined ? { manufacturerUrl: dto.manufacturerUrl?.trim() || null } : {}),
          ...(dto.productUrl !== undefined ? { productUrl: dto.productUrl?.trim() || null } : {}),
          ...(dto.datasheetUrl !== undefined ? { datasheetUrl: dto.datasheetUrl?.trim() || null } : {}),
          ...(dto.primaryImageUrl !== undefined ? { primaryImageUrl: dto.primaryImageUrl?.trim() || null } : {}),
          ...(dto.defaultUnit ? { defaultUnit: dto.defaultUnit.trim() } : {}),
          ...(dto.defaultRate !== undefined ? { defaultRate: Number(dto.defaultRate || 0) } : {}),
          ...(dto.pricingMode ? { pricingMode: dto.pricingMode } : {}),
          ...(dto.customAttributes !== undefined ? { customAttributes: dto.customAttributes as any } : {}),
          ...(dto.isActive !== undefined ? { isActive: Boolean(dto.isActive) } : {}),
        },
        include: {
          images: { orderBy: { sortOrder: 'asc' } },
          specifications: { orderBy: { sortOrder: 'asc' } },
          category: true,
        },
      });
    });

    await this.audit.log({
      companyId,
      actorUserId,
      entityType: 'InteriorProduct',
      entityId: id,
      action: 'UPDATED',
      afterData: { name: updated.name, isActive: updated.isActive },
    });

    return updated;
  }

  // ==================== INTERIOR PROJECTS, FLOORS & ROOMS ====================

  async listProjects(companyId: string) {
    return this.prisma.interiorProject.findMany({
      where: { companyId },
      include: {
        project: { select: { id: true, code: true, name: true } },
        site: { select: { id: true, code: true, name: true } },
        customer: { select: { id: true, code: true, name: true, phone: true } },
        budget: true,
        _count: { select: { floors: true, rooms: true, selections: true } },
      },
      orderBy: { updatedAt: 'desc' },
    });
  }

  private sanitizeProjectForViewer(proj: any, user?: AuthUser) {
    const canSeeBudget = this.hasBudgetAccess(user);
    const isCustomer = this.isCustomerUser(user);
    const hideClientPrices = isCustomer && !proj.clientPriceVisible;

    const cleanSelections = (proj.selections || []).map((sel: any) => {
      const { internalCostRate, ...rest } = sel;
      if (hideClientPrices) {
        return {
          ...rest,
          estimatedRate: null,
          totalAmount: null,
        };
      }
      return canSeeBudget && !isCustomer ? { ...rest, internalCostRate } : rest;
    });

    return {
      ...proj,
      selections: cleanSelections,
      budget: hideClientPrices ? null : proj.budget,
    };
  }

  async getProject(companyId: string, id: string, user?: AuthUser) {
    const proj = await this.prisma.interiorProject.findFirst({
      where: { id, companyId },
      include: {
        company: { select: { id: true, name: true, address: true, city: true, phone: true, email: true, gstin: true, logoUrl: true } },
        project: {
          select: {
            id: true,
            code: true,
            name: true,
            clientName: true,
            customer: { select: { id: true, code: true, name: true } },
          },
        },
        site: { select: { id: true, code: true, name: true, address: true } },
        customer: { select: { id: true, code: true, name: true, companyName: true, phone: true, email: true, address: true, siteAddress: true } },
        floors: { orderBy: { levelOrder: 'asc' } },
        rooms: {
          include: {
            floor: { select: { id: true, name: true } },
            _count: { select: { selections: true, referenceImages: true } },
          },
          orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
        },
        selections: {
          include: {
            floor: { select: { id: true, name: true } },
            room: { select: { id: true, name: true, roomType: true } },
            product: { select: { id: true, sku: true, name: true } },
            material: { select: { id: true, sku: true, name: true, uom: true } },
            versions: { orderBy: { versionNumber: 'desc' }, take: 5 },
            approvals: { orderBy: { decidedAt: 'desc' }, take: 5 },
            installationRecords: true,
          },
          orderBy: [{ room: { sortOrder: 'asc' } }, { sortOrder: 'asc' }, { createdAt: 'asc' }],
        },
        approvals: { orderBy: { decidedAt: 'desc' }, take: 50 },
        referenceImages: { orderBy: { createdAt: 'desc' } },
        moodBoards: { orderBy: { updatedAt: 'desc' } },
        budget: true,
        quotationLinks: {
          include: {
            quotation: {
              select: {
                id: true,
                quotationNumber: true,
                status: true,
                grandTotal: true,
                createdAt: true,
                customer: { select: { id: true, name: true } },
              },
            },
          },
          orderBy: { createdAt: 'desc' },
        },
        installationRecords: { orderBy: { updatedAt: 'desc' } },
      },
    });

    if (!proj) throw new NotFoundException('Interior project not found');
    return this.sanitizeProjectForViewer(proj, user);
  }

  async createProject(companyId: string, actorUserId: string, dto: Record<string, any>) {
    await this.ensureDefaultCatalogData(companyId);

    const title = dto.title?.trim();
    if (!title) throw new BadRequestException('Project title is required');

    let resolvedCustomerName = dto.clientName?.trim() || null;
    let resolvedSiteAddress = dto.siteAddress?.trim() || null;
    if (dto.customerId) {
      const cust = await this.prisma.customer.findFirst({
        where: { id: dto.customerId, companyId },
      });
      if (!cust) throw new NotFoundException('Customer not found');
      if (!resolvedCustomerName) resolvedCustomerName = cust.name;
      if (!resolvedSiteAddress) resolvedSiteAddress = cust.siteAddress || cust.address || null;
    }

    const code = dto.code?.trim().toUpperCase() || (await this.nextProjectCode(companyId));
    const tier = dto.packageTier || 'STANDARD';
    const preset = INTERIOR_PACKAGE_PRESETS.find((p) => p.tier === tier) || INTERIOR_PACKAGE_PRESETS[1];

    const initialFloors: Array<{ name: string; levelOrder?: number }> =
      Array.isArray(dto.floors) && dto.floors.length
        ? dto.floors
        : [{ name: 'Ground Floor', levelOrder: 1 }];

    const created = await this.prisma.$transaction(async (tx) => {
      const proj = await tx.interiorProject.create({
        data: {
          companyId,
          code,
          title,
          projectType: dto.projectType || 'COMPLETE_RESIDENTIAL',
          packageTier: tier,
          packageConfig: (dto.packageConfig || {
            name: preset.name,
            specificationStandard: preset.specificationStandard,
            preferredGrades: preset.preferredGrades,
            includedCategoryCodes: preset.includedCategoryCodes,
            budgetRange: '',
            optionalUpgrades: [],
          }) as any,
          projectId: dto.projectId || null,
          siteId: dto.siteId || null,
          customerId: dto.customerId || null,
          clientName: resolvedCustomerName,
          siteAddress: resolvedSiteAddress,
          areaSqFt: Number(dto.areaSqFt || 0),
          status: dto.status || 'ACTIVE',
          clientPriceVisible: dto.clientPriceVisible !== undefined ? Boolean(dto.clientPriceVisible) : true,
          approvalPolicy: (dto.approvalPolicy || { requireReapprovalOnChange: true }) as any,
          taxRate: dto.taxRate !== undefined ? Number(dto.taxRate) : 18,
          discountType: dto.discountType || 'FIXED',
          discountValue: Number(dto.discountValue || 0),
          installationCost: Number(dto.installationCost || 0),
          transportCost: Number(dto.transportCost || 0),
          otherCharges: Number(dto.otherCharges || 0),
          termsAndConditions:
            dto.termsAndConditions?.trim() ||
            'All interior specifications, finishes, brands, and dimensions are subject to site verification before execution. Substitutions require client approval.',
          notes: dto.notes?.trim() || null,
          createdById: actorUserId,
        },
      });

      const createdFloors: any[] = [];
      for (const [idx, fl] of initialFloors.entries()) {
        const floor = await tx.interiorFloor.create({
          data: {
            companyId,
            interiorProjectId: proj.id,
            name: fl.name.trim(),
            levelOrder: fl.levelOrder ?? idx + 1,
          },
        });
        createdFloors.push(floor);
      }

      if (Array.isArray(dto.rooms) && dto.rooms.length) {
        for (const [idx, rm] of dto.rooms.entries()) {
          const targetFloor =
            createdFloors.find((f) => f.name === rm.floorName) || createdFloors[0];
          await tx.interiorRoom.create({
            data: {
              companyId,
              interiorProjectId: proj.id,
              floorId: targetFloor?.id || null,
              roomType: rm.roomType || 'LIVING_ROOM',
              name: rm.name.trim(),
              areaSqFt: Number(rm.areaSqFt || 0),
              dimensions: rm.dimensions?.trim() || null,
              notes: rm.notes?.trim() || null,
              sortOrder: idx + 1,
            },
          });
        }
      }

      await tx.interiorBudget.create({
        data: {
          companyId,
          interiorProjectId: proj.id,
        },
      });

      return proj;
    });

    await this.recalculateBudget(companyId, created.id);

    await this.audit.log({
      companyId,
      actorUserId,
      entityType: 'InteriorProject',
      entityId: created.id,
      action: 'CREATED',
      afterData: { code: created.code, title: created.title, projectType: created.projectType },
    });

    return this.getProject(companyId, created.id);
  }

  async updateProject(companyId: string, actorUserId: string, id: string, dto: Record<string, any>) {
    const existing = await this.prisma.interiorProject.findFirst({
      where: { id, companyId },
    });
    if (!existing) throw new NotFoundException('Interior project not found');

    let syncedClientName: string | undefined;
    if (dto.customerId) {
      const cust = await this.prisma.customer.findFirst({
        where: { id: dto.customerId, companyId },
      });
      if (!cust) throw new NotFoundException('Customer not found');
      syncedClientName = cust.name;
    }

    await this.prisma.interiorProject.update({
      where: { id: existing.id },
      data: {
        ...(dto.title ? { title: dto.title.trim() } : {}),
        ...(dto.projectType ? { projectType: dto.projectType } : {}),
        ...(dto.packageTier ? { packageTier: dto.packageTier } : {}),
        ...(dto.packageConfig !== undefined ? { packageConfig: dto.packageConfig as any } : {}),
        ...(dto.projectId !== undefined ? { projectId: dto.projectId || null } : {}),
        ...(dto.siteId !== undefined ? { siteId: dto.siteId || null } : {}),
        ...(dto.customerId !== undefined ? { customerId: dto.customerId || null } : {}),
        ...(dto.clientName !== undefined
          ? { clientName: dto.clientName?.trim() || syncedClientName || null }
          : syncedClientName
            ? { clientName: syncedClientName }
            : {}),
        ...(dto.siteAddress !== undefined ? { siteAddress: dto.siteAddress?.trim() || null } : {}),
        ...(dto.areaSqFt !== undefined ? { areaSqFt: Number(dto.areaSqFt || 0) } : {}),
        ...(dto.status ? { status: dto.status } : {}),
        ...(dto.clientPriceVisible !== undefined ? { clientPriceVisible: Boolean(dto.clientPriceVisible) } : {}),
        ...(dto.approvalPolicy !== undefined ? { approvalPolicy: dto.approvalPolicy as any } : {}),
        ...(dto.taxRate !== undefined ? { taxRate: Number(dto.taxRate || 0) } : {}),
        ...(dto.discountType ? { discountType: dto.discountType } : {}),
        ...(dto.discountValue !== undefined ? { discountValue: Number(dto.discountValue || 0) } : {}),
        ...(dto.installationCost !== undefined ? { installationCost: Number(dto.installationCost || 0) } : {}),
        ...(dto.transportCost !== undefined ? { transportCost: Number(dto.transportCost || 0) } : {}),
        ...(dto.otherCharges !== undefined ? { otherCharges: Number(dto.otherCharges || 0) } : {}),
        ...(dto.termsAndConditions !== undefined ? { termsAndConditions: dto.termsAndConditions?.trim() || null } : {}),
        ...(dto.notes !== undefined ? { notes: dto.notes?.trim() || null } : {}),
      },
    });

    await this.recalculateBudget(companyId, existing.id);

    await this.audit.log({
      companyId,
      actorUserId,
      entityType: 'InteriorProject',
      entityId: existing.id,
      action: 'UPDATED',
      afterData: { title: dto.title || existing.title },
    });

    return this.getProject(companyId, existing.id);
  }

  async addFloor(companyId: string, projectId: string, dto: { name: string; levelOrder?: number; notes?: string }) {
    const proj = await this.prisma.interiorProject.findFirst({ where: { id: projectId, companyId } });
    if (!proj) throw new NotFoundException('Interior project not found');
    const name = dto.name?.trim();
    if (!name) throw new BadRequestException('Floor name is required');
    const count = await this.prisma.interiorFloor.count({ where: { interiorProjectId: proj.id } });
    return this.prisma.interiorFloor.create({
      data: {
        companyId,
        interiorProjectId: proj.id,
        name,
        levelOrder: dto.levelOrder ?? count + 1,
        notes: dto.notes?.trim() || null,
      },
    });
  }

  async deleteFloor(companyId: string, floorId: string) {
    const floor = await this.prisma.interiorFloor.findFirst({ where: { id: floorId, companyId } });
    if (!floor) throw new NotFoundException('Floor not found');
    await this.prisma.interiorFloor.delete({ where: { id: floor.id } });
    return { deleted: true };
  }

  async addRoom(
    companyId: string,
    projectId: string,
    dto: {
      floorId?: string;
      roomType: string;
      name: string;
      areaSqFt?: number;
      dimensions?: string;
      referenceImageUrl?: string;
      notes?: string;
    },
  ) {
    const proj = await this.prisma.interiorProject.findFirst({ where: { id: projectId, companyId } });
    if (!proj) throw new NotFoundException('Interior project not found');
    const name = dto.name?.trim();
    if (!name) throw new BadRequestException('Room name is required');

    const count = await this.prisma.interiorRoom.count({ where: { interiorProjectId: proj.id } });
    const room = await this.prisma.interiorRoom.create({
      data: {
        companyId,
        interiorProjectId: proj.id,
        floorId: dto.floorId || null,
        roomType: dto.roomType || 'LIVING_ROOM',
        name,
        areaSqFt: Number(dto.areaSqFt || 0),
        dimensions: dto.dimensions?.trim() || null,
        referenceImageUrl: dto.referenceImageUrl?.trim() || null,
        notes: dto.notes?.trim() || null,
        sortOrder: count + 1,
      },
      include: { floor: { select: { id: true, name: true } } },
    });

    await this.recalculateBudget(companyId, proj.id);
    return room;
  }

  async updateRoom(companyId: string, roomId: string, dto: Record<string, any>) {
    const room = await this.prisma.interiorRoom.findFirst({ where: { id: roomId, companyId } });
    if (!room) throw new NotFoundException('Room not found');

    const updated = await this.prisma.interiorRoom.update({
      where: { id: room.id },
      data: {
        ...(dto.floorId !== undefined ? { floorId: dto.floorId || null } : {}),
        ...(dto.roomType ? { roomType: dto.roomType } : {}),
        ...(dto.name ? { name: dto.name.trim() } : {}),
        ...(dto.areaSqFt !== undefined ? { areaSqFt: Number(dto.areaSqFt || 0) } : {}),
        ...(dto.dimensions !== undefined ? { dimensions: dto.dimensions?.trim() || null } : {}),
        ...(dto.referenceImageUrl !== undefined ? { referenceImageUrl: dto.referenceImageUrl?.trim() || null } : {}),
        ...(dto.notes !== undefined ? { notes: dto.notes?.trim() || null } : {}),
      },
      include: { floor: { select: { id: true, name: true } } },
    });

    await this.recalculateBudget(companyId, room.interiorProjectId);
    return updated;
  }

  async deleteRoom(companyId: string, roomId: string) {
    const room = await this.prisma.interiorRoom.findFirst({ where: { id: roomId, companyId } });
    if (!room) throw new NotFoundException('Room not found');
    await this.prisma.interiorRoom.delete({ where: { id: room.id } });
    await this.recalculateBudget(companyId, room.interiorProjectId);
    return { deleted: true };
  }

  // ==================== ROOM-WISE PRODUCT SELECTIONS & BUDGET ====================

  async addSelection(companyId: string, actorUserId: string, projectId: string, dto: Record<string, any>) {
    const proj = await this.prisma.interiorProject.findFirst({ where: { id: projectId, companyId } });
    if (!proj) throw new NotFoundException('Interior project not found');

    const room = await this.prisma.interiorRoom.findFirst({
      where: { id: dto.roomId, interiorProjectId: proj.id, companyId },
    });
    if (!room) throw new NotFoundException('Room not found in this interior project');

    let catalogProduct: any = null;
    if (dto.productId) {
      catalogProduct = await this.prisma.interiorProduct.findFirst({
        where: { id: dto.productId, companyId },
        include: { images: { orderBy: { sortOrder: 'asc' } } },
      });
    }

    const productName = dto.productName?.trim() || catalogProduct?.name;
    const categoryName = dto.categoryName?.trim() || catalogProduct?.categoryName || room.roomType;
    if (!productName) throw new BadRequestException('Product name is required');

    const qty = roundQty(Number(dto.quantity ?? 1), 3);
    const rate = roundMoney(Number(dto.estimatedRate ?? catalogProduct?.defaultRate ?? 0));
    const totalAmount = roundMoney(qty * rate);
    const internalCostRate = roundMoney(Number(dto.internalCostRate ?? 0));
    const budgetGroup =
      dto.budgetGroup?.trim() ||
      classifyInteriorBudgetGroup(categoryName, dto.subcategoryName || catalogProduct?.subcategoryName);

    const existingCount = await this.prisma.interiorSelection.count({
      where: { interiorProjectId: proj.id, roomId: room.id },
    });

    const created = await this.prisma.$transaction(async (tx) => {
      const sel = await tx.interiorSelection.create({
        data: {
          companyId,
          interiorProjectId: proj.id,
          floorId: dto.floorId || room.floorId || null,
          roomId: room.id,
          categoryId: dto.categoryId || catalogProduct?.categoryId || null,
          productId: catalogProduct?.id || null,
          materialId: dto.materialId || catalogProduct?.materialId || null,
          productName,
          categoryName,
          subcategoryName: dto.subcategoryName?.trim() || catalogProduct?.subcategoryName || null,
          budgetGroup,
          brand: dto.brand?.trim() || catalogProduct?.brand || null,
          manufacturer: dto.manufacturer?.trim() || catalogProduct?.manufacturer || null,
          modelNumber: dto.modelNumber?.trim() || catalogProduct?.modelNumber || null,
          sku: dto.sku?.trim() || catalogProduct?.sku || null,
          primaryImageUrl: dto.primaryImageUrl?.trim() || catalogProduct?.primaryImageUrl || null,
          galleryImages: (dto.galleryImages || catalogProduct?.images?.map((i: any) => i.imageUrl) || []) as any,
          description: dto.description?.trim() || catalogProduct?.description || null,
          materialType: dto.materialType?.trim() || catalogProduct?.materialType || null,
          materialGrade: dto.materialGrade?.trim() || catalogProduct?.materialGrade || null,
          dimensions: dto.dimensions?.trim() || catalogProduct?.dimensions || null,
          thickness: dto.thickness?.trim() || catalogProduct?.thickness || null,
          colour: dto.colour?.trim() || catalogProduct?.colour || null,
          finish: dto.finish?.trim() || catalogProduct?.finish || null,
          texture: dto.texture?.trim() || catalogProduct?.texture || null,
          designPattern: dto.designPattern?.trim() || catalogProduct?.designPattern || null,
          technicalSpecs: dto.technicalSpecs?.trim() || catalogProduct?.technicalSpecs || null,
          installationMethod: dto.installationMethod?.trim() || catalogProduct?.installationMethod || null,
          warranty: dto.warranty?.trim() || catalogProduct?.warranty || null,
          manufacturerUrl: dto.manufacturerUrl?.trim() || catalogProduct?.manufacturerUrl || null,
          productUrl: dto.productUrl?.trim() || catalogProduct?.productUrl || null,
          datasheetUrl: dto.datasheetUrl?.trim() || catalogProduct?.datasheetUrl || null,
          customFields: (dto.customFields || catalogProduct?.customAttributes || {}) as any,
          pricingMode: dto.pricingMode || catalogProduct?.pricingMode || 'SUPPLY_AND_INSTALL',
          quantity: qty,
          unit: dto.unit?.trim() || catalogProduct?.defaultUnit || 'Nos.',
          estimatedRate: rate,
          totalAmount,
          internalCostRate,
          approvalStatus: dto.isAlternative ? 'ALTERNATIVE_SUGGESTED' : 'PENDING_APPROVAL',
          versionNumber: 1,
          isAlternative: Boolean(dto.isAlternative),
          parentSelectionId: dto.parentSelectionId || null,
          comparisonGroupKey: dto.comparisonGroupKey?.trim() || null,
          referenceImageId: dto.referenceImageId || null,
          remarks: dto.remarks?.trim() || null,
          sortOrder: existingCount + 1,
        },
      });

      await tx.interiorSelectionVersion.create({
        data: {
          selectionId: sel.id,
          versionNumber: 1,
          changeReason: 'Initial product selection',
          snapshot: sel as any,
          changedById: actorUserId,
        },
      });

      await tx.interiorInstallationRecord.create({
        data: {
          companyId,
          interiorProjectId: proj.id,
          selectionId: sel.id,
          roomId: room.id,
          status: 'PLANNED',
        },
      });

      return sel;
    });

    await this.recalculateBudget(companyId, proj.id);

    await this.audit.log({
      companyId,
      actorUserId,
      entityType: 'InteriorSelection',
      entityId: created.id,
      action: 'ADDED',
      afterData: { productName: created.productName, roomId: room.id, totalAmount },
    });

    return created;
  }

  async updateSelection(companyId: string, actorUserId: string, selectionId: string, dto: Record<string, any>) {
    const existing = await this.prisma.interiorSelection.findFirst({
      where: { id: selectionId, companyId },
      include: { interiorProject: true },
    });
    if (!existing) throw new NotFoundException('Interior selection not found');

    const nextQty = dto.quantity !== undefined ? roundQty(Number(dto.quantity), 3) : Number(existing.quantity);
    const nextRate = dto.estimatedRate !== undefined ? roundMoney(Number(dto.estimatedRate)) : Number(existing.estimatedRate);
    const nextTotal = roundMoney(nextQty * nextRate);

    const specChanged =
      (dto.productName !== undefined && dto.productName.trim() !== existing.productName) ||
      (dto.brand !== undefined && (dto.brand?.trim() || null) !== existing.brand) ||
      (dto.modelNumber !== undefined && (dto.modelNumber?.trim() || null) !== existing.modelNumber) ||
      (dto.materialType !== undefined && (dto.materialType?.trim() || null) !== existing.materialType) ||
      (dto.colour !== undefined && (dto.colour?.trim() || null) !== existing.colour) ||
      (dto.finish !== undefined && (dto.finish?.trim() || null) !== existing.finish) ||
      (dto.dimensions !== undefined && (dto.dimensions?.trim() || null) !== existing.dimensions) ||
      (dto.technicalSpecs !== undefined && (dto.technicalSpecs?.trim() || null) !== existing.technicalSpecs);

    const policy = (existing.interiorProject.approvalPolicy || {}) as Record<string, any>;
    const requireReapproval =
      existing.approvalStatus === 'APPROVED' &&
      specChanged &&
      policy.requireReapprovalOnChange !== false;

    const nextVersion = existing.versionNumber + 1;
    const nextStatus = requireReapproval
      ? 'PENDING_APPROVAL'
      : dto.approvalStatus || existing.approvalStatus;

    const updated = await this.prisma.$transaction(async (tx) => {
      const sel = await tx.interiorSelection.update({
        where: { id: existing.id },
        data: {
          ...(dto.roomId ? { roomId: dto.roomId } : {}),
          ...(dto.floorId !== undefined ? { floorId: dto.floorId || null } : {}),
          ...(dto.categoryId !== undefined ? { categoryId: dto.categoryId || null } : {}),
          ...(dto.materialId !== undefined ? { materialId: dto.materialId || null } : {}),
          ...(dto.productName ? { productName: dto.productName.trim() } : {}),
          ...(dto.categoryName ? { categoryName: dto.categoryName.trim() } : {}),
          ...(dto.subcategoryName !== undefined ? { subcategoryName: dto.subcategoryName?.trim() || null } : {}),
          ...(dto.budgetGroup ? { budgetGroup: dto.budgetGroup.trim() } : {}),
          ...(dto.brand !== undefined ? { brand: dto.brand?.trim() || null } : {}),
          ...(dto.manufacturer !== undefined ? { manufacturer: dto.manufacturer?.trim() || null } : {}),
          ...(dto.modelNumber !== undefined ? { modelNumber: dto.modelNumber?.trim() || null } : {}),
          ...(dto.sku !== undefined ? { sku: dto.sku?.trim() || null } : {}),
          ...(dto.primaryImageUrl !== undefined ? { primaryImageUrl: dto.primaryImageUrl?.trim() || null } : {}),
          ...(dto.galleryImages !== undefined ? { galleryImages: dto.galleryImages as any } : {}),
          ...(dto.description !== undefined ? { description: dto.description?.trim() || null } : {}),
          ...(dto.materialType !== undefined ? { materialType: dto.materialType?.trim() || null } : {}),
          ...(dto.materialGrade !== undefined ? { materialGrade: dto.materialGrade?.trim() || null } : {}),
          ...(dto.dimensions !== undefined ? { dimensions: dto.dimensions?.trim() || null } : {}),
          ...(dto.thickness !== undefined ? { thickness: dto.thickness?.trim() || null } : {}),
          ...(dto.colour !== undefined ? { colour: dto.colour?.trim() || null } : {}),
          ...(dto.finish !== undefined ? { finish: dto.finish?.trim() || null } : {}),
          ...(dto.texture !== undefined ? { texture: dto.texture?.trim() || null } : {}),
          ...(dto.designPattern !== undefined ? { designPattern: dto.designPattern?.trim() || null } : {}),
          ...(dto.technicalSpecs !== undefined ? { technicalSpecs: dto.technicalSpecs?.trim() || null } : {}),
          ...(dto.installationMethod !== undefined ? { installationMethod: dto.installationMethod?.trim() || null } : {}),
          ...(dto.warranty !== undefined ? { warranty: dto.warranty?.trim() || null } : {}),
          ...(dto.manufacturerUrl !== undefined ? { manufacturerUrl: dto.manufacturerUrl?.trim() || null } : {}),
          ...(dto.productUrl !== undefined ? { productUrl: dto.productUrl?.trim() || null } : {}),
          ...(dto.datasheetUrl !== undefined ? { datasheetUrl: dto.datasheetUrl?.trim() || null } : {}),
          ...(dto.customFields !== undefined ? { customFields: dto.customFields as any } : {}),
          ...(dto.pricingMode ? { pricingMode: dto.pricingMode } : {}),
          ...(dto.unit ? { unit: dto.unit.trim() } : {}),
          ...(dto.comparisonGroupKey !== undefined ? { comparisonGroupKey: dto.comparisonGroupKey?.trim() || null } : {}),
          ...(dto.referenceImageId !== undefined ? { referenceImageId: dto.referenceImageId || null } : {}),
          ...(dto.isAlternative !== undefined ? { isAlternative: Boolean(dto.isAlternative) } : {}),
          ...(dto.remarks !== undefined ? { remarks: dto.remarks?.trim() || null } : {}),
          quantity: nextQty,
          estimatedRate: nextRate,
          totalAmount: nextTotal,
          ...(dto.internalCostRate !== undefined ? { internalCostRate: roundMoney(Number(dto.internalCostRate || 0)) } : {}),
          versionNumber: nextVersion,
          approvalStatus: nextStatus,
        },
      });

      await tx.interiorSelectionVersion.create({
        data: {
          selectionId: sel.id,
          versionNumber: nextVersion,
          changeReason:
            dto.changeReason?.trim() ||
            (requireReapproval
              ? 'Specification substituted after approval — fresh approval required'
              : 'Product selection updated'),
          snapshot: sel as any,
          changedById: actorUserId,
        },
      });

      return sel;
    });

    await this.recalculateBudget(companyId, existing.interiorProjectId);

    await this.audit.log({
      companyId,
      actorUserId,
      entityType: 'InteriorSelection',
      entityId: existing.id,
      action: requireReapproval ? 'REAPPROVAL_TRIGGERED' : 'UPDATED',
      afterData: { versionNumber: nextVersion, approvalStatus: nextStatus },
    });

    return updated;
  }

  async deleteSelection(companyId: string, actorUserId: string, selectionId: string) {
    const existing = await this.prisma.interiorSelection.findFirst({
      where: { id: selectionId, companyId },
    });
    if (!existing) throw new NotFoundException('Selection not found');
    await this.prisma.interiorSelection.delete({ where: { id: existing.id } });
    await this.recalculateBudget(companyId, existing.interiorProjectId);

    await this.audit.log({
      companyId,
      actorUserId,
      entityType: 'InteriorSelection',
      entityId: selectionId,
      action: 'DELETED',
      beforeData: { productName: existing.productName },
    });

    return { deleted: true };
  }

  async recalculateBudget(companyId: string, interiorProjectId: string) {
    const [proj, rooms, selections] = await Promise.all([
      this.prisma.interiorProject.findFirst({ where: { id: interiorProjectId, companyId } }),
      this.prisma.interiorRoom.findMany({
        where: { interiorProjectId, companyId },
        include: { floor: { select: { name: true } } },
        orderBy: { sortOrder: 'asc' },
      }),
      this.prisma.interiorSelection.findMany({
        where: { interiorProjectId, companyId },
      }),
    ]);
    if (!proj) return null;

    const countable = selections.filter(
      (s) => !s.isAlternative && s.approvalStatus !== 'REJECTED' && s.approvalStatus !== 'REPLACED',
    );

    const productTotal = roundMoney(
      countable.reduce((sum, s) => sum + Number(s.totalAmount || 0), 0),
    );

    const categoryBreakdown: Record<string, number> = {};
    for (const grp of INTERIOR_BUDGET_GROUPS) categoryBreakdown[grp] = 0;

    const pricingModeBreakdown: Record<string, number> = {};
    for (const pm of INTERIOR_PRICING_MODES) pricingModeBreakdown[pm] = 0;

    for (const s of countable) {
      const grp = s.budgetGroup || classifyInteriorBudgetGroup(s.categoryName, s.subcategoryName);
      categoryBreakdown[grp] = roundMoney((categoryBreakdown[grp] || 0) + Number(s.totalAmount || 0));
      const pm = s.pricingMode || 'SUPPLY_AND_INSTALL';
      pricingModeBreakdown[pm] = roundMoney((pricingModeBreakdown[pm] || 0) + Number(s.totalAmount || 0));
    }

    const roomBreakdown = rooms.map((rm) => {
      const items = countable.filter((s) => s.roomId === rm.id);
      const roomTotal = roundMoney(items.reduce((sum, s) => sum + Number(s.totalAmount || 0), 0));
      return {
        roomId: rm.id,
        roomName: rm.name,
        floorName: rm.floor?.name || '-',
        roomType: rm.roomType,
        itemCount: items.length,
        roomTotal,
      };
    });

    const installationCost = roundMoney(Number(proj.installationCost || 0));
    const transportCost = roundMoney(Number(proj.transportCost || 0));
    const otherCharges = roundMoney(Number(proj.otherCharges || 0));
    const grossBeforeDiscount = roundMoney(productTotal + installationCost + transportCost + otherCharges);
    const discountAmount =
      proj.discountType === 'PERCENT'
        ? roundMoney((grossBeforeDiscount * Number(proj.discountValue || 0)) / 100)
        : roundMoney(Number(proj.discountValue || 0));
    const taxable = Math.max(0, roundMoney(grossBeforeDiscount - discountAmount));
    const taxAmount = roundMoney((taxable * Number(proj.taxRate || 0)) / 100);
    const finalEstimatedBudget = roundMoney(taxable + taxAmount);

    return this.prisma.interiorBudget.upsert({
      where: { interiorProjectId: proj.id },
      update: {
        productTotal,
        categoryBreakdown: { ...categoryBreakdown, pricingModes: pricingModeBreakdown } as any,
        roomBreakdown: roomBreakdown as any,
        installationCost,
        transportCost,
        otherCharges,
        discountAmount,
        taxAmount,
        finalEstimatedBudget,
      },
      create: {
        companyId,
        interiorProjectId: proj.id,
        productTotal,
        categoryBreakdown: { ...categoryBreakdown, pricingModes: pricingModeBreakdown } as any,
        roomBreakdown: roomBreakdown as any,
        installationCost,
        transportCost,
        otherCharges,
        discountAmount,
        taxAmount,
        finalEstimatedBudget,
      },
    });
  }

  // ==================== COMPARISON & SELECTION ====================

  async compareSelections(companyId: string, projectId: string, selectionIds: string[], user?: AuthUser) {
    if (!selectionIds.length) {
      throw new BadRequestException('Select at least 2 products to compare');
    }
    const items = await this.prisma.interiorSelection.findMany({
      where: { companyId, interiorProjectId: projectId, id: { in: selectionIds } },
      include: { room: { select: { name: true } } },
    });
    const proj = await this.prisma.interiorProject.findFirst({ where: { id: projectId, companyId } });
    const hidePrices = this.isCustomerUser(user) && !proj?.clientPriceVisible;

    return {
      projectId,
      items: items.map((i) => {
        const { internalCostRate, ...safe } = i;
        return hidePrices ? { ...safe, estimatedRate: null, totalAmount: null } : safe;
      }),
      rows: [
        { label: 'Product Name', key: 'productName' },
        { label: 'Room', key: 'roomName' },
        { label: 'Brand', key: 'brand' },
        { label: 'Manufacturer', key: 'manufacturer' },
        { label: 'Model Number', key: 'modelNumber' },
        { label: 'Material Type', key: 'materialType' },
        { label: 'Grade', key: 'materialGrade' },
        { label: 'Dimensions', key: 'dimensions' },
        { label: 'Thickness', key: 'thickness' },
        { label: 'Finish', key: 'finish' },
        { label: 'Colour', key: 'colour' },
        { label: 'Texture / Pattern', key: 'texture' },
        { label: 'Pricing Mode', key: 'pricingMode' },
        ...(hidePrices ? [] : [{ label: 'Unit Rate (INR)', key: 'estimatedRate' }, { label: 'Total Amount (INR)', key: 'totalAmount' }]),
        { label: 'Warranty', key: 'warranty' },
        { label: 'Approval Status', key: 'approvalStatus' },
      ],
    };
  }

  async chooseComparisonWinner(
    companyId: string,
    actorUserId: string,
    projectId: string,
    winnerId: string,
    loserIds: string[],
  ) {
    const winner = await this.prisma.interiorSelection.findFirst({
      where: { id: winnerId, interiorProjectId: projectId, companyId },
    });
    if (!winner) throw new NotFoundException('Selected winning product not found');

    await this.prisma.$transaction(async (tx) => {
      await tx.interiorSelection.update({
        where: { id: winner.id },
        data: { isAlternative: false, approvalStatus: 'PENDING_APPROVAL' },
      });
      if (loserIds.length) {
        await tx.interiorSelection.updateMany({
          where: { id: { in: loserIds.filter((id) => id !== winner.id) }, interiorProjectId: projectId, companyId },
          data: { isAlternative: true, parentSelectionId: winner.id, approvalStatus: 'REPLACED' },
        });
      }
    });

    await this.recalculateBudget(companyId, projectId);
    await this.audit.log({
      companyId,
      actorUserId,
      entityType: 'InteriorSelection',
      entityId: winner.id,
      action: 'COMPARISON_WINNER_CHOSEN',
      afterData: { winnerId, replacedIds: loserIds },
    });

    return this.getProject(companyId, projectId);
  }

  // ==================== CLIENT APPROVAL WORKFLOW ====================

  async submitApprovalDecision(
    companyId: string,
    user: AuthUser,
    projectId: string,
    dto: {
      selectionIds: string[];
      decision: 'APPROVED' | 'REJECTED' | 'REVISION_REQUESTED' | 'ALTERNATIVE_SUGGESTED' | 'REPLACED';
      decidedByName?: string;
      comments?: string;
    },
  ) {
    if (!dto.selectionIds?.length) {
      throw new BadRequestException('At least one product selection must be chosen');
    }
    if (!['APPROVED', 'REJECTED', 'REVISION_REQUESTED', 'ALTERNATIVE_SUGGESTED', 'REPLACED'].includes(dto.decision)) {
      throw new BadRequestException('Invalid approval decision');
    }

    const selections = await this.prisma.interiorSelection.findMany({
      where: { id: { in: dto.selectionIds }, interiorProjectId: projectId, companyId },
    });
    if (!selections.length) throw new NotFoundException('No matching selections found');

    const actorName = dto.decidedByName?.trim() || user.email;

    await this.prisma.$transaction(async (tx) => {
      for (const sel of selections) {
        await tx.interiorSelection.update({
          where: { id: sel.id },
          data: { approvalStatus: dto.decision },
        });
        await tx.interiorProductApproval.create({
          data: {
            companyId,
            interiorProjectId: projectId,
            selectionId: sel.id,
            versionNumber: sel.versionNumber,
            decision: dto.decision,
            decidedByName: actorName,
            decidedByUserId: user.userId,
            comments: dto.comments?.trim() || null,
            previousSelectionSnapshot: sel as any,
          },
        });
      }
    });

    await this.recalculateBudget(companyId, projectId);

    await this.audit.log({
      companyId,
      actorUserId: user.userId,
      entityType: 'InteriorProductApproval',
      entityId: projectId,
      action: `CLIENT_${dto.decision}`,
      afterData: { count: selections.length, selectionIds: dto.selectionIds, decidedByName: actorName },
    });

    return this.getProject(companyId, projectId, user);
  }

  // ==================== REFERENCE IMAGES & MOOD BOARDS ====================

  async addReferenceImage(
    companyId: string,
    actorUserId: string,
    projectId: string,
    dto: { roomId?: string; imageType?: string; title: string; imageUrl: string; notes?: string },
  ) {
    const proj = await this.prisma.interiorProject.findFirst({ where: { id: projectId, companyId } });
    if (!proj) throw new NotFoundException('Interior project not found');
    if (!dto.title?.trim() || !dto.imageUrl?.trim()) {
      throw new BadRequestException('Title and image URL/data are required');
    }
    return this.prisma.interiorReferenceImage.create({
      data: {
        companyId,
        interiorProjectId: proj.id,
        roomId: dto.roomId || null,
        imageType: dto.imageType || 'REFERENCE_PHOTO',
        title: dto.title.trim(),
        imageUrl: dto.imageUrl.trim(),
        notes: dto.notes?.trim() || null,
        uploadedById: actorUserId,
      },
    });
  }

  async deleteReferenceImage(companyId: string, imageId: string) {
    const img = await this.prisma.interiorReferenceImage.findFirst({ where: { id: imageId, companyId } });
    if (!img) throw new NotFoundException('Reference image not found');
    await this.prisma.interiorReferenceImage.delete({ where: { id: img.id } });
    return { deleted: true };
  }

  async createMoodBoard(
    companyId: string,
    projectId: string,
    dto: { roomId?: string; title: string; description?: string; themePalette?: string; layoutItems?: any[] },
  ) {
    const proj = await this.prisma.interiorProject.findFirst({ where: { id: projectId, companyId } });
    if (!proj) throw new NotFoundException('Interior project not found');
    if (!dto.title?.trim()) throw new BadRequestException('Mood board title is required');
    return this.prisma.interiorMoodBoard.create({
      data: {
        companyId,
        interiorProjectId: proj.id,
        roomId: dto.roomId || null,
        title: dto.title.trim(),
        description: dto.description?.trim() || null,
        themePalette: dto.themePalette?.trim() || null,
        layoutItems: (dto.layoutItems || []) as any,
      },
    });
  }

  async deleteMoodBoard(companyId: string, id: string) {
    const mb = await this.prisma.interiorMoodBoard.findFirst({ where: { id, companyId } });
    if (!mb) throw new NotFoundException('Mood board not found');
    await this.prisma.interiorMoodBoard.delete({ where: { id: mb.id } });
    return { deleted: true };
  }

  // ==================== ERP INTEGRATIONS (QUOTATION, PROCUREMENT, INSTALLATION) ====================

  async createQuotationFromInterior(
    companyId: string,
    actorUserId: string,
    projectId: string,
    dto: { approvedOnly?: boolean; division?: BusinessDivision; notes?: string },
  ) {
    const proj = await this.prisma.interiorProject.findFirst({
      where: { id: projectId, companyId },
      include: {
        customer: true,
        rooms: { orderBy: { sortOrder: 'asc' } },
        selections: {
          where: {
            isAlternative: false,
            ...(dto.approvedOnly ? { approvalStatus: 'APPROVED' } : { approvalStatus: { notIn: ['REJECTED', 'REPLACED'] } }),
          },
          include: { room: { select: { name: true } } },
          orderBy: { sortOrder: 'asc' },
        },
        budget: true,
      },
    });
    if (!proj) throw new NotFoundException('Interior project not found');
    if (!proj.customerId || !proj.customer) {
      throw new BadRequestException('Link a Customer to this Interior Project before generating a Quotation');
    }
    if (!proj.selections.length) {
      throw new BadRequestException('No eligible product selections found to export into a Quotation');
    }

    const qCount = await this.prisma.quotation.count({ where: { companyId } });
    const yr = new Date().getFullYear();
    const quotationNumber = `QTN-${yr}-${String(qCount + 1).padStart(4, '0')}`;

    const productSubtotal = roundMoney(
      proj.selections.reduce((s, item) => s + Number(item.totalAmount || 0), 0),
    );
    const transportCost = roundMoney(Number(proj.transportCost || 0));
    const otherCharges = roundMoney(Number(proj.installationCost || 0) + Number(proj.otherCharges || 0));
    const gross = roundMoney(productSubtotal + transportCost + otherCharges);
    const discountAmt =
      proj.discountType === 'PERCENT'
        ? roundMoney((gross * Number(proj.discountValue || 0)) / 100)
        : roundMoney(Number(proj.discountValue || 0));
    const taxable = Math.max(0, roundMoney(gross - discountAmt));
    const gstRate = Number(proj.taxRate || 18);
    const taxAmt = roundMoney((taxable * gstRate) / 100);
    const grandTotal = roundMoney(taxable + taxAmt);

    const quotation = await this.prisma.$transaction(async (tx) => {
      const q = await tx.quotation.create({
        data: {
          companyId,
          quotationNumber,
          docMode: QuotationDocMode.QUOTATION,
          division: dto.division || BusinessDivision.RENOVATION,
          pricingFormat: QuotationPricingFormat.ITEM_WISE,
          quotationDate: new Date(),
          customerId: proj.customerId!,
          customerSnapshot: proj.customer as any,
          preparedById: actorUserId,
          projectName: proj.title,
          projectLocation: proj.siteAddress || proj.customer?.siteAddress || null,
          subject: `Interior Design Product & Execution Quotation — ${proj.title}`,
          description: dto.notes?.trim() || `Generated from Interior Design Project ${proj.code}`,
          taxMode: TaxMode.EXCLUSIVE,
          gstRate,
          transportationCost: transportCost,
          otherCharges,
          subtotal: productSubtotal,
          taxableAmount: taxable,
          totalTax: taxAmt,
          cgstAmount: roundMoney(taxAmt / 2),
          sgstAmount: roundMoney(taxAmt / 2),
          grandTotal,
          balanceAmount: grandTotal,
          items: {
            create: proj.selections.map((sel, idx) => ({
              company: { connect: { id: companyId } },
              srNo: idx + 1,
              workCategory: sel.room?.name || sel.categoryName,
              itemCode: sel.sku || sel.modelNumber || null,
              description: `${sel.productName}${sel.brand ? ` (${sel.brand})` : ''}`,
              specifications:
                [sel.materialType, sel.dimensions, sel.colour, sel.finish, sel.technicalSpecs]
                  .filter(Boolean)
                  .join(' • ') || null,
              brandMaterial: [sel.brand, sel.materialType].filter(Boolean).join(' • ') || null,
              sizeDimensions: sel.dimensions || null,
              colorFinish: [sel.colour, sel.finish].filter(Boolean).join(' / ') || null,
              warrantyText: sel.warranty || null,
              unit: sel.unit,
              quantity: sel.quantity,
              materialRate: sel.pricingMode === 'LABOUR_ONLY' ? 0 : sel.estimatedRate,
              labourRate: sel.pricingMode === 'LABOUR_ONLY' ? sel.estimatedRate : 0,
              unitRate: sel.estimatedRate,
              lineTotal: sel.totalAmount,
              finalAmount: sel.totalAmount,
              sortOrder: idx + 1,
            })),
          },
        },
      });

      await tx.interiorQuotationLink.create({
        data: {
          companyId,
          interiorProjectId: proj.id,
          quotationId: q.id,
          linkedById: actorUserId,
          notes: dto.notes?.trim() || 'Generated directly from Interior Selections',
        },
      });

      return q;
    });

    await this.audit.log({
      companyId,
      actorUserId,
      entityType: 'InteriorQuotationLink',
      entityId: quotation.id,
      action: 'CREATED_QUOTATION',
      afterData: { interiorProjectId: proj.id, quotationNumber: quotation.quotationNumber },
    });

    return quotation;
  }

  async createProcurementRequisitionFromInterior(
    companyId: string,
    actorUserId: string,
    projectId: string,
    dto: {
      siteId?: string;
      requiredDate?: string;
      selectionIds?: string[];
      notes?: string;
    },
  ) {
    const proj = await this.prisma.interiorProject.findFirst({
      where: { id: projectId, companyId },
      include: {
        customer: { select: { id: true, name: true } },
        selections: {
          where: {
            isAlternative: false,
            approvalStatus: 'APPROVED',
            ...(dto.selectionIds?.length ? { id: { in: dto.selectionIds } } : {}),
          },
        },
      },
    });
    if (!proj) throw new NotFoundException('Interior project not found');

    const erpProjectId = proj.projectId;
    const erpSiteId = dto.siteId || proj.siteId;
    if (!erpProjectId || !erpSiteId) {
      throw new BadRequestException(
        'Link this Interior Project to an ERP Project and Site before planning a Purchase Requisition',
      );
    }

    const site = await this.prisma.site.findFirst({
      where: { id: erpSiteId, projectId: erpProjectId, companyId },
    });
    if (!site) throw new NotFoundException('Linked ERP Site not found for project');

    const eligible = proj.selections.filter((s) => Boolean(s.materialId));
    if (!eligible.length) {
      throw new BadRequestException(
        'At least one approved selection must be linked to an ERP Material Master item to raise a Purchase Requisition',
      );
    }

    const count = await this.prisma.purchaseRequisition.count({ where: { companyId } });
    const prNumber = `PR-${String(count + 1).padStart(5, '0')}`;
    const reqDateStr = (dto.requiredDate || new Date(Date.now() + 7 * 86400000).toISOString()).slice(0, 10);

    const pr = await this.prisma.$transaction(async (tx) => {
      const createdPr = await tx.purchaseRequisition.create({
        data: {
          companyId,
          prNumber,
          projectId: erpProjectId,
          siteId: erpSiteId,
          requestedById: actorUserId,
          requiredDate: new Date(`${reqDateStr}T00:00:00.000Z`),
          status: PurchaseRequisitionStatus.SUBMITTED,
          notes:
            dto.notes?.trim() ||
            `${proj.customer?.name || proj.clientName ? `Customer: ${proj.customer?.name || proj.clientName} • ` : ''}Planned from Interior Design Project ${proj.code} (no stock deducted)`,
          items: {
            create: eligible.map((sel) => ({
              materialId: sel.materialId!,
              quantity: sel.quantity,
              estimatedRate: sel.estimatedRate,
              remarks: `${sel.productName}${sel.brand ? ` (${sel.brand})` : ''}`,
            })),
          },
        },
        include: {
          project: { select: { id: true, code: true, name: true, clientName: true, customer: { select: { id: true, name: true } } } },
          site: { select: { id: true, code: true, name: true } },
          items: { include: { material: true } },
        },
      });

      for (const sel of eligible) {
        await tx.interiorInstallationRecord.upsert({
          where: { selectionId: sel.id },
          update: {
            status: 'IN_PROCUREMENT',
            purchaseRequisitionId: createdPr.id,
          },
          create: {
            companyId,
            interiorProjectId: proj.id,
            selectionId: sel.id,
            roomId: sel.roomId,
            status: 'IN_PROCUREMENT',
            purchaseRequisitionId: createdPr.id,
          },
        });
      }

      return createdPr;
    });

    await this.audit.log({
      companyId,
      actorUserId,
      entityType: 'PurchaseRequisition',
      entityId: pr.id,
      action: 'PLANNED_FROM_INTERIOR',
      afterData: { prNumber: pr.prNumber, interiorProjectId: proj.id, itemCount: eligible.length },
    });

    return pr;
  }

  async updateInstallationRecord(
    companyId: string,
    actorUserId: string,
    selectionId: string,
    dto: {
      status: string;
      assignedTo?: string;
      scheduledDate?: string;
      completedDate?: string;
      remarks?: string;
    },
  ) {
    const sel = await this.prisma.interiorSelection.findFirst({
      where: { id: selectionId, companyId },
    });
    if (!sel) throw new NotFoundException('Selection not found');

    const record = await this.prisma.interiorInstallationRecord.upsert({
      where: { selectionId: sel.id },
      update: {
        status: dto.status,
        ...(dto.assignedTo !== undefined ? { assignedTo: dto.assignedTo?.trim() || null } : {}),
        ...(dto.scheduledDate !== undefined
          ? { scheduledDate: dto.scheduledDate ? new Date(`${dto.scheduledDate.slice(0, 10)}T00:00:00.000Z`) : null }
          : {}),
        ...(dto.completedDate !== undefined
          ? { completedDate: dto.completedDate ? new Date(`${dto.completedDate.slice(0, 10)}T00:00:00.000Z`) : null }
          : {}),
        ...(dto.remarks !== undefined ? { remarks: dto.remarks?.trim() || null } : {}),
      },
      create: {
        companyId,
        interiorProjectId: sel.interiorProjectId,
        selectionId: sel.id,
        roomId: sel.roomId,
        status: dto.status,
        assignedTo: dto.assignedTo?.trim() || null,
        scheduledDate: dto.scheduledDate ? new Date(`${dto.scheduledDate.slice(0, 10)}T00:00:00.000Z`) : null,
        completedDate: dto.completedDate ? new Date(`${dto.completedDate.slice(0, 10)}T00:00:00.000Z`) : null,
        remarks: dto.remarks?.trim() || null,
      },
    });

    await this.audit.log({
      companyId,
      actorUserId,
      entityType: 'InteriorInstallationRecord',
      entityId: record.id,
      action: 'UPDATED',
      afterData: { status: record.status, selectionId: sel.id },
    });

    return record;
  }
}
