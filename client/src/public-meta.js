export const SITE_URL = 'https://galla-mandi-seven.vercel.app';

export const PUBLIC_META = {
  '/': {
    title: 'Galla Mandi | Digital Khata for Arhtis in Bucheki',
    description: 'Galla Mandi is a private digital khata for grain-market commission agents and shop owners in Bucheki, District Nankana Sahib. Manage party balances, grain inventory and reports.',
    index: true,
  },
  '/about': {
    title: 'About | Galla Mandi',
    description: 'Learn about Galla Mandi and contact our team in Bucheki, District Nankana Sahib, for setup, training and support.',
    index: true,
  },
  '/pricing': {
    title: 'Pricing | Galla Mandi',
    description: 'Choose PKR 15,000 one time or PKR 3,000 a month for your shop. Setup and training are included; payment is by bank transfer.',
    index: true,
  },
  '/refund-policy': {
    title: 'Refund Policy | Galla Mandi',
    description: 'Read our one-time plan refund terms, monthly cancellation policy and record-copy policy.',
    index: true,
  },
  '/privacy': {
    title: 'Privacy Policy | Galla Mandi',
    description: 'Your khata is visible only to your shop. We do not sell or share your records.',
    index: true,
  },
  '/login': { title: 'Owner Login | Galla Mandi', description: 'Log in to your Galla Mandi shop workspace.', index: false },
  '/signup': { title: 'Restricted Sign Up | Galla Mandi', description: 'Request owner access for your Galla Mandi shop.', index: false },
  '/admin/login': { title: 'Admin Login | Galla Mandi', description: 'Restricted Galla Mandi administrator login.', index: false },
};

export const PRIVATE_META = {
  title: 'Galla Mandi',
  description: 'Private Galla Mandi workspace.',
  index: false,
};

export function normalizePath(path) { return path.replace(/\/+$/, '') || '/'; }
export function getPageMeta(path) { return PUBLIC_META[normalizePath(path)] || PRIVATE_META; }
export function isMarketingPage(path) { return PUBLIC_META[normalizePath(path)]?.index === true; }
