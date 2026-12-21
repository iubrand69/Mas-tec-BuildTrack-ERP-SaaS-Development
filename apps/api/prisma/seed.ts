import 'dotenv/config';
import * as bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';
import { SYSTEM_ROLE_DEFAULTS } from '@buildtrack/shared';
import { SYSTEM_ACCOUNTS } from '../src/modules/accounting/accounting.service';

const prisma = new PrismaClient();

async function main() {
  // 1. Seed SaaS Subscription Plans
  const starter = await prisma.saasPlan.upsert({
    where: { code: 'STARTER' },
    update: {},
    create: {
      code: 'STARTER',
      name: 'Starter Contractor',
      monthlyPrice: 4999,
      maxUsers: 15,
      maxProjects: 5,
      features: { mobileApp: true, offlineSync: true, gstReady: true },
    },
  });

  const growth = await prisma.saasPlan.upsert({
    where: { code: 'GROWTH' },
    update: {},
    create: {
      code: 'GROWTH',
      name: 'Growth Builder',
      monthlyPrice: 12999,
      maxUsers: 75,
      maxProjects: 25,
      features: { mobileApp: true, offlineSync: true, gstReady: true, multiWarehouse: true },
    },
  });

  await prisma.saasPlan.upsert({
    where: { code: 'ENTERPRISE' },
    update: {},
    create: {
      code: 'ENTERPRISE',
      name: 'Enterprise Infra',
      monthlyPrice: 29999,
      maxUsers: 500,
      maxProjects: 200,
      features: { mobileApp: true, offlineSync: true, gstReady: true, dedicatedSso: true },
    },
  });

  // 2. Seed Platform Super-Admin
  const superAdminEmail = (process.env.SUPER_ADMIN_EMAIL || 'inam.111@gmail.com').trim().toLowerCase();
  const configuredSuperPass = process.env.SUPER_ADMIN_PASSWORD?.trim();
  const superPass = await bcrypt.hash(configuredSuperPass || 'BuildTrack@2026', 10);
  await prisma.user.upsert({
    where: { email: superAdminEmail },
    update: {
      isSuperAdmin: true,
      isActive: true,
      ...(configuredSuperPass ? { passwordHash: superPass, mustChangePassword: false } : {}),
    },
    create: {
      email: superAdminEmail,
      fullName: 'BuildTrack Platform Admin',
      passwordHash: superPass,
      isSuperAdmin: true,
      isActive: true,
    },
  });

  // 3. Seed an initial Tenant Company (configuration only, zero fake transactions)
  const existingCompany = await prisma.company.findUnique({
    where: { code: 'APEXCON' },
  });

  if (!existingCompany) {
    const company = await prisma.company.create({
      data: {
        code: 'APEXCON',
        name: 'Apex Infrastructure & Builders Pvt Ltd',
        legalName: 'Apex Infrastructure & Builders Private Limited',
        gstin: '27AABCA1234F1Z5',
        pan: 'AABCA1234F',
        stateCode: '27',
        city: 'Pune',
        address: 'Plot 42, Baner Road, Pune, Maharashtra',
        currency: 'INR',
        financialYearStartMonth: 4,
        status: 'ACTIVE',
        planId: growth.id,
      },
    });

    const roleIds: Record<string, string> = {};
    for (const [roleName, permissions] of Object.entries(SYSTEM_ROLE_DEFAULTS)) {
      const role = await prisma.role.create({
        data: {
          companyId: company.id,
          name: roleName,
          description: `Default ${roleName.replace(/_/g, ' ')} role`,
          permissions,
          isSystem: true,
        },
      });
      roleIds[roleName] = role.id;
    }

    const adminPass = await bcrypt.hash('ApexAdmin@123', 10);
    await prisma.user.create({
      data: {
        companyId: company.id,
        roleId: roleIds['COMPANY_ADMIN'],
        email: 'admin@apexbuilders.in',
        fullName: 'Rajesh Sharma',
        phone: '+91-9820011223',
        passwordHash: adminPass,
        isActive: true,
      },
    });

    await prisma.warehouse.create({
      data: {
        companyId: company.id,
        code: 'CW-MAIN',
        name: 'Central Warehouse (Pune Yard)',
        type: 'CENTRAL',
        address: 'Hinjewadi Logistics Park, Pune',
      },
    });

    for (const acc of SYSTEM_ACCOUNTS) {
      await prisma.account.create({
        data: {
          companyId: company.id,
          code: acc.code,
          name: acc.name,
          type: acc.type,
          isSystem: true,
        },
      });
    }
  }

  // Sync system role permissions and system accounts across all existing companies
  const allCompanies = await prisma.company.findMany({ select: { id: true } });
  for (const comp of allCompanies) {
    for (const [roleName, permissions] of Object.entries(SYSTEM_ROLE_DEFAULTS)) {
      await prisma.role.upsert({
        where: { companyId_name: { companyId: comp.id, name: roleName } },
        update: { permissions },
        create: {
          companyId: comp.id,
          name: roleName,
          description: `Default ${roleName.replace(/_/g, ' ')} role`,
          permissions,
          isSystem: true,
        },
      });
    }
    for (const acc of SYSTEM_ACCOUNTS) {
      await prisma.account.upsert({
        where: { companyId_code: { companyId: comp.id, code: acc.code } },
        update: {},
        create: {
          companyId: comp.id,
          code: acc.code,
          name: acc.name,
          type: acc.type,
          isSystem: true,
        },
      });
    }

    const catCount = await prisma.serviceCatalogItem.count({
      where: { companyId: comp.id },
    });
    if (catCount === 0) {
      const defaultServices = [
        { code: 'PLM-GEN', name: 'Plumbing Repair & Leak Fix', category: 'PLUMBING', baseFee: 500 },
        { code: 'ELC-GEN', name: 'Electrical Wiring & MCB Service', category: 'ELECTRICAL', baseFee: 600 },
        { code: 'CAR-GEN', name: 'Carpentry & Door/Lock Fitting', category: 'CARPENTRY', baseFee: 700 },
        { code: 'HVC-GEN', name: 'AC / HVAC Servicing & Gas Check', category: 'HVAC', baseFee: 800 },
        { code: 'PNT-GEN', name: 'Painting & Waterproofing Patch', category: 'PAINTING', baseFee: 1200 },
        { code: 'APP-GEN', name: 'Appliance & RO/Geyser Repair', category: 'APPLIANCE', baseFee: 550 },
        { code: 'CIV-GEN', name: 'Civil & Masonry Repair', category: 'CIVIL', baseFee: 1000 },
        { code: 'GEN-INSP', name: 'General Handyman Inspection', category: 'GENERAL_HANDYMAN', baseFee: 350 },
      ];
      for (const s of defaultServices) {
        await prisma.serviceCatalogItem.create({
          data: {
            companyId: comp.id,
            code: s.code,
            name: s.name,
            category: s.category,
            baseFee: s.baseFee,
            gstRate: 18,
          },
        });
      }
    }

    const qtTplCount = await prisma.quotationTemplate.count({ where: { companyId: comp.id } });
    if (qtTplCount === 0) {
      const anyUser = await prisma.user.findFirst({ where: { companyId: comp.id } });
      if (anyUser) {
        await prisma.quotationTemplate.createMany({
          data: [
            {
              companyId: comp.id,
              name: 'Handyman Plumbing & Tap Replacement Standard',
              division: 'HANDYMAN',
              templateType: 'FULL_QUOTATION',
              category: 'PLUMBING',
              createdById: anyUser.id,
              payload: {
                subject: 'Plumbing Pipe & Tap Replacement Service Quotation',
                sections: [
                  { tempId: 's1', title: 'Visiting & Inspection', sectionType: 'WORK' },
                  { tempId: 's2', title: 'Plumbing & Pipework', sectionType: 'WORK' },
                ],
                items: [
                  {
                    sectionTempId: 's1',
                    workCategory: 'Visiting Charges',
                    description: 'Site inspection, leak detection & diagnostic check',
                    unit: 'Job',
                    quantity: 1,
                    labourRate: 300,
                  },
                  {
                    sectionTempId: 's2',
                    workCategory: 'Plumbing & Pipework',
                    description: 'Remove damaged CPVC plumbing pipe & install Astral CPVC replacement',
                    specifications: 'Pressure tested at 6 kg/cm2, zero-leak seal, clean area post work',
                    brandMaterial: 'Astral CPVC SDR-11',
                    sizeDimensions: '3/4 inch x 10 ft',
                    unit: 'Running Feet',
                    quantity: 10,
                    materialRate: 85,
                    labourRate: 65,
                    warrantyText: '6 Months Leak-Free Workmanship Warranty',
                  },
                ],
              },
            },
            {
              companyId: comp.id,
              name: 'New Residential Construction RCC + Finishing Package',
              division: 'NEW_CONSTRUCTION',
              templateType: 'FULL_QUOTATION',
              category: 'RESIDENTIAL',
              createdById: anyUser.id,
              payload: {
                subject: 'Turnkey Residential Building Construction Estimate',
                sections: [
                  { tempId: 'c1', title: '2. Excavation', sectionType: 'WORK' },
                  { tempId: 'c2', title: '5. RCC Work', sectionType: 'WORK' },
                  { tempId: 'c3', title: '8. Brick / Block Masonry', sectionType: 'WORK' },
                ],
                items: [
                  {
                    sectionTempId: 'c1',
                    workCategory: '2. Excavation',
                    description: 'Foundation trench excavation in soft/hard murrum soil including dewatering',
                    brandMaterial: 'Site Soil Stabilization',
                    unit: 'Cubic Meter',
                    quantity: 120,
                    labourRate: 280,
                    equipmentRate: 140,
                  },
                  {
                    sectionTempId: 'c2',
                    workCategory: '5. RCC Work',
                    description: 'M25 Grade Ready Mix Concrete for Columns, Beams & Slabs',
                    specifications: 'IS 456 compliant slump tested concrete with vibrator compaction',
                    brandMaterial: 'UltraTech RMC M25 / Fe550D',
                    unit: 'Cubic Meter',
                    quantity: 85,
                    materialRate: 5400,
                    labourRate: 1200,
                    equipmentRate: 400,
                  },
                  {
                    sectionTempId: 'c3',
                    workCategory: '8. Brick / Block Masonry',
                    description: 'AAC Block 200mm External & Internal Masonry with Polymer Mortar',
                    brandMaterial: 'Magicrete AAC 600x200x200mm',
                    unit: 'Sq. Ft.',
                    quantity: 2400,
                    materialRate: 78,
                    labourRate: 38,
                  },
                ],
              },
            },
            {
              companyId: comp.id,
              name: '2BHK Full Home Room-Wise Renovation Template',
              division: 'RENOVATION',
              templateType: 'FULL_QUOTATION',
              category: 'INTERIOR_RENOVATION',
              createdById: anyUser.id,
              payload: {
                subject: 'Complete Room-Wise Home Renovation Quotation',
                sections: [
                  { tempId: 'r1', title: '7. Flooring', roomName: 'Living Room', sectionType: 'ROOM' },
                  { tempId: 'r2', title: '11. Kitchen Renovation', roomName: 'Kitchen', sectionType: 'ROOM' },
                  { tempId: 'r3', title: '12. Bathroom Renovation', roomName: 'Bathroom 1', sectionType: 'ROOM' },
                ],
                items: [
                  {
                    sectionTempId: 'r1',
                    workCategory: '7. Flooring',
                    description: 'Demolition of old tiles & laying Double-Charged Vitrified Flooring',
                    brandMaterial: 'Kajaria Eternity Series',
                    sizeDimensions: '800 x 800 mm',
                    colorFinish: 'Matt Warm Ivory',
                    unit: 'Sq. Ft.',
                    quantity: 320,
                    materialRate: 115,
                    labourRate: 65,
                    warrantyText: '2 Years Installation Warranty',
                  },
                  {
                    sectionTempId: 'r2',
                    workCategory: '11. Kitchen Renovation',
                    description: 'Modular Marine Ply Carcass & Granite Platform with SS Sink',
                    brandMaterial: 'Century Sainik BWP / Hettich',
                    unit: 'Sq. Ft.',
                    quantity: 95,
                    materialRate: 950,
                    labourRate: 450,
                  },
                  {
                    sectionTempId: 'r3',
                    workCategory: '12. Bathroom Renovation',
                    description: 'Waterproofing Dr. Fixit 2-Coat + Anti-Skid Floor Tiles + CP Fittings',
                    brandMaterial: 'Jaquar + Dr. Fixit URP',
                    unit: 'Job',
                    quantity: 1,
                    materialRate: 28000,
                    labourRate: 14000,
                  },
                ],
              },
            },
          ],
        });

        await prisma.quotationTerm.createMany({
          data: [
            {
              companyId: comp.id,
              templateName: 'Standard MasTec Construction & Service Terms',
              sectionKey: 'paymentTerms',
              title: 'Standard Milestone Payment Schedule',
              content: '30% Mobilization Advance upon Quotation Acceptance, 40% upon Material Delivery & Core Completion, 25% upon Work Completion, and 5% upon Final Handover.',
              sortOrder: 1,
            },
            {
              companyId: comp.id,
              templateName: 'Standard MasTec Construction & Service Terms',
              sectionKey: 'gstAndTaxes',
              title: 'GST & Statutory Taxes',
              content: 'GST shall be charged extra as applicable under Indian GST Law (CGST+SGST for intra-state or IGST for inter-state supplies) based on valid GSTIN details.',
              sortOrder: 2,
            },
            {
              companyId: comp.id,
              templateName: 'Standard MasTec Construction & Service Terms',
              sectionKey: 'warranty',
              title: 'Workmanship & Material Warranty',
              content: '6 months workmanship warranty for handyman repairs; 12 months structural/waterproofing workmanship warranty for renovation/construction. OEM product warranty as per manufacturer.',
              sortOrder: 3,
            },
            {
              companyId: comp.id,
              templateName: 'Standard MasTec Construction & Service Terms',
              sectionKey: 'exclusions',
              title: 'Standard Exclusions',
              content: 'Municipal/Society NOC fees, third-party structural consultant charges, and unseen concealed structural/plumbing damage outside listed scope are excluded unless approved via Change Request.',
              sortOrder: 4,
            },
          ],
        });
      }
    }
  }

  console.log('[Seed] SaaS Plans:', starter.code, growth.code, 'ENTERPRISE');
  console.log(`[Seed] Super Admin: ${superAdminEmail} / BuildTrack@2026`);
  console.log('[Seed] Tenant Admin: admin@apexbuilders.in / ApexAdmin@123');
}

main()
  .catch((err) => {
    console.error('[Seed] Failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
