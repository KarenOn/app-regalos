import { supabase } from './supabase'
import { fetchKey } from './cache'

const run = async (query) => {
  const { data, error } = await query
  if (error) throw error
  return data
}

// Nombres de cada dato guardado en la caché
export const K = {
  groups: 'groups',
  progress: (id) => 'progress:' + id,
  group: (id) => 'group:' + id,
  members: (id) => 'members:' + id,
  gifts: (uid) => 'gifts:' + uid,
  profile: (uid) => 'profile:' + uid,
  myGifts: 'myGifts',
  claims: 'claims',
  pitches: 'pitches',
}

// Si en Supabase aún no existe la columna "avatar" (falta 04-avatares.sql),
// se repite la consulta sin ella para que la app siga funcionando.
const missingAvatar = (e) => /avatar/i.test(e?.message || '') && /exist|column|schema/i.test(e?.message || '')
const withAvatarFallback = (withAvatar, without) =>
  withAvatar().catch((e) => {
    if (!missingAvatar(e)) throw e
    console.warn('[datos] falta la columna avatar: ejecuta supabase/04-avatares.sql')
    return without()
  })

// Cómo se pide cada dato a Supabase
export const Q = {
  groups: () => run(supabase.from('groups').select('id, name, event_date, archived, created_by, group_members(count)')),
  progress: (id) => run(supabase.rpc('group_progress', { p_group: id })).then((d) => d?.[0] || null),
  group: (id) => run(supabase.from('groups').select('*').eq('id', id).maybeSingle()),
  members: (id) =>
    withAvatarFallback(
      () => run(supabase.from('group_members').select('user_id, profiles!group_members_user_id_fkey(name, avatar)').eq('group_id', id)),
      () => run(supabase.from('group_members').select('user_id, profiles!group_members_user_id_fkey(name)').eq('group_id', id)),
    ).then((d) => d.map((m) => ({ id: m.user_id, name: m.profiles?.name || 'Sin nombre', avatar: m.profiles?.avatar || null }))),
  gifts: (uid) => run(supabase.rpc('list_gifts', { p_owner: uid })),
  profile: (uid) =>
    withAvatarFallback(
      () => run(supabase.from('profiles').select('name, avatar').eq('id', uid).maybeSingle()),
      () => run(supabase.from('profiles').select('name').eq('id', uid).maybeSingle()),
    ).then((d) => ({ name: d?.name || '', avatar: d?.avatar || null })),
  myGifts: (uid) => run(supabase.from('gifts').select('*').eq('owner_id', uid).order('created_at', { ascending: false })),
  claims: (uid) =>
    run(supabase.from('claims')
      .select('gift_id, gifts(id, name, price, link, image_url, owner_id, profiles!gifts_owner_id_fkey(name))')
      .eq('claimer_id', uid).order('created_at', { ascending: false }))
      .then((d) => d.filter((c) => c.gifts)),
  pitches: async (uid) => {
    const rows = await run(supabase.from('gift_pitches')
      .select('gift_id, gifts(id, name, price, link, image_url, owner_id, profiles!gifts_owner_id_fkey(name))')
      .eq('user_id', uid).order('created_at', { ascending: false }))
    const list = rows.filter((r) => r.gifts)
    if (!list.length) return list
    // Cuántas personas hay en cada regalo (solo ves los regalos donde participas)
    const all = await run(supabase.from('gift_pitches').select('gift_id').in('gift_id', list.map((r) => r.gift_id)))
    const count = {}
    for (const r of all) count[r.gift_id] = (count[r.gift_id] || 0) + 1
    return list.map((r) => ({ ...r, gifts: { ...r.gifts, gift_pitches: [{ count: count[r.gift_id] || 1 }] } }))
  },
}

// Al entrar, se carga todo de una vez para que las pestañas abran al instante
export function prefetchAll(uid) {
  const ignore = () => {}
  fetchKey(K.groups, Q.groups).then((groups) => {
    for (const g of groups) {
      fetchKey(K.group(g.id), () => Q.group(g.id)).catch(ignore)
      fetchKey(K.members(g.id), () => Q.members(g.id)).catch(ignore)
    }
    const first = groups.find((g) => !g.archived)
    if (first) fetchKey(K.progress(first.id), () => Q.progress(first.id)).catch(ignore)
  }).catch(ignore)
  fetchKey(K.myGifts, () => Q.myGifts(uid)).catch(ignore)
  fetchKey(K.claims, () => Q.claims(uid)).catch(ignore)
  fetchKey(K.pitches, () => Q.pitches(uid)).catch(ignore)
  fetchKey(K.profile(uid), () => Q.profile(uid)).catch(ignore)
}
