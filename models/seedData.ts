import { siteConfig } from '../config/siteConfig';
import { executeSql, queryAll } from './database';

export async function seedDatabase(): Promise<void> {
  const existingServices = await queryAll<{ slug: string }>('SELECT slug FROM services');
  if (existingServices.length === 0) {
    const services = [
      {
        slug: 'residential-cleaning',
        title: 'Residential Solar Panel Cleaning',
        short_title: 'Residential Solar Cleaning',
        category: 'solar',
        summary:
          'Gentle deionized pure-water soft-brush solar washing tailored for McLean residential roofs in 22101 and 22102.',
        hero_description:
          'Remove Northern Virginia tree pollen, bird droppings, sap, and dust with zero harsh chemicals, zero hard-water spotting, and non-abrasive soft bristles.',
        starting_price: 0,
        features: [
          'Three-stage deionized pure water rinse (<10 TDS)',
          'Non-abrasive water-fed soft nylon bristle brushes',
          'Roof safety inspection & shading/debris check',
          'Visual before-and-after photo report emailed upon completion',
        ],
        sort_order: 1,
      },
      {
        slug: 'commercial-cleaning',
        title: 'Commercial Solar Panel Cleaning',
        short_title: 'Commercial Solar Cleaning',
        category: 'solar',
        summary:
          'Scheduled flat-roof and ground-mount array washing for McLean office parks, schools, and Tysons border buildings.',
        hero_description:
          'Coordinated commercial roof access, row-by-row pure-water cleaning, drain and conduit visual checks, and itemized property maintenance records.',
        starting_price: 0,
        features: [
          'Multi-row commercial rotary and water-fed brush reach',
          'Off-peak scheduling to limit site disruption',
          'Roof drain, scupper, and ballast walkway checks',
          'Zone-by-zone before/after inspection photos',
        ],
        sort_order: 2,
      },
      {
        slug: 'critter-guards',
        title: 'Critter & Squirrel Guard Installation',
        short_title: 'Critter & Squirrel Guards',
        category: 'protection',
        summary:
          'Non-penetrating PVC-coated galvanized steel perimeter mesh keeping McLean squirrels and pigeons from nesting under panels.',
        hero_description:
          'Stop chewed DC wiring, dried nest debris, and roof staining without drilling holes into solar module frames.',
        starting_price: 0,
        features: [
          '1/2-inch black PVC-coated stainless/galvanized mesh',
          'Non-penetrating anodized aluminum J-hook fasteners',
          'Full under-array nest & acorn debris removal prior to sealing',
          'Skirted seamlessly along roof valleys and ridge vents',
        ],
        sort_order: 3,
      },
      {
        slug: 'gutter-cleaning',
        title: 'Gutter & Downspout Cleaning',
        short_title: 'Gutter Cleaning',
        category: 'exterior',
        summary:
          'Hand clearing and downspout flushing for McLean properties surrounded by mature oak and pine canopy.',
        hero_description:
          'Clear compacted oak leaves, pine needles, and shingle grit so rainwater flows freely away from roof edges below your solar array.',
        starting_price: 0,
        features: [
          'Hand removal of leaves, tassels, and shingle sludge',
          'Downspout flow testing and elbow clearing',
          'Fascia and drip-edge visual inspection',
          'Zero debris left on patios, walkways, or beds',
        ],
        sort_order: 4,
      },
      {
        slug: 'window-washing',
        title: 'Pure-Water Exterior Window Washing',
        short_title: 'Window Washing',
        category: 'exterior',
        summary:
          'Streak-free deionized exterior glass and skylight washing bundled conveniently alongside rooftop solar service.',
        hero_description:
          'Reach high two- and three-story exterior windows and solar skylights from the ground with spot-free pure-water fed poles.',
        starting_price: 0,
        features: [
          'Spot-free mineral-removed water finish',
          'Frames, sills, and roof skylights rinsed clean',
          'Reach up to 3 stories without leaning ladders on trim',
          'Safe around delicate landscaping and pools',
        ],
        sort_order: 5,
      },
    ];

    for (const s of services) {
      await executeSql(
        `INSERT INTO services (slug, title, short_title, category, summary, hero_description, starting_price, features_json, is_active, sort_order)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`,
        [
          s.slug,
          s.title,
          s.short_title,
          s.category,
          s.summary,
          s.hero_description,
          s.starting_price,
          JSON.stringify(s.features),
          s.sort_order,
        ]
      );
    }
  }

  const existingPricing = await queryAll<{ rule_key: string }>('SELECT rule_key FROM pricing');
  if (existingPricing.length === 0) {
    // Owner starts unconfigured (is_owner_configured = 0); public calculator stays hidden until owner enters & publishes real pricing in Admin.
    const rules = [
      {
        rule_key: 'panel_base_rate',
        label: 'Per-Panel Base Rate (USD)',
        category: 'base',
        unit_price: 0,
        min_price: 0,
        multiplier: 1,
        description: 'Base cleaning price per solar module. Enter your real rate in Admin and publish to enable the public calculator.',
      },
      {
        rule_key: 'story_1',
        label: '1-Story Roof Multiplier',
        category: 'height',
        unit_price: 0,
        min_price: 0,
        multiplier: 1.0,
        description: 'Baseline multiplier for ground-level or single-story rooflines.',
      },
      {
        rule_key: 'story_2',
        label: '2-Story Roof Multiplier',
        category: 'height',
        unit_price: 0,
        min_price: 0,
        multiplier: 1.15,
        description: 'Multiplier for two-story McLean homes requiring telescopic reach.',
      },
      {
        rule_key: 'story_3',
        label: '3-Story / High Estate Multiplier',
        category: 'height',
        unit_price: 0,
        min_price: 0,
        multiplier: 1.35,
        description: 'Multiplier for three-story roofs requiring stabilized extended rigging.',
      },
      {
        rule_key: 'access_standard',
        label: 'Standard Access Multiplier',
        category: 'access',
        unit_price: 0,
        min_price: 0,
        multiplier: 1.0,
        description: 'Clear driveway/yard footing and standard roof pitch.',
      },
      {
        rule_key: 'access_moderate',
        label: 'Moderate Slope / Obstacles',
        category: 'access',
        unit_price: 0,
        min_price: 0,
        multiplier: 1.12,
        description: 'Steeper roof planes, dormers, or narrow side-yard ladder placement.',
      },
      {
        rule_key: 'access_steep',
        label: 'Steep Pitch / Complex Canopy',
        category: 'access',
        unit_price: 0,
        min_price: 0,
        multiplier: 1.25,
        description: 'Complex multi-level roofs or dense overhanging branches.',
      },
      {
        rule_key: 'addon_critter_guard',
        label: 'Critter & Squirrel Guard Perimeter',
        category: 'addon',
        unit_price: 0,
        min_price: 0,
        multiplier: 1,
        description: 'Per-panel add-on or minimum perimeter installation charge.',
      },
      {
        rule_key: 'addon_gutter_cleaning',
        label: 'Full Gutter & Downspout Clearing',
        category: 'addon',
        unit_price: 0,
        min_price: 0,
        multiplier: 1,
        description: 'Flat add-on to clear roof gutters during the solar cleaning visit.',
      },
      {
        rule_key: 'addon_window_washing',
        label: 'Pure-Water Exterior Window Wash',
        category: 'addon',
        unit_price: 0,
        min_price: 0,
        multiplier: 1,
        description: 'Flat add-on for exterior pure-water window & skylight rinsing.',
      },
      {
        rule_key: 'range_spread_pct',
        label: 'Estimate Range Spread (%)',
        category: 'config',
        unit_price: 0,
        min_price: 0,
        multiplier: 18,
        description: 'Upper range cushion percentage shown to account for site inspection.',
      },
    ];

    for (const r of rules) {
      await executeSql(
        `INSERT INTO pricing (rule_key, label, category, unit_price, min_price, multiplier, description, is_owner_configured)
         VALUES (?, ?, ?, ?, ?, ?, ?, 0)`,
        [r.rule_key, r.label, r.category, r.unit_price, r.min_price, r.multiplier, r.description]
      );
    }
  }

  const existingPlans = await queryAll<{ slug: string }>('SELECT slug FROM plans');
  if (existingPlans.length === 0) {
    const plans = [
      {
        slug: 'seasonal',
        name: 'Seasonal Wash',
        cadence: 'Single-Season Visit (Spring or Fall)',
        price_label: 'Custom Quote [Configurable in Admin]',
        base_price: 0,
        description:
          'Targeted single-season wash timed right after McLean oak/pine pollen drop or autumn leaf fall. No recurring billing.',
        features: [
          'Full deionized pure-water soft-brush wash',
          'Lower-rail pine needle and leaf clearing',
          'Visual roof & flashing safety check',
          'Before-and-after inspection photos emailed',
        ],
        sort_order: 1,
      },
      {
        slug: 'twice-yearly',
        name: 'Twice Yearly Care',
        cadence: 'Spring (Late May) + Fall (November)',
        price_label: 'Custom Quote [Configurable in Admin]',
        base_price: 0,
        description:
          'Recommended Northern Virginia rhythm keeping panels clear before peak summer sun and after autumn foliage drops. Pay per completed visit only.',
        features: [
          'Two scheduled pure-water cleanings per calendar year',
          'Priority phone reminder before McLean pollen & leaf seasons',
          'Perimeter critter-mesh integrity check each visit',
          'Timestamped photo archive for warranty maintenance records',
        ],
        sort_order: 2,
      },
      {
        slug: 'annual',
        name: 'Annual Inspection & Wash',
        cadence: 'Once Per Year (Scheduled Window)',
        price_label: 'Custom Quote [Configurable in Admin]',
        base_price: 0,
        description:
          'Built for open-exposure roofs in 22101 and 22102 needing dependable yearly cleaning and hardware inspection without subscriptions.',
        features: [
          'Complete pure-water array wash & frame rinse',
          'Bird dropping, sap, and lichen spot treatment',
          'Annual photo report and roof check summary',
          'Preferred scheduling notice—never auto-charged',
        ],
        sort_order: 3,
      },
    ];

    for (const p of plans) {
      await executeSql(
        `INSERT INTO plans (slug, name, cadence, price_label, base_price, description, features_json, is_active, sort_order)
         VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)`,
        [
          p.slug,
          p.name,
          p.cadence,
          p.price_label,
          p.base_price,
          p.description,
          JSON.stringify(p.features),
          p.sort_order,
        ]
      );
    }
  }

  const existingSettings = await queryAll<{ setting_key: string }>('SELECT setting_key FROM settings');
  if (existingSettings.length === 0) {
    const defaults: Record<string, string> = {
      business_name: siteConfig.businessName,
      phone_display: siteConfig.phoneDisplay,
      phone_href: siteConfig.phoneHref,
      service_hours: siteConfig.hours.serviceHours,
      call_hours: siteConfig.hours.callHours,
      weekend_hours: siteConfig.hours.weekendNote,
      after_hours_message: siteConfig.hours.afterHoursMessage,
      service_zips: '22101, 22102',
      verified_address: '',
      badge_licensed: 'false',
      badge_insured: 'false',
      calculator_published: '0',
      social_gbp: '',
      social_facebook: '',
      social_instagram: '',
      social_linkedin: '',
      review_request_sms_template:
        'Hi {NAME}, thank you for choosing McLean Solar Wash! If you were happy with our work on your solar array, we would appreciate a quick review at {REVIEW_LINK}. Reply STOP to opt out.',
      review_request_email_subject: 'Thank you from McLean Solar Wash — How did we do?',
    };
    for (const [k, v] of Object.entries(defaults)) {
      await executeSql('INSERT INTO settings (setting_key, setting_value) VALUES (?, ?)', [k, v]);
    }
  }
}
