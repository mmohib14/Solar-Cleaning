export interface PricingRule {
  id: number;
  rule_key: string;
  label: string;
  category: string;
  unit_price: number;
  min_price: number;
  multiplier: number;
  description: string | null;
  is_owner_configured: number;
}

export interface QuoteInput {
  panelCount: number;
  roofHeight: 1 | 2 | 3;
  accessibility: 'standard' | 'moderate' | 'steep';
  includeCritterGuard: boolean;
  includeGutters: boolean;
  includeWindows: boolean;
}

export interface QuoteLineItem {
  label: string;
  amount: number;
}

export interface QuoteEstimate {
  minTotal: number;
  maxTotal: number;
  lineItems: QuoteLineItem[];
  baseCleaning: number;
}

export function calculateInstantQuote(input: QuoteInput, rules: PricingRule[]): QuoteEstimate {
  const byKey = new Map<string, PricingRule>();
  for (const r of rules) {
    byKey.set(r.rule_key, r);
  }

  const panels = Math.max(1, Math.min(500, Math.round(Number(input.panelCount) || 1)));
  const baseRule = byKey.get('panel_base_rate');
  const unitPrice = Number(baseRule?.unit_price || 0);
  const floorPrice = Number(baseRule?.min_price || 0);

  const heightRule = byKey.get(`story_${input.roofHeight}`);
  const heightMult = Number(heightRule?.multiplier || 1);

  const accessRule = byKey.get(`access_${input.accessibility}`);
  const accessMult = Number(accessRule?.multiplier || 1);

  const rawBase = panels * unitPrice * heightMult * accessMult;
  const baseCleaning = Math.round(Math.max(floorPrice, rawBase));

  const lineItems: QuoteLineItem[] = [
    {
      label: `Deionized Solar Wash (${panels} panels · ${input.roofHeight}-story · ${input.accessibility} access)`,
      amount: baseCleaning,
    },
  ];

  let addonsTotal = 0;

  if (input.includeCritterGuard) {
    const cg = byKey.get('addon_critter_guard');
    const cgCost = Math.round(Math.max(Number(cg?.min_price || 0), panels * Number(cg?.unit_price || 0)));
    addonsTotal += cgCost;
    lineItems.push({ label: 'Critter & Squirrel Guard Perimeter Mesh', amount: cgCost });
  }

  if (input.includeGutters) {
    const gut = byKey.get('addon_gutter_cleaning');
    const gutCost = Math.round(Number(gut?.unit_price || gut?.min_price || 0));
    addonsTotal += gutCost;
    lineItems.push({ label: 'Full Gutter & Downspout Clearing', amount: gutCost });
  }

  if (input.includeWindows) {
    const win = byKey.get('addon_window_washing');
    const winCost = Math.round(Number(win?.unit_price || win?.min_price || 0));
    addonsTotal += winCost;
    lineItems.push({ label: 'Pure-Water Exterior Window Wash', amount: winCost });
  }

  const spreadPct = Number(byKey.get('range_spread_pct')?.multiplier || 15);
  const minTotal = baseCleaning + addonsTotal;
  const maxTotal = Math.round(minTotal * (1 + Math.max(0, spreadPct) / 100));

  return {
    minTotal,
    maxTotal,
    lineItems,
    baseCleaning,
  };
}
