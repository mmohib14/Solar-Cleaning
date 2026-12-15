import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateInstantQuote, type PricingRule } from '../services/calculatorService';

const SAMPLE_RULES: PricingRule[] = [
  { id: 1, rule_key: 'panel_base_rate', label: 'Rate', category: 'base', unit_price: 12, min_price: 220, multiplier: 1, description: null, is_owner_configured: 1 },
  { id: 2, rule_key: 'story_1', label: '1 Story', category: 'height', unit_price: 0, min_price: 0, multiplier: 1.0, description: null, is_owner_configured: 1 },
  { id: 3, rule_key: 'story_2', label: '2 Story', category: 'height', unit_price: 0, min_price: 0, multiplier: 1.15, description: null, is_owner_configured: 1 },
  { id: 4, rule_key: 'story_3', label: '3 Story', category: 'height', unit_price: 0, min_price: 0, multiplier: 1.35, description: null, is_owner_configured: 1 },
  { id: 5, rule_key: 'access_standard', label: 'Std', category: 'access', unit_price: 0, min_price: 0, multiplier: 1.0, description: null, is_owner_configured: 1 },
  { id: 6, rule_key: 'access_steep', label: 'Steep', category: 'access', unit_price: 0, min_price: 0, multiplier: 1.25, description: null, is_owner_configured: 1 },
  { id: 7, rule_key: 'addon_critter_guard', label: 'CG', category: 'addon', unit_price: 25, min_price: 450, multiplier: 1, description: null, is_owner_configured: 1 },
  { id: 8, rule_key: 'addon_gutter_cleaning', label: 'Gutter', category: 'addon', unit_price: 195, min_price: 195, multiplier: 1, description: null, is_owner_configured: 1 },
  { id: 9, rule_key: 'addon_window_washing', label: 'Win', category: 'addon', unit_price: 210, min_price: 210, multiplier: 1, description: null, is_owner_configured: 1 },
  { id: 10, rule_key: 'range_spread_pct', label: 'Spread', category: 'config', unit_price: 0, min_price: 0, multiplier: 20, description: null, is_owner_configured: 1 },
];

test('respects minimum floor on small residential arrays', () => {
  const est = calculateInstantQuote(
    {
      panelCount: 8,
      roofHeight: 1,
      accessibility: 'standard',
      includeCritterGuard: false,
      includeGutters: false,
      includeWindows: false,
    },
    SAMPLE_RULES
  );
  assert.equal(est.minTotal, 220);
  assert.equal(est.maxTotal, 264);
});

test('calculates multi-story multiplier and itemized add-ons accurately', () => {
  const est = calculateInstantQuote(
    {
      panelCount: 24,
      roofHeight: 2,
      accessibility: 'steep',
      includeCritterGuard: true,
      includeGutters: true,
      includeWindows: false,
    },
    SAMPLE_RULES
  );
  // Base: round(24 * 12 * 1.15 * 1.25) = 414; Critter: max(450, 24*25=600) = 600; Gutter: 195 -> 1209
  assert.equal(est.baseCleaning, 414);
  assert.equal(est.minTotal, 1209);
  assert.equal(est.maxTotal, 1451);
  assert.equal(est.lineItems.length, 3);
});
