export type CategoryGroup = 'desktop' | 'laptop';

export interface CategoryDefinition {
  slug: string;
  name: string;
  group: CategoryGroup;
  description: string;
  specHints: string[];
}

export const PRODUCT_CATEGORIES: CategoryDefinition[] = [
  // Desktop Components
  {
    slug: 'desktop-cpus',
    name: 'CPUs / Processors',
    group: 'desktop',
    description: 'Tested used Intel Core and AMD Ryzen desktop processors.',
    specHints: ['Socket', 'Cores / Threads', 'Base / Boost Clock', 'TDP', 'Architecture'],
  },
  {
    slug: 'desktop-gpus',
    name: 'GPUs / Graphics Cards',
    group: 'desktop',
    description: 'Benchmark-tested NVIDIA GeForce and AMD Radeon graphics cards.',
    specHints: ['VRAM', 'Memory Type', 'Power Connector', 'Recommended PSU', 'Display Outputs'],
  },
  {
    slug: 'desktop-motherboards',
    name: 'Motherboards',
    group: 'desktop',
    description: 'Pre-owned ATX, mATX, and ITX motherboards across Intel and AMD sockets.',
    specHints: ['Socket', 'Chipset', 'Form Factor', 'RAM Generation', 'M.2 Slots'],
  },
  {
    slug: 'desktop-ram',
    name: 'RAM',
    group: 'desktop',
    description: 'MemTest-checked DDR3, DDR4, and DDR5 desktop memory modules and kits.',
    specHints: ['Capacity', 'RAM Generation', 'Speed (MHz)', 'CAS Latency', 'Module Count'],
  },
  {
    slug: 'desktop-ssd',
    name: 'SSD',
    group: 'desktop',
    description: 'Health-verified NVMe M.2 and 2.5" SATA solid-state drives.',
    specHints: ['Capacity', 'Interface', 'Form Factor', 'Health %', 'Read / Write Speed'],
  },
  {
    slug: 'desktop-hdd',
    name: 'HDD',
    group: 'desktop',
    description: 'SMART-inspected 3.5" SATA hard disk drives for mass storage.',
    specHints: ['Capacity', 'RPM', 'Cache', 'Interface', 'Health %'],
  },
  {
    slug: 'desktop-psus',
    name: 'Power Supplies',
    group: 'desktop',
    description: 'Load-checked modular and non-modular desktop PSUs.',
    specHints: ['Wattage', 'Efficiency Rating', 'Modularity', 'PCIe Cables', 'Form Factor'],
  },
  {
    slug: 'desktop-cases',
    name: 'PC Cases',
    group: 'desktop',
    description: 'Second-hand ATX, mid-tower, and compact desktop chassis.',
    specHints: ['Form Factor', 'Max GPU Length', 'Side Panel', 'Included Fans'],
  },
  {
    slug: 'desktop-cooling-systems',
    name: 'Cooling Systems',
    group: 'desktop',
    description: 'Complete desktop thermal solutions and radiator assemblies.',
    specHints: ['Type', 'Socket Support', 'Radiator Size', 'Connector'],
  },
  {
    slug: 'desktop-cpu-coolers',
    name: 'CPU Coolers',
    group: 'desktop',
    description: 'Used tower air coolers and OEM heatsinks.',
    specHints: ['Socket Support', 'Height', 'Fan Size', 'Heatpipes'],
  },
  {
    slug: 'desktop-liquid-cooling',
    name: 'Liquid Cooling',
    group: 'desktop',
    description: 'Inspected 120mm, 240mm, and 360mm AIO liquid coolers.',
    specHints: ['Radiator Size', 'Socket Support', 'Pump Connector', 'Fans Included'],
  },
  {
    slug: 'desktop-case-fans',
    name: 'Case Fans',
    group: 'desktop',
    description: 'Tested 120mm and 140mm PWM and DC chassis fans.',
    specHints: ['Size (mm)', 'Connector', 'RPM Range', 'Quantity'],
  },
  {
    slug: 'desktop-other',
    name: 'Other Internal Components',
    group: 'desktop',
    description: 'Used PCIe adapters, risers, sound cards, and internal desktop hardware.',
    specHints: ['Interface', 'Compatibility', 'Model Number'],
  },
  // Laptop Components
  {
    slug: 'laptop-motherboards',
    name: 'Laptop Motherboards',
    group: 'laptop',
    description: 'Model-matched used laptop system boards.',
    specHints: ['Laptop Compatibility', 'Integrated CPU', 'GPU Type', 'Part Number'],
  },
  {
    slug: 'laptop-processors',
    name: 'Laptop Processors',
    group: 'laptop',
    description: 'Pull-tested socketed mobile processors.',
    specHints: ['Socket', 'Cores / Threads', 'TDP', 'Laptop Compatibility'],
  },
  {
    slug: 'laptop-ram',
    name: 'Laptop RAM',
    group: 'laptop',
    description: 'Tested DDR3L, DDR4, and DDR5 SO-DIMM memory modules.',
    specHints: ['Capacity', 'RAM Generation', 'Speed (MHz)', 'Form Factor'],
  },
  {
    slug: 'laptop-storage',
    name: 'Laptop SSD / HDD',
    group: 'laptop',
    description: '2.5" drives and M.2 2242/2280 SSDs pulled from working laptops.',
    specHints: ['Capacity', 'Interface', 'Form Factor', 'Health %'],
  },
  {
    slug: 'laptop-screens',
    name: 'Laptop Screens',
    group: 'laptop',
    description: 'Pixel-inspected eDP and LVDS replacement laptop display panels.',
    specHints: ['Size', 'Resolution', 'Refresh Rate', 'Pin Connector', 'Laptop Compatibility'],
  },
  {
    slug: 'laptop-keyboards',
    name: 'Laptop Keyboards',
    group: 'laptop',
    description: 'Tested replacement internal laptop keyboards.',
    specHints: ['Layout', 'Backlit', 'Laptop Compatibility', 'Part Number'],
  },
  {
    slug: 'laptop-batteries',
    name: 'Laptop Batteries',
    group: 'laptop',
    description: 'Cycle-checked genuine pulled laptop battery packs.',
    specHints: ['Capacity (Wh)', 'Voltage', 'Part Number', 'Wear / Health %', 'Laptop Compatibility'],
  },
  {
    slug: 'laptop-hinges',
    name: 'Laptop Hinges',
    group: 'laptop',
    description: 'OEM left/right display hinge brackets and mounts.',
    specHints: ['Laptop Compatibility', 'Side / Set', 'Part Number'],
  },
  {
    slug: 'laptop-cooling-fans',
    name: 'Laptop Cooling Fans',
    group: 'laptop',
    description: 'Quiet-checked replacement blower fans for laptops.',
    specHints: ['Voltage', 'Pin Connector', 'Part Number', 'Laptop Compatibility'],
  },
  {
    slug: 'laptop-cooling-assemblies',
    name: 'Laptop Cooling Assemblies',
    group: 'laptop',
    description: 'Complete copper heatpipe heatsink and fan assemblies.',
    specHints: ['Part Number', 'GPU / CPU Variant', 'Laptop Compatibility'],
  },
  {
    slug: 'laptop-other',
    name: 'Other Laptop Components',
    group: 'laptop',
    description: 'Wi-Fi cards, DC jacks, speakers, webcams, and internal cables.',
    specHints: ['Part Number', 'Interface', 'Laptop Compatibility'],
  },
];

export const CATEGORY_BY_SLUG: Record<string, CategoryDefinition> = Object.fromEntries(
  PRODUCT_CATEGORIES.map((c) => [c.slug, c])
);

export const CONDITION_OPTIONS = [
  'Like New',
  'Excellent',
  'Good',
  'Fair',
  'For Parts / Repair',
] as const;

export const TESTING_OPTIONS = [
  'Fully Tested',
  'Tested with Limitations',
  'Untested',
] as const;

export type ProductCondition = (typeof CONDITION_OPTIONS)[number];
export type TestingStatus = (typeof TESTING_OPTIONS)[number];

const envAdminEmail =
  typeof import.meta !== 'undefined' &&
  (import.meta as { env?: Record<string, string | undefined> }).env?.VITE_ADMIN_EMAIL;

export const DEFAULT_ADMIN_EMAIL =
  (envAdminEmail && envAdminEmail.trim()) || 'ranjhafarhan363@gmail.com';
export const DEFAULT_WHATSAPP_DISPLAY = '+92 334 9851756';
export const DEFAULT_WHATSAPP_DIGITS = '923349851756';
