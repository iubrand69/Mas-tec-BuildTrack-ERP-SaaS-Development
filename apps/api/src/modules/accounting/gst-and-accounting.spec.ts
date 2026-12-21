import { calculateGstBreakdown, roundMoney } from '@buildtrack/shared';

describe('GST & Financial Calculation Rules', () => {
  it('computes intra-state CGST + SGST evenly when state codes match', () => {
    const res = calculateGstBreakdown(10000, 18, '27', '27');
    expect(res.supplyType).toBe('INTRA_STATE');
    expect(res.cgstAmount).toBe(900);
    expect(res.sgstAmount).toBe(900);
    expect(res.igstAmount).toBe(0);
    expect(res.totalTax).toBe(1800);
    expect(res.totalAmount).toBe(11800);
  });

  it('computes inter-state IGST when supplier state differs from company state', () => {
    const res = calculateGstBreakdown(10000, 28, '27', '29');
    expect(res.supplyType).toBe('INTER_STATE');
    expect(res.cgstAmount).toBe(0);
    expect(res.sgstAmount).toBe(0);
    expect(res.igstAmount).toBe(2800);
    expect(res.totalTax).toBe(2800);
    expect(res.totalAmount).toBe(12800);
  });

  it('rounds currency cleanly to 2 decimals', () => {
    expect(roundMoney(12.345)).toBe(12.35);
    expect(roundMoney(100.004)).toBe(100);
  });
});
