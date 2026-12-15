export type FormPurpose =
  | 'Quote / Call-Back Request'
  | 'Booking'
  | 'Review'
  | 'Complaint'
  | 'Other';

export const FORM_PURPOSES: FormPurpose[] = [
  'Quote / Call-Back Request',
  'Booking',
  'Review',
  'Complaint',
  'Other',
];

export interface NeighborhoodProfile {
  slug: string;
  name: string;
  zip: '22101' | '22102';
  title: string;
  metaDescription: string;
  headline: string;
  summary: string;
  canopyAndPollen: string;
  roofArchitecture: string;
  cleaningGuidance: string;
  localQuestions: { q: string; a: string }[];
  projectNote: string;
  primaryServiceSlug: string;
  primaryServiceLabel: string;
}

export interface BlogArticle {
  slug: string;
  title: string;
  metaTitle: string;
  metaDescription: string;
  category: string;
  readTime: string;
  publishedLabel: string;
  targetServiceSlug: string;
  targetServiceLabel: string;
  excerpt: string;
  sections: { heading: string; paragraphs: string[]; bullets?: string[] }[];
}

export const siteConfig = {
  businessName: 'McLean Solar Wash',
  legalEntityPlaceholder: 'McLean Solar Wash LLC [Placeholder Legal Entity]',
  tagline: 'Deionized Pure-Water Solar Panel Cleaning in McLean, VA',
  // Safe 555-01XX range placeholder until production business line is connected
  phoneDisplay: '(703) 555-0148',
  phoneHref: 'tel:+17035550148',
  // Outbound automated emails ONLY — never exposed as a customer support mailto link
  outboundEmail: 'noreply@mcleansolarwash.com',
  domain: 'https://mcleansolarwash.com',
  verifiedAddress: null as {
    street?: string;
    city: string;
    state: string;
    postalCode: string;
  } | null,
  hours: {
    serviceHours: 'Mon–Sat, 7:30 AM – 6:00 PM EST/EDT',
    callHours: 'Mon–Sat, 8:00 AM – 6:30 PM ET',
    weekendNote: 'Sunday emergency call-backs reviewed Monday morning',
    afterHoursMessage:
      'Outside call hours? Leave your details in the form and we will call you back during the next call window.',
    callbackExpectation:
      'A McLean technician will call you back within 1 business hour during call hours (or at 8:00 AM next business morning if submitted after hours).',
  },
  serviceArea: {
    city: 'McLean',
    county: 'Fairfax County',
    state: 'VA',
    stateFull: 'Virginia',
    zips: ['22101', '22102'] as const,
    areaLabel: 'McLean, VA (Fairfax County — ZIP 22101 & 22102)',
  },
  socialLinks: {
    googleBusinessProfile: '',
    facebook: '',
    instagram: '',
    linkedin: '',
  },
  verifiedBadges: {
    licensed: false,
    insured: false,
    licenseNumberPlaceholder: '[License Number Placeholder — Set in Admin Settings once verified]',
    insurancePolicyPlaceholder: '[COI Carrier & Policy Placeholder — Set in Admin Settings once verified]',
  },
  colors: {
    navy: '#0F172A',
    gold: '#F59E0B',
    emerald: '#10B981',
    white: '#FFFFFF',
    lightGray: '#F8FAFC',
  },
  tcpaConsentText: 'I agree to be contacted by phone, text or email about my request',
  images: {
    hero: {
      src: '/images/solar-panel-cleaning-mclean-va-hero.webp',
      width: 1376,
      height: 768,
      alt: 'Solar panel array on a McLean VA architectural residence gleaming in morning light after pure-water cleaning',
    },
    before: {
      src: '/images/solar-panel-cleaning-mclean-va-before.webp',
      width: 1200,
      height: 896,
      alt: 'Illustrative close-up of residential solar panel coated in Virginia tree pollen, bird droppings, and organic dust',
    },
    after: {
      src: '/images/solar-panel-cleaning-mclean-va-after.webp',
      width: 1200,
      height: 896,
      alt: 'Illustrative close-up of clean streak-free solar panel array after deionized pure-water soft-brush rinse',
    },
    deionizedWash: {
      src: '/images/deionized-pure-water-solar-wash-mclean.webp',
      width: 1200,
      height: 896,
      alt: 'Solar-safe telescopic soft-bristle water-fed brush cleaning panels with spot-free deionized pure water',
    },
    critterGuard: {
      src: '/images/solar-panel-critter-guard-mclean-va.webp',
      width: 1200,
      height: 896,
      alt: 'PVC-coated stainless steel critter guard mesh installed around rooftop solar array perimeter to block squirrels and birds',
    },
    commercialArray: {
      src: '/images/commercial-solar-panel-cleaning-mclean-va.webp',
      width: 1376,
      height: 768,
      alt: 'Commercial flat-roof rooftop solar panel installation in McLean VA Tysons corridor',
    },
  },
  calculatorDefaults: {
    minPanels: 4,
    maxPanels: 160,
    defaultPanels: 20,
    minFloorPlaceholderNote: 'Owner must publish real pricing in Admin before the public calculator becomes visible.',
  },
  faqs: [
    {
      q: 'How much does solar panel cleaning cost in McLean, VA?',
      a: 'Most single-family homes in 22101 and 22102 fall into a tiered price range driven by total panel count, roof story height (1–3 stories), roof pitch/accessibility, and optional add-ons like critter guards or gutter clearing. Request a free phone estimate or use our Instant Quote Calculator once published pricing is active—no work proceeds without your verbal approval.',
    },
    {
      q: 'Does solar panel cleaning void my manufacturer warranty?',
      a: 'Manufacturer warranty terms vary by brand and installer, so we always advise checking your specific panel warranty documentation first. Most Tier-1 manufacturers permit soft-bristle, non-abrasive, low-pressure cleaning with demineralized or deionized water and prohibit harsh detergents, solvents, or high-pressure washers.',
    },
    {
      q: 'How often should solar panels be cleaned in Northern Virginia?',
      a: 'In McLean and Fairfax County, we generally recommend two cleanings per year—late spring after the heavy April–May oak and pine pollen drop, and late fall after autumn leaves and acorn debris clear. Heavily wooded lots near Langley or Scotts Run may benefit from seasonal rinsing.',
    },
    {
      q: 'Why do you use deionized pure water instead of tap water or soap?',
      a: 'Fairfax County tap water contains dissolved calcium and magnesium minerals that dry into cloudy hard-water spots under direct sun, and soaps can leave sticky film or harm panel coatings. Deionized pure water strips minerals below 10 parts per million so glass dries spotless with zero chemicals.',
    },
    {
      q: 'Can you use a pressure washer on solar panels?',
      a: 'Never. High-pressure water jets can force moisture past frame gaskets, crack micro-crystalline silicon cells, strip anti-reflective glass coatings, and void warranties. We strictly use low-pressure water-fed soft nylon brushes.',
    },
    {
      q: 'Why does solar output often dip in spring around McLean?',
      a: 'April and May bring thick yellow oak, pine, and tulip poplar pollen across McLean, followed by sticky tree sap and nesting birds. A uniform film of pollen and bird droppings shades glass cells until rainfall—and sticky organic residue often will not wash away with rain alone.',
    },
    {
      q: 'How do squirrel and bird critter guards protect a solar array?',
      a: 'Gray squirrels and pigeons nest underneath the warm, sheltered clearance under solar panels, piling dried leaves and chewing exposed DC home-run wiring. We fasten PVC-coated galvanized steel mesh with non-penetrating anodized J-clips—never drilling into panel frames.',
    },
    {
      q: 'How long does a typical McLean residential cleaning take?',
      a: 'A standard 15-to-30 panel home typically takes 60 to 90 minutes from roof safety setup and array inspection through spot-free deionized rinsing and before/after photo documentation. Critter guard installation usually requires half a day.',
    },
    {
      q: 'Do you service commercial and flat-roof solar arrays in McLean and Tysons?',
      a: 'Yes. We clean commercial, office-park, school, and HOA flat-roof ballasted or tilted arrays in McLean and along the Route 123 / Tysons border corridor, offering off-peak scheduling, multi-row brush systems, and itemized maintenance reports.',
    },
    {
      q: 'Are estimates free, and how does scheduling work?',
      a: 'Yes—estimates are completely free with no obligation. Submit the request form or call us directly during call hours. Selected dates and times on the form are preferences only; the owner reviews roof access and confirms your exact window by phone.',
    },
    {
      q: 'When is peak tree pollen season in McLean, VA?',
      a: 'Northern Virginia experiences its heaviest tree pollen between late March and mid-May (maple, birch, oak, and pine), followed by summer grass pollen and fall foliage debris. Scheduling a late-May cleaning removes the stubborn yellow film once trees finish pollinating.',
    },
    {
      q: 'How can I tell if my solar panels actually need cleaning?',
      a: 'From the driveway or an upper window, look for yellow pollen haze, opaque white bird spots, dark lichen patches, or leaf buildup along lower frame rails. You may also notice individual microinverter alerts in your monitoring app showing shaded panels.',
    },
    {
      q: 'Do you clean solar panels during winter in McLean?',
      a: 'Yes, on mild, above-freezing days when ambient temperatures exceed 40°F so water cannot freeze onto glass or create icy footing. We never chip ice or apply hot water to cold solar glass, which can cause thermal shock.',
    },
    {
      q: 'Do you serve neighborhoods outside ZIP 22101 and 22102?',
      a: 'Our dedicated crew routes exclusively within McLean, VA (22101 and 22102), covering Langley, Chesterbrook, Woodside Estates, Salona Village, and the McLean-Tysons border so we maintain fast response times. Call us to check if a borderline Fairfax property qualifies.',
    },
  ],
  neighborhoods: [
    {
      slug: 'langley',
      name: 'Langley',
      zip: '22101',
      title: 'Solar Panel Cleaning in Langley, McLean VA (22101) | McLean Solar Wash',
      metaDescription:
        'Pure-water solar panel cleaning and squirrel guard installation in Langley, McLean VA 22101. Safe care for estate roofs beneath mature oak canopy.',
      headline: 'Solar Panel Cleaning in Langley, McLean VA (22101)',
      summary:
        'Custom estate homes along Georgetown Pike and near the Potomac River bluffs face dense hardwood canopy, sap drift, and aggressive squirrel nesting.',
      canopyAndPollen:
        'Mature white oaks, tulip poplars, and river pines bordering Langley drop heavy April pollen, fine sticky aphid honeydew in June, and dense autumn leaf litter around array brackets.',
      roofArchitecture:
        'Many Langley residences combine steep architectural shingle planes, standing-seam metal accents, and elevated 2.5-to-3 story rooflines requiring stabilized water-fed reach rather than walking directly on panels.',
      cleaningGuidance:
        'We inspect standing-seam clamps and skirt clearances, soften baked sap with pure warm-ambient deionized water, and check conduit runs beneath south-facing dormers.',
      localQuestions: [
        {
          q: 'Can you clean panels above a slate or standing-seam metal roof in Langley?',
          a: 'Yes. Using long-reach carbon-fiber water-fed poles and padded ladder stabilizers keeps heavy foot traffic off delicate slate or seam ribs whenever roofline access permits.',
        },
        {
          q: 'Are squirrels common around Georgetown Pike solar arrays?',
          a: 'Heavily wooded lots in 22101 experience frequent squirrel traffic along roof ridges. Non-penetrating perimeter mesh prevents nesting and wire chewing beneath low-profile rails.',
        },
      ],
      projectNote:
        '[Placeholder — Verified Langley before/after project documentation will appear here once homeowner photo consent is logged.]',
      primaryServiceSlug: 'residential-cleaning',
      primaryServiceLabel: 'Residential Solar Cleaning',
    },
    {
      slug: 'chesterbrook',
      name: 'Chesterbrook',
      zip: '22101',
      title: 'Solar Panel Cleaning in Chesterbrook, McLean VA (22101) | McLean Solar Wash',
      metaDescription:
        'Spot-free solar panel washing and gutter clearing in Chesterbrook, McLean VA 22101. Gentle pure-water cleaning for two-story suburban homes.',
      headline: 'Solar Panel Cleaning in Chesterbrook, McLean VA (22101)',
      summary:
        'Established cul-de-sacs off Kirbys Road and Chesterbrook Road feature mature shade trees and south-west arrays prone to spring pollen and gutter overflow.',
      canopyAndPollen:
        'Established maple, dogwood, and oak yards in Chesterbrook coat panels in sticky catkins and pollen husks every spring, followed by summer bird activity along ridge vents.',
      roofArchitecture:
        'Typical Chesterbrook properties feature two-story asphalt shingle roofs, detached garages, and porch additions where gutter valleys run directly below the lower solar row.',
      cleaningGuidance:
        'Combining a late-May deionized solar wash with spring gutter debris removal prevents dirty roof runoff from splashing back onto bottom frames.',
      localQuestions: [
        {
          q: 'Do you clean gutters at the same visit as solar panels in Chesterbrook?',
          a: 'Yes. Bundling gutter clearing with a solar wash avoids double roof-access setup and clears oak tassels stuck in downspouts.',
        },
        {
          q: 'Is tap water okay on Chesterbrook roofs?',
          a: 'Public water leaves white mineral rings as soon as the afternoon sun heats the glass. Our multi-stage DI resin filters water near 0 TDS for streak-free evaporation.',
        },
      ],
      projectNote:
        '[Placeholder — Verified Chesterbrook case notes will be published once owner review & photo permission are recorded.]',
      primaryServiceSlug: 'gutter-cleaning',
      primaryServiceLabel: 'Gutter Cleaning Add-On',
    },
    {
      slug: 'woodside-estates',
      name: 'Woodside Estates',
      zip: '22102',
      title: 'Solar Panel Cleaning in Woodside Estates, McLean VA (22102) | McLean Solar Wash',
      metaDescription:
        'Deionized solar panel cleaning and bird proofing in Woodside Estates, McLean VA 22102. Tailored care for large multi-plane residential arrays.',
      headline: 'Solar Panel Cleaning in Woodside Estates, McLean VA (22102)',
      summary:
        'Expansive homes in Woodside Estates often run 30 to 60+ panels across multiple roof faces surrounded by tall pines and deciduous borders.',
      canopyAndPollen:
        'Pine needles and heavy pine pollen collect in the narrow seam between panel frames and shingles, creating organic dams that hold moisture and encourage moss growth.',
      roofArchitecture:
        'Multi-gable 2-to-3 story roofs with steep pitches and multiple inverter arrays require documented per-plane safety plans and careful hose management.',
      cleaningGuidance:
        'We flush trapped pine needles out from under lower array edges, softly scrub organic film with nylon bristles, and inspect flashing boots during the visual photo check.',
      localQuestions: [
        {
          q: 'Can you handle 40+ panel systems split across front and rear roof slopes?',
          a: 'Yes. We track each roof plane separately and provide visual before/after photos across both street-facing and rear arrays.',
        },
        {
          q: 'How do you protect landscaping below steep Woodside rooflines?',
          a: 'Because we use pure deionized water with zero soaps or bleach, runoff is completely safe for ornamentals, Koi ponds, and turf.',
        },
      ],
      projectNote:
        '[Placeholder — Verified Woodside Estates array report will appear after owner authorization.]',
      primaryServiceSlug: 'critter-guards',
      primaryServiceLabel: 'Critter & Squirrel Guards',
    },
    {
      slug: 'salona-village',
      name: 'Salona Village',
      zip: '22101',
      title: 'Solar Panel Cleaning in Salona Village, McLean VA (22101) | McLean Solar Wash',
      metaDescription:
        'Solar panel washing and exterior window cleaning in Salona Village, McLean VA 22101. Quiet residential care near downtown McLean.',
      headline: 'Solar Panel Cleaning in Salona Village, McLean VA (22101)',
      summary:
        'Close-in McLean homes around Salona Village receive both airborne dust from Dolley Madison Blvd traffic and dense urban tree pollen.',
      canopyAndPollen:
        'Urban particulate soot blends with spring tree pollen near Route 123, creating a slightly oily residue that rain alone tends to smear along panel edges.',
      roofArchitecture:
        'Salona Village includes brick Colonials, renovated Cape Cods, and modern infills where second-story skylights and exterior windows sit adjacent to rooftop solar.',
      cleaningGuidance:
        'Pure deionized water cuts road dust cleanly without detergents, making it natural to pair solar panel cleaning with exterior second-story window washing.',
      localQuestions: [
        {
          q: 'Can you wash exterior windows using the same pure-water system?',
          a: 'Yes. Our water-fed pure-water poles rinse window panes and frames completely spot-free without leaving soap streaks on brick trim.',
        },
        {
          q: 'How quickly can you schedule a Salona Village home?',
          a: 'Because Salona Village is right in central 22101, we often accommodate mid-week phone requests within a few business days.',
        },
      ],
      projectNote:
        '[Placeholder — Verified Salona Village project details pending approved homeowner record.]',
      primaryServiceSlug: 'window-washing',
      primaryServiceLabel: 'Pure-Water Window Washing',
    },
    {
      slug: 'tysons-border',
      name: 'Tysons Border Area',
      zip: '22102',
      title: 'Solar Panel Cleaning near Tysons Border, McLean VA (22102) | McLean Solar Wash',
      metaDescription:
        'Residential & commercial solar panel cleaning along the McLean–Tysons 22102 corridor. Spot-free maintenance for flat and pitched arrays.',
      headline: 'Solar Panel Cleaning in the McLean–Tysons Border Area (22102)',
      summary:
        'Properties bordering Tysons Corner and Pimmit Hills experience construction dust, highway particulates, and urban bird roosting across commercial and residential arrays.',
      canopyAndPollen:
        'Ongoing mid-rise construction and Route 7 / I-495 air currents deposit fine concrete dust and exhaust film alongside seasonal tree pollen in 22102.',
      roofArchitecture:
        'Mix of residential pitched shingle roofs in 22102 neighborhoods and flat-roof commercial/HOA TPO arrays requiring tilt-rack aisle navigation.',
      cleaningGuidance:
        'Fine masonry dust scratches dry glass if wiped carelessly. We thoroughly pre-flood panels with filtered deionized water before touching glass with soft bristles.',
      localQuestions: [
        {
          q: 'Will construction dust near Tysons scratch solar glass during cleaning?',
          a: 'Not when pre-flushed properly. High-flow pure water lifts abrasive grit off the glass surface before soft bristles make gentle contact.',
        },
        {
          q: 'Do you service small commercial rooftops near Tysons 22102?',
          a: 'Yes—we maintain commercial arrays, office roofs, and townhome community installations inside the 22102 boundary.',
        },
      ],
      projectNote:
        '[Placeholder — Verified 22102 commercial and residential project reports will be added once verified.]',
      primaryServiceSlug: 'commercial-cleaning',
      primaryServiceLabel: 'Commercial Solar Cleaning',
    },
  ] as NeighborhoodProfile[],
  blogPosts: [
    {
      slug: 'solar-panel-cleaning-cost-mclean-va',
      title: 'How Much Does Solar Panel Cleaning Cost in McLean, VA?',
      metaTitle: 'Solar Panel Cleaning Cost Guide McLean VA | McLean Solar Wash',
      metaDescription:
        'Understand what drives solar panel cleaning pricing in McLean, VA (22101 & 22102): panel count, roof stories, pitch, and critter guard options.',
      category: 'Pricing & Planning',
      readTime: '4 min read',
      publishedLabel: 'Updated 2026',
      targetServiceSlug: 'pricing',
      targetServiceLabel: 'Pricing & Quote Calculator',
      excerpt:
        'A transparent breakdown of the factors that shape residential and commercial solar panel cleaning estimates across 22101 and 22102.',
      sections: [
        {
          heading: 'What Actually Drives Estimate Ranges in McLean',
          paragraphs: [
            'Pricing in Northern Virginia is rarely a single flat number because roof architecture varies dramatically between a single-story rambler and a three-story custom estate.',
            'Estimators weigh four real site variables: total module count, roof story height (1 to 3 stories), ground-to-ridge ladder accessibility, and whether stubborn sap, lichen, or nesting debris must be cleared.',
          ],
          bullets: [
            'Panel count: determines brush time and deionized resin consumption.',
            'Roof stories & pitch: steeper 2-to-3 story McLean roofs require additional safety rigging and telescopic carbon-fiber poles.',
            'Bundled care: pairing gutter clearing or exterior windows during one visit trims repeat setup labor.',
          ],
        },
        {
          heading: 'Why Exact Quotes Are Confirmed by Phone',
          paragraphs: [
            'Online price ranges give a reliable ballpark, while a brief phone review lets our technician confirm awning obstructions, gated driveways, and tree overhang before committing to a firm number.',
          ],
        },
      ],
    },
    {
      slug: 'how-often-clean-solar-panels-northern-virginia',
      title: 'How Often Should You Clean Solar Panels in Northern Virginia?',
      metaTitle: 'Solar Panel Cleaning Frequency in Virginia | McLean Solar Wash',
      metaDescription:
        'Learn how Northern Virginia tree pollen, summer storms, and autumn leaves determine how frequently McLean solar panels should be washed.',
      category: 'Maintenance Rhythm',
      readTime: '4 min read',
      publishedLabel: 'Updated 2026',
      targetServiceSlug: 'maintenance-plans',
      targetServiceLabel: 'Solar Maintenance Plans',
      excerpt:
        'Rain helps dust, yet misses sticky oak pollen, sap, and baked bird droppings. Here is a practical Northern Virginia schedule.',
      sections: [
        {
          heading: 'Why Rain Alone Does Not Keep Panels Clean in Fairfax County',
          paragraphs: [
            'Light rain often acts like windshields without wipers: it turns atmospheric dust and pollen into muddy streaks along the bottom aluminum frame rail.',
            'Over months, organic grime bakes under summer UV rays and encourages fine moss or lichen along glass corners.',
          ],
        },
        {
          heading: 'Annual vs. Twice-Yearly Care',
          paragraphs: [
            'Open, breezy roofs with minimal tree overhang often do well with one thorough annual cleaning each late spring. Heavily wooded McLean parcels near Langley, Great Falls borders, or Scotts Run benefit strongly from spring and late-fall cleanings.',
          ],
        },
      ],
    },
    {
      slug: 'mclean-pollen-season-solar-panels',
      title: 'McLean Pollen Season Guide: Protecting Spring Solar Output',
      metaTitle: 'McLean VA Pollen Season Solar Panel Care | McLean Solar Wash',
      metaDescription:
        'Timing your spring solar panel wash in McLean, VA after peak oak, pine, and poplar pollen drop avoids paying to clean panels twice.',
      category: 'Seasonal Care',
      readTime: '4 min read',
      publishedLabel: 'Updated 2026',
      targetServiceSlug: 'residential-cleaning',
      targetServiceLabel: 'Residential Solar Cleaning',
      excerpt:
        'Timing matters in Fairfax County: wash too early in April and yellow tree dust returns days later; clean in mid-to-late May for peak summer sun.',
      sections: [
        {
          heading: 'Fairfax County’s Spring Pollen Wave',
          paragraphs: [
            'Between late March and mid-May, Northern Virginia tree canopies release waves of birch, maple, oak, and dense pine pollen. That yellow coating diffuses incoming sunlight across glass arrays.',
          ],
        },
        {
          heading: 'The Ideal Spring Wash Window',
          paragraphs: [
            'Scheduling residential cleaning during the second half of May clears accumulated spring pollen and sticky tree sap right as longer June daylight hours arrive.',
          ],
        },
      ],
    },
    {
      slug: 'squirrel-damage-prevention-solar-panels-mclean',
      title: 'Preventing Squirrel & Bird Damage Under McLean Solar Panels',
      metaTitle: 'Squirrel Proofing Solar Panels McLean VA | McLean Solar Wash',
      metaDescription:
        'How Eastern gray squirrels and pigeons nest under McLean solar arrays—and how non-penetrating PVC-coated mesh stops chewed wiring.',
      category: 'Wildlife Protection',
      readTime: '5 min read',
      publishedLabel: 'Updated 2026',
      targetServiceSlug: 'critter-guards',
      targetServiceLabel: 'Critter & Squirrel Guards',
      excerpt:
        'Wooded McLean roofs offer sheltered microclimates that attract squirrels and pigeons. Perimeter steel mesh secures the gap safely without drilling.',
      sections: [
        {
          heading: 'Why Squirrels Target Rooftop Arrays',
          paragraphs: [
            'The three-to-five inch clearance beneath solar modules blocks hawks and cold wind while gathering dry leaves—an inviting nest site right next to insulated DC leads.',
            'Chewed optimizer cables or stripped trunk lines frequently trigger arc-fault shutdowns that standard cleaning cannot fix alone.',
          ],
        },
        {
          heading: 'Non-Penetrating Critter Mesh Installation',
          paragraphs: [
            'We clear existing debris, sanitize affected roof surfaces, and attach black PVC-coated 1/2-inch steel mesh around the perimeter using anodized J-hooks that clamp firmly without piercing module frames.',
          ],
        },
      ],
    },
    {
      slug: 'deionized-pure-water-solar-cleaning-explained',
      title: 'Why Deionized Pure Water Is the Standard for Solar Glass',
      metaTitle: 'Deionized Water Solar Panel Cleaning Explained | McLean Solar Wash',
      metaDescription:
        'Discover why mineral-free deionized water leaves solar panels completely spot-free with zero soap film or hard-water calcium scaling.',
      category: 'Method & Science',
      readTime: '3 min read',
      publishedLabel: 'Updated 2026',
      targetServiceSlug: 'residential-cleaning',
      targetServiceLabel: 'Residential Solar Cleaning',
      excerpt:
        'Glass anti-reflective coatings are sensitive to both hard tap minerals and household soaps. Here is how ion-exchange filtration works.',
      sections: [
        {
          heading: 'What Happens When Tap Water Evaporates on Hot Glass',
          paragraphs: [
            'Ordinary municipal water leaves dissolved calcium and magnesium behind as cloudy white scale, which scatters light and gradually traps fresh dust.',
          ],
        },
        {
          heading: 'Zero Chemicals, Spot-Free Rinse',
          paragraphs: [
            'Mixed-bed deionized resin tanks strip dissolved ions prior to reaching our water-fed soft nylon brushes. Once dirt and droppings are agitated away, the final pure-water rinse dries crystal clear.',
          ],
        },
      ],
    },
    {
      slug: 'solar-panel-cleaning-manufacturer-warranty-guide',
      title: 'Solar Panel Warranties & Cleaning: What Homeowners Need to Know',
      metaTitle: 'Solar Panel Warranty & Cleaning Guide | McLean Solar Wash',
      metaDescription:
        'Check your solar panel manufacturer guidelines before washing: why pressure washers and abrasive detergents risk voiding warranty coverage.',
      category: 'Warranties & Safety',
      readTime: '4 min read',
      publishedLabel: 'Updated 2026',
      targetServiceSlug: 'faq',
      targetServiceLabel: 'Read Solar Cleaning FAQ',
      excerpt:
        'Terms vary across panel brands, so always check your manual. Gentle water, soft bristles, and zero high pressure align with most care sheets.',
      sections: [
        {
          heading: 'What Panel Manufacturers Typically Prohibit',
          paragraphs: [
            'Nearly every major solar brand advises against pressure washers, abrasive scouring pads, harsh solvents, ammonia glass sprays, and walking directly across panel glass.',
          ],
        },
        {
          heading: 'Always Verify Your Own Brand Spec Sheet',
          paragraphs: [
            'We encourage homeowners to review their specific module care PDF or installer terms. Our process uses only soft bristles, mild ambient water, and documented pure-water rinsing.',
          ],
        },
      ],
    },
    {
      slug: 'signs-your-solar-panels-need-cleaning',
      title: '7 Signs Your McLean Solar Panels Are Due for a Cleaning',
      metaTitle: 'Signs Your Solar Panels Need Cleaning | McLean Solar Wash',
      metaDescription:
        'Spot pollen haze, bird droppings, bottom-edge grime, and squirrel debris from the ground before buildup bakes into your solar glass.',
      category: 'Inspection',
      readTime: '4 min read',
      publishedLabel: 'Updated 2026',
      targetServiceSlug: 'residential-cleaning',
      targetServiceLabel: 'Residential Solar Cleaning',
      excerpt:
        'You do not need to climb on your roof to tell whether pollen, sap, or bird droppings are blocking sunlight—look for these seven clear signs.',
      sections: [
        {
          heading: 'Visual Cues From the Ground or Upper Windows',
          paragraphs: [
            'Check your panels in low morning or late afternoon light when oblique glare highlights surface dust and film clearly.',
          ],
          bullets: [
            'Yellowish haze lingering days after a spring storm.',
            'Thick white or dark bird droppings near roof ridges or vents.',
            'Grimy brown mud bands along the bottom metal lip of tilted rows.',
            'Leaves, acorns, or pine needles wedged beneath the array skirt.',
            'Blackened tree sap speckles beneath overhanging oaks or maples.',
            'Nesting twigs or chewed acorns spotted near roof gutters.',
            'Visible contrast between shaded corners and adjacent glass panes.',
          ],
        },
      ],
    },
    {
      slug: 'winter-snow-care-solar-panels-virginia',
      title: 'Winter & Snow Care for Solar Panels in Northern Virginia',
      metaTitle: 'Winter Solar Panel Care McLean VA | McLean Solar Wash',
      metaDescription:
        'Safe winter care for Virginia solar arrays: why you should avoid scraping snow or spraying hot water on freezing photovoltaic glass.',
      category: 'Seasonal Care',
      readTime: '3 min read',
      publishedLabel: 'Updated 2026',
      targetServiceSlug: 'maintenance-plans',
      targetServiceLabel: 'Maintenance Plans',
      excerpt:
        'McLean winters bring freeze-thaw cycles and occasional sleet. Protecting glass coatings means letting snow melt naturally and cleaning only above freezing.',
      sections: [
        {
          heading: 'Never Use Metal Scrapers, Salt, or Hot Water',
          paragraphs: [
            'Dragging ice rakes across frosted modules easily scratches anti-reflective coatings, while hot water risks thermal shock cracking.',
          ],
        },
        {
          heading: 'Winter Wash Scheduling Above 40°F',
          paragraphs: [
            'Mild 45°F+ Virginia winter afternoons allow safe pure-water washing to clear mud, ash, or autumn residue without icing risks.',
          ],
        },
      ],
    },
    {
      slug: 'commercial-solar-maintenance-checklist-mclean',
      title: 'Commercial Solar Maintenance Checklist for McLean & Tysons Facilities',
      metaTitle: 'Commercial Solar Maintenance Checklist VA | McLean Solar Wash',
      metaDescription:
        'Facility manager checklist for flat-roof commercial solar panel cleaning, drain checks, and visual documentation in McLean & Tysons.',
      category: 'Commercial',
      readTime: '5 min read',
      publishedLabel: 'Updated 2026',
      targetServiceSlug: 'commercial-cleaning',
      targetServiceLabel: 'Commercial Solar Cleaning',
      excerpt:
        'Multi-row commercial and HOA rooftops require coordinated shutoff awareness, perimeter dust management, and organized photo records.',
      sections: [
        {
          heading: 'Pre-Service Coordination for Facility Teams',
          paragraphs: [
            'Commercial wash scheduling begins with roof access coordination, ballast/membrane walk-path review, and safe water-supply hookups.',
          ],
          bullets: [
            'Coordinate HVAC shutoff/intake precautions near wash zones.',
            'Check scuppers and roof drains before flushing row aisles.',
            'Inspect inter-row conduit trays for loose zip-ties or UV damage.',
            'Archive timestamped before-and-after zone photos for asset records.',
          ],
        },
      ],
    },
    {
      slug: 'before-after-solar-cleaning-case-studies-mclean',
      title: 'McLean Before & After Solar Cleaning Case Studies (Verified Archive)',
      metaTitle: 'McLean Solar Cleaning Case Studies | McLean Solar Wash',
      metaDescription:
        'Before-and-after solar cleaning project documentation structure for McLean, VA homeowners. Verified real projects are added only with owner consent.',
      category: 'Project Archive',
      readTime: '3 min read',
      publishedLabel: 'Template Archive',
      targetServiceSlug: 'gallery',
      targetServiceLabel: 'View Project Gallery',
      excerpt:
        'We never publish fabricated case studies. This template explains how verified local project reports are documented once homeowner approval is obtained.',
      sections: [
        {
          heading: 'How Every Verified Project Is Documented',
          paragraphs: [
            'Each verified McLean project record logs ZIP sector (22101 or 22102), service type completed, roof condition notes, and paired before/after photographs stripped of GPS location metadata.',
            'Placeholder note: Real homeowner project entries will replace illustrative references as signed photo releases are saved.',
          ],
        },
      ],
    },
  ] as BlogArticle[],
  redirects301: {
    '/solar-panel-cleaning-mclean-va': '/',
    '/solar-panel-cleaning-mclean-va/': '/',
    '/residential-solar-cleaning-mclean-va': '/residential-cleaning',
    '/commercial-solar-cleaning-mclean-va': '/commercial-cleaning',
    '/critter-guard-installation-mclean-va': '/critter-guards',
    '/solar-panel-cleaning-22101': '/service-areas',
    '/solar-panel-cleaning-22102': '/service-areas',
  } as Record<string, string>,
};
