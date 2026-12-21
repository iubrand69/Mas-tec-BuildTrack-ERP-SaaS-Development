import { ForbiddenException } from '@nestjs/common';
import { ProjectsService } from './projects.service';

describe('ProjectsService.getDashboardSummary', () => {
  function createMockPrisma() {
    return {
      project: { findMany: jest.fn().mockResolvedValue([]) },
      site: { count: jest.fn().mockResolvedValue(0) },
      labourWorker: {
        count: jest.fn().mockResolvedValue(0),
        findMany: jest.fn().mockResolvedValue([]),
      },
      labourAttendance: { count: jest.fn().mockResolvedValue(0) },
      purchaseRequisition: { findMany: jest.fn().mockResolvedValue([]) },
      purchaseOrder: { findMany: jest.fn().mockResolvedValue([]) },
      warehouse: { count: jest.fn().mockResolvedValue(1) },
      inventoryBalance: { findMany: jest.fn().mockResolvedValue([]) },
      journalEntry: { findMany: jest.fn().mockResolvedValue([]) },
      customer: { findMany: jest.fn().mockResolvedValue([]) },
      serviceBooking: { findMany: jest.fn().mockResolvedValue([]) },
      amcContract: { findMany: jest.fn().mockResolvedValue([]) },
      warrantyRecord: { findMany: jest.fn().mockResolvedValue([]) },
      serviceInvoice: { findMany: jest.fn().mockResolvedValue([]) },
      journalLine: { findMany: jest.fn().mockResolvedValue([]) },
    };
  }

  it('requires companyId for tenant isolation', async () => {
    const svc = new ProjectsService(createMockPrisma() as any, {} as any);
    await expect(svc.getDashboardSummary('')).rejects.toThrow(ForbiddenException);
  });

  it('returns zeroed metrics for a newly created company and isolates queries by companyId', async () => {
    const mockPrisma = createMockPrisma();
    const svc = new ProjectsService(mockPrisma as any, {} as any);
    const res = await svc.getDashboardSummary('comp-123');

    expect(res.warnings).toEqual([]);
    expect(res.projectCount).toBe(0);
    expect(res.customerCount).toBe(0);
    expect(res.warehouses).toBe(1);
    expect(res.totalInventoryValue).toBe(0);
    expect(res.inHandSummary.totalInHand).toBe(0);
    expect(mockPrisma.project.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { companyId: 'comp-123' } }),
    );
    expect(mockPrisma.customer.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { companyId: 'comp-123', isActive: true } }),
    );
  });

  it('isolates an optional widget failure without crashing the dashboard', async () => {
    const mockPrisma = createMockPrisma();
    mockPrisma.amcContract.findMany.mockRejectedValue(new Error('Simulated pool error'));

    const svc = new ProjectsService(mockPrisma as any, {} as any);
    const res = await svc.getDashboardSummary('comp-123');

    expect(res.warnings).toEqual(['amcContracts (QUERY_ERROR)']);
    expect(res.activeAmcCount).toBe(0);
    expect(res.warehouses).toBe(1);
  });
});
