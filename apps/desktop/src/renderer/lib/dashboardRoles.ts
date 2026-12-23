/**
 * Autorisations au tableau de bord : gérées uniquement côté frontend.
 * Chaque rôle voit uniquement les entrées de menu auxquelles il a accès.
 * Le backend accepte tout utilisateur authentifié sur les mêmes API.
 *
 * Règles :
 * - SUPER_ADMIN, DIRECTEUR_GENERAL, DIRECTEUR_ADMINISTRATIF, ADMINISTRATEUR : accès total.
 * - Directeurs pédagogiques : notes, horaires, classes, matières, professeurs, élèves, stats — leur périmètre seulement
 *   (primaire = 1er+2e AF ; secondaire = 3e AF + secondaire).
 * - Secrétaire général(e) : organisation de l’école, hors statistiques et finances.
 *   Secrétaire formation supérieure : dossiers et classes de son cycle.
 * - Surveillant général : discipline.
 * - Économe : Économat et Dépenses.
 * - Comptable : Stats financières.
 * - Enseignant : notes + stats de son périmètre.
 * - Parent : fiche de ses enfants.
 * - On peut élargir n’importe quel rôle dans Gestion des rôles.
 */

/** Rôles qui voient tout (administration, économat, gestion établissement). */
export const ROLES_FULL: string[] = [
  "SUPER_ADMIN",
  "DIRECTEUR_GENERAL",
  "DIRECTEUR_ADMINISTRATIF",
  "ADMINISTRATEUR",
  "SCHOOL_ADMIN",
];

/**
 * Une école peut renommer le rôle TEACHER (ex. « PROFESSEUR ») : le role_id
 * reste le même, seul le libellé change. Reconnaître les alias.
 */
export const TEACHER_ROLE_NAMES: string[] = [
  "TEACHER",
  "PROFESSEUR",
  "PROFESSEURE",
  "PROF",
  "ENSEIGNANT",
  "ENSEIGNANTE",
];

export function isTeacherRole(role?: string | null): boolean {
  return TEACHER_ROLE_NAMES.includes((role ?? "").toUpperCase().trim());
}

/** Directeurs / directrices pédagogiques (et anciens alias admin de cycle). */
const ROLES_PEDAGOGIQUE: string[] = [
  "DIRECTEUR_PEDAGOGIQUE",
  "DIRECTEUR_PEDAGOGIQUE_PRESCOLAIRE",
  "DIRECTEUR_PEDAGOGIQUE_FONDAMENTAL",
  "DIRECTEUR_PEDAGOGIQUE_FONDAMENTAL_2",
  "DIRECTEUR_PEDAGOGIQUE_FONDAMENTAL_3",
  "DIRECTEUR_PEDAGOGIQUE_SECONDAIRE",
  "DIRECTEUR_PEDAGOGIQUE_FORMATION_SUPERIEURE",
  "ADMIN_PRESCOLAIRE",
  "ADMIN_FONDAMENTAL",
  "ADMIN_SECONDAIRE",
  "CENSEUR",
];

const ROLES_SECRETAIRE: string[] = [
  "SECRETAIRE_GENERAL",
  "SECRETAIRE_FORMATION_SUPERIEURE",
];

/** Secrétaire de l’école : tout sauf statistiques et finances. */
const ROLES_SECRETAIRE_ECOLE: string[] = ["SECRETAIRE_GENERAL"];

/** Rôles qui voient Horaires et Saisie des notes. */
const ROLES_HORAIRES_ET_NOTES: string[] = [...ROLES_PEDAGOGIQUE];

/** Rôles qui voient uniquement l’économat (en plus du tableau de bord). */
const ROLES_ECONOME: string[] = ["ECONOME"];

/** Comptable : Stats financières (moniteur, banques, comptabilité). */
const ROLES_COMPTABLE: string[] = ["COMPTABLE"];

/** Rôles qui voient Discipline (appel, retard, points disciplinaires). */
const ROLES_DISCIPLINE: string[] = ["DISCIPLINE", "SURVEILLANT_GENERAL"];

/** Rôles photographe (photos élèves uniquement via onglet Photographie). */
const ROLES_PHOTOGRAPHY: string[] = ["PHOTOGRAPHER"];

const ROLE_LABELS: Record<string, string> = {
  DIRECTEUR_PEDAGOGIQUE: "Directeur pédagogique (tous les cycles)",
  DIRECTEUR_PEDAGOGIQUE_PRESCOLAIRE: "Directeur pédagogique du préscolaire",
  DIRECTEUR_PEDAGOGIQUE_FONDAMENTAL: "Directeur pédagogique du primaire",
  DIRECTEUR_PEDAGOGIQUE_FONDAMENTAL_2: "Directeur pédagogique du primaire",
  DIRECTEUR_PEDAGOGIQUE_FONDAMENTAL_3: "Directeur pédagogique du secondaire",
  DIRECTEUR_PEDAGOGIQUE_SECONDAIRE: "Directeur pédagogique du secondaire",
  DIRECTEUR_PEDAGOGIQUE_FORMATION_SUPERIEURE: "Directeur pédagogique de la formation supérieure",
  ADMIN_PRESCOLAIRE: "Directeur pédagogique du préscolaire",
  ADMIN_FONDAMENTAL: "Directeur pédagogique du primaire",
  ADMIN_SECONDAIRE: "Directeur pédagogique du secondaire",
};

export function formatRoleLabel(roleName: string | null | undefined): string {
  if (!roleName) return "—";
  const key = roleName.toUpperCase().trim();
  return ROLE_LABELS[key] ?? roleName;
}

function canSeeNavItem(roleName: string, allowedRoles: string[]): boolean {
  if (allowedRoles.length === 0) return true;
  return allowedRoles.includes(roleName);
}

function canSeeByPermissions(permissionKey: string, rolePermissions: string[]): boolean {
  if (rolePermissions.includes("full_access")) return true;
  if (permissionKey === "dashboard") return true;
  // Économat / Dépenses : finance ou economat (pas stats financières)
  if (permissionKey === "finance") {
    return rolePermissions.includes("finance") || rolePermissions.includes("economat");
  }
  // Stats financières (moniteur / banques / comptabilité) : pas l’économe seul
  if (permissionKey === "stats-financieres") {
    return (
      rolePermissions.includes("stats-financieres") ||
      rolePermissions.includes("finance") ||
      rolePermissions.includes("comptabilite")
    );
  }
  if (permissionKey === "rooms") return rolePermissions.includes("rooms") || rolePermissions.includes("classes");
  if (permissionKey === "classes") {
    return (
      rolePermissions.includes("classes") ||
      rolePermissions.includes("rooms") ||
      rolePermissions.includes("teachers")
    );
  }
  if (permissionKey === "stats-academiques") {
    return rolePermissions.includes("stats-academiques");
  }
  return rolePermissions.includes(permissionKey);
}

export type NavBlock = "configuration" | "management" | "finance" | "statistics" | "fiche" | "special";

export type NavItem = {
  href: string;
  label: string;
  allowedRoles: string[];
  permissionKey: string;
  block: NavBlock;
};

/** Entrées du menu dashboard avec les rôles autorisés et le bloc d'affichage. */
export const DASHBOARD_NAV: NavItem[] = [
  { href: "/dashboard", label: "Tableau de bord", allowedRoles: [], permissionKey: "dashboard", block: "configuration" },
  // Bloc Configuration : Classes (salles + profs dans la fiche), Matières (catalogue), Années, Horaires
  { href: "/dashboard/classes", label: "Classes", allowedRoles: [...ROLES_FULL, ...ROLES_PEDAGOGIQUE, ...ROLES_SECRETAIRE], permissionKey: "classes", block: "configuration" },
  { href: "/dashboard/subjects", label: "Matières", allowedRoles: [...ROLES_FULL, ...ROLES_PEDAGOGIQUE, ...ROLES_SECRETAIRE_ECOLE], permissionKey: "subjects", block: "configuration" },
  { href: "/dashboard/academic-years", label: "Années et périodes", allowedRoles: [...ROLES_FULL, ...ROLES_SECRETAIRE_ECOLE], permissionKey: "academic-years", block: "configuration" },
  { href: "/dashboard/schedule", label: "Horaires", allowedRoles: [...ROLES_FULL, ...ROLES_HORAIRES_ET_NOTES, ...ROLES_SECRETAIRE_ECOLE], permissionKey: "schedule", block: "configuration" },
  // Bloc Management (vie étudiante) : Inscription, Saisie de notes, Discipline, Formation de classe
  { href: "/dashboard/students", label: "Inscription", allowedRoles: [...ROLES_FULL, ...ROLES_PEDAGOGIQUE, ...ROLES_SECRETAIRE], permissionKey: "students", block: "management" },
  { href: "/dashboard/grades", label: "Examens", allowedRoles: [...ROLES_FULL, ...ROLES_HORAIRES_ET_NOTES, ...ROLES_SECRETAIRE_ECOLE, ...TEACHER_ROLE_NAMES], permissionKey: "grades", block: "management" },
  { href: "/dashboard/tableau-professeur", label: "Tableau de bord professeur", allowedRoles: [...TEACHER_ROLE_NAMES], permissionKey: "teacher-hub", block: "management" },
  { href: "/dashboard/discipline", label: "Discipline", allowedRoles: [...ROLES_FULL, ...ROLES_DISCIPLINE, ...ROLES_SECRETAIRE_ECOLE], permissionKey: "discipline", block: "management" },
  { href: "/dashboard/formation-classe", label: "Formation de classe", allowedRoles: [...ROLES_FULL, ...ROLES_PEDAGOGIQUE, ...ROLES_SECRETAIRE_ECOLE], permissionKey: "formation-classe", block: "management" },
  // Bloc Finance opérationnel : Économat + Dépenses (économe)
  { href: "/dashboard/economat", label: "Économat", allowedRoles: [...ROLES_FULL, ...ROLES_ECONOME], permissionKey: "finance", block: "finance" },
  { href: "/dashboard/depenses", label: "Dépenses", allowedRoles: [...ROLES_FULL, ...ROLES_ECONOME], permissionKey: "finance", block: "finance" },
  // Bloc Statistiques — Stats financières = Moniteur + Banques + Comptabilité
  { href: "/dashboard/stats-academiques", label: "Stats académiques", allowedRoles: [...ROLES_FULL, ...ROLES_PEDAGOGIQUE, ...TEACHER_ROLE_NAMES], permissionKey: "stats-academiques", block: "statistics" },
  {
    href: "/dashboard/stats-financieres",
    label: "Stats financières",
    allowedRoles: [...ROLES_FULL, ...ROLES_COMPTABLE],
    permissionKey: "stats-financieres",
    block: "statistics",
  },
  // Bloc Fiche élève + Photographie
  {
    href: "/dashboard/fiche-eleve",
    label: "Fiche élève",
    allowedRoles: [...ROLES_FULL, ...ROLES_PEDAGOGIQUE, ...ROLES_SECRETAIRE, ...ROLES_ECONOME, ...TEACHER_ROLE_NAMES, "PARENT"],
    permissionKey: "fiche-eleve",
    block: "fiche",
  },
  {
    href: "/dashboard/photography",
    label: "Photographie",
    allowedRoles: [...ROLES_FULL, ...ROLES_PHOTOGRAPHY, ...ROLES_SECRETAIRE_ECOLE],
    permissionKey: "photography",
    block: "fiche",
  },
];

export const SCHOOL_NAV = { href: "/dashboard/school", label: "Gestion établissement", permissionKey: "school", block: "special" as const };
export const USERS_NAV = { href: "/dashboard/users", label: "Gestion Utilisateurs", permissionKey: "users", block: "special" as const };

/** Vérifie si un rôle peut accéder à un chemin (pour redirection si accès interdit). */
export function canAccessPath(roleName: string, path: string, rolePermissions?: string[]): boolean {
  if (path === "/dashboard") return true;
  const normalized =
    path === "/dashboard/rooms" ||
    path.startsWith("/dashboard/rooms/") ||
    path === "/dashboard/teachers" ||
    path.startsWith("/dashboard/teachers/")
      ? "/dashboard/classes"
      : path;
  if (rolePermissions && rolePermissions.length > 0) {
    if (rolePermissions.includes("full_access")) return true;
    if (path === SCHOOL_NAV.href || path.startsWith(SCHOOL_NAV.href + "/")) {
      return canSeeByPermissions("school", rolePermissions);
    }
    if (path === USERS_NAV.href || path.startsWith(USERS_NAV.href + "/")) {
      return canSeeByPermissions("users", rolePermissions);
    }
    const item = DASHBOARD_NAV.find(
      (n) => n.href !== "/dashboard" && (n.href === normalized || normalized.startsWith(n.href + "/"))
    );
    if (!item) return false;
    if (item.permissionKey === "stats-academiques" && isTeacherRole(roleName)) return true;
    if (item.permissionKey === "teacher-hub" && isTeacherRole(roleName)) return true;
    return canSeeByPermissions(item.permissionKey, rolePermissions);
  }
  if (ROLES_FULL.includes(roleName)) return true;
  if (path === SCHOOL_NAV.href || path.startsWith(SCHOOL_NAV.href + "/")) {
    return canSeeNavItem(roleName, ROLES_FULL);
  }
  if (path === USERS_NAV.href || path.startsWith(USERS_NAV.href + "/")) {
    return canSeeNavItem(roleName, ROLES_FULL);
  }
  const item = DASHBOARD_NAV.find(
    (n) => n.href !== "/dashboard" && (n.href === normalized || normalized.startsWith(n.href + "/"))
  );
  if (!item) return false;
  return canSeeNavItem(roleName, item.allowedRoles);
}

const BLOCK_ORDER: NavBlock[] = ["configuration", "management", "finance", "statistics", "fiche", "special"];

/** Retourne les entrées de menu visibles pour un rôle, ordonnées par bloc (pour les raccourcis). */
export function getNavItemsForRole(
  roleName: string,
  rolePermissions?: string[]
): { href: string; label: string; block?: NavBlock }[] {
  const items: { href: string; label: string; block?: NavBlock }[] = [];
  const usePermissions = rolePermissions && rolePermissions.length > 0;

  for (const block of BLOCK_ORDER) {
    for (const item of DASHBOARD_NAV) {
      if (item.href === "/dashboard") continue;
      if (item.block !== block) continue;
      const canSee =
        item.permissionKey === "stats-academiques" && isTeacherRole(roleName)
          ? true
          : item.permissionKey === "teacher-hub" && isTeacherRole(roleName)
            ? true
            : usePermissions
            ? canSeeByPermissions(item.permissionKey, rolePermissions)
            : canSeeNavItem(roleName, item.allowedRoles);
      if (canSee) {
        items.push({ href: item.href, label: item.label, block });
      }
    }
    if (block === "special") {
      const canSeeUsers = usePermissions
        ? canSeeByPermissions("users", rolePermissions)
        : canSeeNavItem(roleName, ROLES_FULL);
      const canSeeSchool = usePermissions
        ? canSeeByPermissions("school", rolePermissions)
        : canAccessSchoolProfile(roleName);
      if (canSeeUsers) items.push(USERS_NAV);
      if (canSeeSchool) items.push(SCHOOL_NAV);
    }
  }
  return items;
}

/** Vérifie si un rôle peut accéder à la page Gestion établissement. */
export function canAccessSchoolProfile(roleName: string): boolean {
  return ROLES_FULL.includes(roleName);
}

/** Statistiques sensibles (nombre d'élèves, classes, professeurs) : uniquement directeurs et superadmin. */
export function canSeeSensitiveDashboardStats(
  roleName: string,
  rolePermissions?: string[]
): boolean {
  if (rolePermissions?.length && rolePermissions.includes("full_access")) return true;
  return ROLES_FULL.includes(roleName);
}

/**
 * Dossier scolaire complet (parcours multi-années, PDF unique) :
 * direction, pédagogie, secrétariat — pas les enseignants, parents, économes.
 */
export function canSeeStudentDossierComplet(
  roleName: string,
  rolePermissions?: string[],
): boolean {
  if (rolePermissions?.includes("full_access")) return true;
  const role = (roleName ?? "").toUpperCase().trim();
  if (
    isTeacherRole(role) ||
    role === "PARENT" ||
    role === "ECONOME" ||
    role === "COMPTABLE" ||
    role === "DISCIPLINE" ||
    role === "SURVEILLANT_GENERAL" ||
    role === "PHOTOGRAPHER"
  ) {
    return false;
  }
  if (ROLES_FULL.includes(role)) return true;
  if (ROLES_PEDAGOGIQUE.includes(role) || ROLES_SECRETAIRE.includes(role)) return true;
  return (
    !!rolePermissions?.includes("students") ||
    !!rolePermissions?.includes("formation-classe")
  );
}

/** NISU : direction, pédagogie, secrétariat. Les listes de discipline et d'économat montrent le numéro de dossier. */
export function canSeeStudentNisu(
  roleName: string,
  rolePermissions?: string[],
): boolean {
  if (rolePermissions?.includes("full_access")) return true;
  const role = (roleName ?? "").toUpperCase().trim();
  if (
    isTeacherRole(role) ||
    role === "PARENT" ||
    role === "ECONOME" ||
    role === "COMPTABLE" ||
    role === "DISCIPLINE" ||
    role === "SURVEILLANT_GENERAL" ||
    role === "PHOTOGRAPHER"
  ) {
    return false;
  }
  if (ROLES_FULL.includes(role)) return true;
  if (ROLES_PEDAGOGIQUE.includes(role) || ROLES_SECRETAIRE.includes(role)) return true;
  return false;
}

/**
 * Rôles "moniteur" : uniquement le tableau de bord avec bloc Profil / Moniteur
 * (pas d’accès aux menus de gestion : classes, élèves, professeurs, etc.).
 * Enseignant et Parent voient seulement cette vue.
 */
export function isMonitorOnlyRole(roleName: string): boolean {
  return roleName === "PARENT";
}

/** Admin ou directeur pédagogique : redonner l’accès de saisie au professeur. */
export function canResetGradeLock(roleName?: string | null, rolePermissions?: string[]): boolean {
  if (rolePermissions?.includes("full_access")) return true;
  const role = (roleName ?? "").toUpperCase().trim();
  return ROLES_FULL.includes(role) || ROLES_PEDAGOGIQUE.includes(role);
}

/** Accueil monitoring : direction et direction pédagogique. */
export function canSeeSchoolMonitoring(
  roleName: string,
  rolePermissions?: string[],
): boolean {
  if (rolePermissions?.includes("full_access")) return true;
  const role = (roleName ?? "").toUpperCase().trim();
  return ROLES_FULL.includes(role) || ROLES_PEDAGOGIQUE.includes(role);
}

/** Argent sur l'accueil : direction générale et administration, pas la pédagogie. */
export function canSeeMonitoringFinance(
  roleName: string,
  rolePermissions?: string[],
): boolean {
  if (rolePermissions?.includes("full_access")) return true;
  const role = (roleName ?? "").toUpperCase().trim();
  return ROLES_FULL.includes(role);
}
