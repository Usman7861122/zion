import bioUpdates from './bioUpdates.json';
export type Member = { name: string; role: string; creds: string[]; bio: string; photo: string; href?: string };
export type Group = { id: string; label: string; short: string; blurb: string; members: Member[] };

const saul: Member = {
  name: 'Dr. Saul Zion', role: 'Founder & CEO · Westport Physical Therapist', photo: '/images/team/saul.webp',
  creds: ['DPT', 'OCS', 'Cert. SMT', 'CMP', 'CSCS', 'Advanced Hip Clinician'],
  bio: 'A graduate of the University at Buffalo, where he earned his Doctor of Physical Therapy in 2005. He founded Zion Physical Therapy.',
};

export const team: Group[] = [
  {
    id: 'leadership', label: 'Leadership', short: 'Leaders', blurb: 'The people who built Zion and shape how every visit feels.',
    members: [
      saul,
      { name: 'Dr. Staci Levine', role: 'COO & Pelvic Health Program Director', photo: '/images/team/staci.webp', creds: ['DPT', 'OCS', 'PRPC', 'Advanced Hip Clinician'],
        bio: 'A University of Maryland graduate with a degree in Kinesiology. She earned her Doctor of Physical Therapy in 2008.' },
    ],
  },
  {
    id: 'ues', label: 'Upper East Side', short: 'UES', blurb: 'Our Manhattan clinic on the Upper East Side.',
    members: [
      { name: 'Dr. Elizabeth McAneny', role: 'Upper East Side Physical Therapist', photo: '/images/team/elizabeth.webp', creds: ['DPT', 'CSCS'],
        bio: 'A Columbia University graduate. She grew up dancing and first met physical therapy as a patient.' },
      { name: 'Dr. Madison Caloss', role: 'Upper East Side Physical Therapist', photo: '/images/team/madison.webp', creds: ['PT', 'DPT', 'CSCS'],
        bio: 'Earned her doctorate at New York University. An active Texas childhood playing many sports sparked her love of movement.' },
      { name: 'Dr. Mitchell Levine', role: 'Upper East Side Physical Therapist', photo: '/images/team/mitchell.webp', creds: ['DPT'],
        bio: 'Raised in Ponte Vedra, Florida. He studied athletic training at Florida State and gave on-field care across many sports.' },
    ],
  },
  {
    id: 'uws', label: 'Upper West Side', short: 'UWS', blurb: 'Our Manhattan clinic on the Upper West Side.',
    members: [
      { name: 'Dr. Emma Raccaro', role: 'Upper West Side Physical Therapist', photo: '/images/team/emma.webp', creds: ['PT', 'DPT'],
        bio: 'Studied Health Science and earned her doctorate at Springfield College, with a minor in Psychology.' },
      { name: 'Dr. Taden Gery', role: 'Upper West Side Physical Therapist', photo: '/images/team/taden.webp', creds: ['DPT'],
        bio: 'A Columbia University graduate. He first studied Exercise Science, with a minor in Strength & Conditioning, at the University of Delaware.' },
      { name: 'Dr. Erika Moran', role: 'Upper West Side Physical Therapist', photo: '/images/team/erika.webp', creds: ['DPT'],
        bio: 'Earned her doctorate at Northeastern University and worked in Greater Boston clinics before moving to New York City.' },
      { name: 'Dr. Lauren Vincze', role: 'Upper West Side Physical Therapist', photo: '/images/team/lauren.webp', creds: ['DPT', 'CSCS'],
        bio: 'A Doctor of Physical Therapy with a passion for helping women feel empowered, confident and connected to their bodies. She graduated from New York University in 2026.' },
    ],
  },
  {
    id: 'jersey-city', label: 'Jersey City', short: 'Jersey City', blurb: 'Our New Jersey clinic, across from the Newport PATH station.',
    members: [
      { name: 'Dr. Staci Levine', role: 'COO & Pelvic Health Program Director', photo: '/images/team/staci.webp', creds: ['DPT', 'OCS', 'PRPC', 'Advanced Hip Clinician'],
        bio: 'A University of Maryland graduate with a degree in Kinesiology. She earned her Doctor of Physical Therapy in 2008.' },
      { name: 'Dr. Michael Muldoon', role: 'Jersey City Physical Therapist', photo: '/images/team/michael.webp', creds: ['DPT'],
        bio: 'A New Jersey native with a passion for movement and rehabilitation. He earned his Doctor of Physical Therapy from New York University.' },
    ],
  },
  {
    id: 'westport', label: 'Westport, CT', short: 'Westport', blurb: 'Our Connecticut clinic, close to home.',
    members: [
      saul,
      { name: 'Dr. Jacob Krasznai', role: 'Westport Physical Therapist', photo: '/images/team/jacob.webp', creds: ['DPT', 'CVC'],
        bio: 'Earned his bachelor’s in Exercise Science and his doctorate in physical therapy at Sacred Heart University.' },
    ],
  },
];

// Same updates as the team pages, and every photo links to the person's own page.
const slugOf = (n: string) => n.replace(/^Dr\.\s*/, '').toLowerCase().replace(/[^a-z]+/g, '-').replace(/^-|-$/g, '');
const withProfile = new Set(Object.keys(bioUpdates).concat(['taden-gery', 'lauren-vincze', 'jacob-krasznai']));
for (const g of team) for (const m of g.members) {
  const slug = slugOf(m.name);
  const u = (bioUpdates as Record<string, any>)[slug];
  if (u) { m.name = u.name; m.creds = u.creds; if (u.role) m.role = u.role; }
  if (withProfile.has(slug)) m.href = `/team/${slug}/`;
}
