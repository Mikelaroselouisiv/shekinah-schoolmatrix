export const PRESCHOOL_BLOCK_ORDER = [
  "Mathématique et prérequis",
  "English",
  "Développement du langage",
  "Participation en classe",
  "Socialisation",
  "Orientation spatiale",
  "Motricité globale",
  "Habiletés de la Grande section",
  "Motricité fine",
  "Art",
];

export type PreschoolNavSubject = {
  id: string;
  name: string;
  section?: string | null;
  preschool_group?: string | null;
  preschool_eval?: "LEVEL" | "FREQUENCY" | string | null;
};

export type PreschoolCompetency = {
  key: string;
  label: string;
  evalMode: "LEVEL" | "FREQUENCY";
  subjectId: string | null;
  items: { id: string; name: string }[];
};

export type PreschoolBlock = {
  section: string;
  competencies: PreschoolCompetency[];
};

function evalModeOf(value?: string | null): "LEVEL" | "FREQUENCY" {
  return value === "FREQUENCY" ? "FREQUENCY" : "LEVEL";
}

export function preschoolBlocks(subjects: PreschoolNavSubject[]): PreschoolBlock[] {
  const sorted = [...subjects].sort((a, b) => a.id.localeCompare(b.id));
  const bySection = new Map<string, PreschoolNavSubject[]>();
  for (const subject of sorted) {
    const section = subject.section?.trim() || "Préscolaire";
    const list = bySection.get(section) ?? [];
    list.push(subject);
    bySection.set(section, list);
  }
  return [...bySection.keys()]
    .sort((a, b) => {
      const ia = PRESCHOOL_BLOCK_ORDER.indexOf(a);
      const ib = PRESCHOOL_BLOCK_ORDER.indexOf(b);
      return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || a.localeCompare(b);
    })
    .map((section) => ({ section, competencies: competenciesOf(bySection.get(section) ?? []) }));
}

function competenciesOf(subjects: PreschoolNavSubject[]): PreschoolCompetency[] {
  const grouped = new Map<string, PreschoolNavSubject[]>();
  for (const subject of subjects) {
    const group = subject.preschool_group?.trim();
    if (!group) continue;
    const list = grouped.get(group) ?? [];
    list.push(subject);
    grouped.set(group, list);
  }
  const seen = new Set<string>();
  const ordered: PreschoolCompetency[] = [];
  for (const subject of subjects) {
    const group = subject.preschool_group?.trim();
    if (!group) {
      ordered.push({
        key: subject.id,
        label: subject.name,
        evalMode: evalModeOf(subject.preschool_eval),
        subjectId: subject.id,
        items: [],
      });
      continue;
    }
    if (seen.has(group)) continue;
    seen.add(group);
    const items = grouped.get(group) ?? [];
    ordered.push({
      key: `g:${group}`,
      label: group,
      evalMode: evalModeOf(items[0]?.preschool_eval),
      subjectId: null,
      items: items.map((item) => ({ id: item.id, name: item.name })),
    });
  }
  return ordered;
}
