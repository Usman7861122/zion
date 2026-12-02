import { legacyArticles, legacyGroups, type LegacyGroup } from './legacyArticles';
export const topicLabel: Record<LegacyGroup, string> = { w: 'Women’s health', m: 'Men’s pelvic health', a: 'Bladder and bowel', o: 'Orthopedic and running', e: 'Ehlers-Danlos and hypermobility', v: 'Dizziness and vestibular', k: 'Children and development', g: 'General care' };
const service: Record<LegacyGroup, [string, string]> = { w: ['/services/womens-health/', 'Women’s health physical therapy'], m: ['/services/mens-health/', 'Men’s pelvic health physical therapy'], e: ['/services/ehlers-danlos-syndrome/', 'Ehlers-Danlos syndrome physical therapy'], v: ['/services/vestibular-rehabilitation/', 'Vestibular rehabilitation for dizziness'], o: ['/services/orthopedic-physical-therapy/', 'Orthopedic physical therapy'], a: ['/services/pelvic-floor-physical-therapy-for-men-and-women/', 'Pelvic floor physical therapy'], k: ['/services/', 'All Zion physical therapy services'], g: ['/services/', 'All Zion physical therapy services'] };
export function serviceFor(slug: string, title: string, g: LegacyGroup): [string, string] {
  const t = (slug + ' ' + title).toLowerCase();
  if (t.includes('dyssynergia') || slug === '106-2') return ['/services/abdomino-phrenic-dyssynergia/', 'Abdomino-phrenic dyssynergia therapy'];
  if (slug.includes('dry-needling')) return ['/services/dry-needling/', 'Dry needling in Jersey City and Westport'];
  if (t.includes('running') || t.includes('runner')) return ['/services/advanced-running-analysis/', 'Advanced running analysis'];
  return service[g];
}
export function relatedFor(slug: string) {
  const me = legacyArticles.find((a) => a.slug === slug);
  if (!me) return { service: ['/services/', 'All Zion physical therapy services'] as [string, string], more: [] as { slug: string; title: string }[], group: 'g' as LegacyGroup };
  const same = legacyArticles.filter((a) => a.group === me.group && a.slug !== slug).sort((a, b) => a.slug.localeCompare(b.slug));
  const pos = same.filter((a) => a.slug < slug).length;
  const more = same.length >= 2 ? [0, 1].map((k) => same[(pos + k) % same.length]) : same;
  return { service: serviceFor(slug, me.title, me.group), more, group: me.group };
}
