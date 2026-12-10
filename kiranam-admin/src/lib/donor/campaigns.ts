import 'server-only';
import { createClient } from '@supabase/supabase-js';

// Public campaign data for kiranam.online/donate. campaigns and
// campaign_images are readable by anyone (RLS: select using true), so this
// uses the anon key without any session — every campaign the admin panel
// creates gets its page automatically.

export interface PublicCampaign {
  id: string;
  title: string;
  description: string;
  goal: number;
  raised: number;
  pct: number;
  status: string;
  coverImageUrl: string | null;
  endDate: string | null;
  galleryUrls: string[];
}

function anon() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function toCampaign(c: Record<string, unknown>, gallery: string[]): PublicCampaign {
  const goal = Number(c.goal) || 0;
  const raised = Number(c.raised) || 0;
  return {
    id: c.id as string,
    title: (c.title as string) ?? '',
    description: (c.description as string | null) ?? '',
    goal,
    raised,
    // Same rounding the app uses.
    pct: goal > 0 ? Math.min(100, Math.round((raised / goal) * 100)) : 0,
    status: (c.status as string) ?? 'active',
    coverImageUrl: (c.cover_image_url as string | null) ?? null,
    endDate: (c.end_date as string | null) ?? null,
    galleryUrls: gallery,
  };
}

const COLUMNS = 'id, title, description, goal, raised, status, cover_image_url, end_date, archived';

export async function getCampaign(id: string): Promise<PublicCampaign | null> {
  if (!UUID.test(id)) return null;
  const db = anon();
  const [{ data: c }, { data: images }] = await Promise.all([
    db.from('campaigns').select(COLUMNS).eq('id', id).maybeSingle(),
    db.from('campaign_images').select('image_url').eq('campaign_id', id).order('created_at', { ascending: true }),
  ]);
  if (!c || c.archived) return null;
  return toCampaign(c, (images ?? []).map((i) => i.image_url as string).filter(Boolean));
}

export async function listActiveCampaigns(): Promise<PublicCampaign[]> {
  const { data } = await anon()
    .from('campaigns')
    .select(COLUMNS)
    .eq('archived', false)
    .eq('status', 'active')
    .order('created_at', { ascending: false });
  return (data ?? []).map((c) => toCampaign(c, []));
}
