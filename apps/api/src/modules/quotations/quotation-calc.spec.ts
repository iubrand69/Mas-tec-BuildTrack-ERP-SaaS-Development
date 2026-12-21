import { calculateQuotationTotals } from '@buildtrack/shared';

describe('Quotation Calculation & Internal Costing Engine', () => {
  it('computes intra-state CGST + SGST, item/overall discounts, advance & internal profit margin', () => {
    const res = calculateQuotationTotals(
      [
        {
          quantity: 10,
          materialRate: 100,
          labourRate: 50,
          equipmentRate: 10,
          discountType: 'PERCENT',
          discountValue: 10,
          internalMaterialCost: 70,
          internalLabourCost: 35,
          internalEquipmentCost: 5,
        },
      ],
      {
        defaultGstRate: 18,
        taxMode: 'EXCLUSIVE',
        companyStateCode: '27',
        customerStateCode: '27',
        transportationCost: 200,
        otherCharges: 100,
        overallDiscountType: 'FIXED',
        overallDiscountValue: 100,
        roundOffEnabled: true,
        advancePercent: 30,
        overheadCost: 150,
        contingencyCost: 50,
      },
    );

    // 10 * (100+50+10) = 1600, item discount 10% = 160 -> 1440 + 200 + 100 = 1740 - 100 = 1640 taxable
    expect(res.totalMaterialCost).toBe(1000);
    expect(res.totalLabourCost).toBe(500);
    expect(res.totalEquipmentCost).toBe(100);
    expect(res.taxableAmount).toBe(1640);
    expect(res.cgstAmount).toBe(147.6);
    expect(res.sgstAmount).toBe(147.6);
    expect(res.igstAmount).toBe(0);
    expect(res.grandTotal).toBe(1935);
    expect(res.roundOffAmount).toBe(-0.2);
    // Internal cost: 10*(70+35+5)=1100 + transport 200 + overhead 150 + contingency 50 = 1500
    expect(res.estimatedTotalCost).toBe(1500);
    expect(res.expectedProfitAmount).toBe(140);
    expect(res.advanceAmount).toBe(580.5);
  });

  it('computes INCLUSIVE tax pricing and inter-state IGST cleanly', () => {
    const res = calculateQuotationTotals(
      [
        {
          quantity: 1,
          materialRate: 1180,
          labourRate: 0,
          equipmentRate: 0,
        },
      ],
      {
        defaultGstRate: 18,
        taxMode: 'INCLUSIVE',
        companyStateCode: '27',
        customerStateCode: '29',
        roundOffEnabled: false,
      },
    );

    expect(res.taxableAmount).toBe(1000);
    expect(res.igstAmount).toBe(180);
    expect(res.cgstAmount).toBe(0);
    expect(res.sgstAmount).toBe(0);
    expect(res.grandTotal).toBe(1180);
  });
});
