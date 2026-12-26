import type { SupabaseClient } from '@supabase/supabase-js'
import { supabase, supabaseConfigured } from '../../lib/supabase'
import { readSavedSettings, type SectionColorSettings } from './sectionColors'

const db = supabase as unknown as SupabaseClient

/** `settings` is null when the account has never saved section colors. */
export async function readSectionColors(userId: string): Promise<{ settings: SectionColorSettings | null; error: string | null }> {
  if (!supabaseConfigured) return { settings: null, error: 'Supabase not configured' }
  const { data, error } = await db
    .from('user_settings')
    .select('section_colors')
    .eq('user_id', userId)
    .maybeSingle()
  if (error) return { settings: null, error: error.message }
  const saved = (data as { section_colors?: unknown } | null)?.section_colors
  return { settings: saved ? readSavedSettings(saved) : null, error: null }
}

export async function saveSectionColors(userId: string, settings: SectionColorSettings): Promise<{ error: string | null }> {
  if (!supabaseConfigured) return { error: 'Supabase not configured' }
  const { error } = await db
    .from('user_settings')
    .upsert({ user_id: userId, section_colors: settings }, { onConflict: 'user_id' })
  return { error: error?.message ?? null }
}
