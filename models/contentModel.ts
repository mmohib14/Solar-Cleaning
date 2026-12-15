import { queryAll } from './database';
import type { PricingRule } from '../services/calculatorService';

export interface ServiceRecord {
  id: number;
  slug: string;
  title: string;
  short_title: string;
  category: string;
  summary: string;
  hero_description: string;
  starting_price: number;
  features: string[];
  is_active: number;
  sort_order: number;
}

export interface PlanRecord {
  id: number;
  slug: string;
  name: string;
  cadence: string;
  price_label: string;
  base_price: number;
  description: string;
  features: string[];
  is_active: number;
  sort_order: number;
}

export interface PublicReviewRecord {
  id: number;
  author_name: string;
  neighborhood: string | null;
  zip: string | null;
  rating: number;
  comment: string;
  is_verified: number;
  created_at: string;
}

export async function getPublicSettingsMap(): Promise<Record<string, string>> {
  const rows = await queryAll<{ setting_key: string; setting_value: string }>(
    'SELECT setting_key, setting_value FROM settings'
  );
  const map: Record<string, string> = {};
  for (const r of rows) {
    map[r.setting_key] = r.setting_value;
  }
  return map;
}

export async function getActiveServices(): Promise<ServiceRecord[]> {
  const rows = await queryAll<{
    id: number;
    slug: string;
    title: string;
    short_title: string;
    category: string;
    summary: string;
    hero_description: string;
    starting_price: number;
    features_json: string;
    is_active: number;
    sort_order: number;
  }>('SELECT * FROM services WHERE is_active = 1 ORDER BY sort_order ASC, id ASC');

  return rows.map((r) => ({
    ...r,
    features: JSON.parse(r.features_json || '[]') as string[],
  }));
}

export async function getAllServicesAdmin(): Promise<ServiceRecord[]> {
  const rows = await queryAll<{
    id: number;
    slug: string;
    title: string;
    short_title: string;
    category: string;
    summary: string;
    hero_description: string;
    starting_price: number;
    features_json: string;
    is_active: number;
    sort_order: number;
  }>('SELECT * FROM services ORDER BY sort_order ASC, id ASC');

  return rows.map((r) => ({
    ...r,
    features: JSON.parse(r.features_json || '[]') as string[],
  }));
}

export async function getPricingRules(): Promise<PricingRule[]> {
  return queryAll<PricingRule>('SELECT * FROM pricing ORDER BY id ASC');
}

export async function getActivePlans(): Promise<PlanRecord[]> {
  const rows = await queryAll<{
    id: number;
    slug: string;
    name: string;
    cadence: string;
    price_label: string;
    base_price: number;
    description: string;
    features_json: string;
    is_active: number;
    sort_order: number;
  }>('SELECT * FROM plans WHERE is_active = 1 ORDER BY sort_order ASC, id ASC');

  return rows.map((p) => ({
    ...p,
    features: JSON.parse(p.features_json || '[]') as string[],
  }));
}

export async function getApprovedReviews(): Promise<PublicReviewRecord[]> {
  return queryAll<PublicReviewRecord>(
    `SELECT id, author_name, neighborhood, zip, rating, comment, is_verified, created_at
     FROM reviews WHERE status = 'approved' AND is_verified = 1 ORDER BY id DESC LIMIT 24`
  );
}
