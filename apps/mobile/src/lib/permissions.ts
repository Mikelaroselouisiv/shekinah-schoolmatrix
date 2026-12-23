/**
 * Port mobile de apps/desktop/.../dashboardRoles.ts
 * + helpers tabs (productMap).
 */

import {
  MOBILE_FAMILIES,
  PRODUCT_SCREENS,
  type MobileFamilyId,
  type MobileTabId,
  type ProductScreen,
} from '../../spec/productMap';

export const ROLES_FULL: string[] = [
  'SUPER_ADMIN',
  'DIRECTEUR_GENERAL',
  'SCHOOL_ADMIN',
];

/** Direction / coordinateurs — peuvent modifier une fiche élève (pas prof, économe, comptable, parent). */
export const ROLES_STUDENT_EDIT: string[] = [
  ...ROLES_FULL,
  'DIRECTEUR_PEDAGOGIQUE',
  'DIRECTEUR_PEDAGOGIQUE_PRESCOLAIRE',
  'DIRECTEUR_PEDAGOGIQUE_FONDAMENTAL',
  'DIRECTEUR_PEDAGOGIQUE_FONDAMENTAL_2',
  'DIRECTEUR_PEDAGOGIQUE_FONDAMENTAL_3',
  'DIRECTEUR_PEDAGOGIQUE_SECONDAIRE',
  'DIRECTEUR_PEDAGOGIQUE_FORMATION_SUPERIEURE',
  'CENSEUR',
  'ADMIN_PRESCOLAIRE',
  'ADMIN_FONDAMENTAL',
  'ADMIN_SECONDAIRE',
];

/**
 * Une école peut renommer le rôle TEACHER (ex. « PROFESSEUR ») : le role_id
 * reste le même, seul le libellé change. Reconnaître les alias.
 */
export const TEACHER_ROLE_NAMES: string[] = [
  'TEACHER',
  'PROFESSEUR',
  'PROFESSEURE',
  'PROF',
  'ENSEIGNANT',
  'ENSEIGNANTE',
];

export function isTeacherRole(role?: string | null): boolean {
  const key = (role ?? '').toUpperCase().trim();
  if (TEACHER_ROLE_NAMES.includes(key)) return true;
  return key.includes('TEACHER') || key.includes('PROFESSEUR') || key.includes('ENSEIGNANT');
}

export function isParentRole(role?: string | null): boolean {
  return (role ?? '').toUpperCase().trim() === 'PARENT';
}

export function isSupervisorRole(role?: string | null): boolean {
  const key = (role ?? '').toUpperCase().trim();
  return key === 'SURVEILLANT_GENERAL' || key === 'DISCIPLINE';
}

export function isEconomeRole(role?: string | null): boolean {
  return (role ?? '').toUpperCase().trim() === 'ECONOME';
}

/** Direction, secrétariat, censeurs et discipline : ajuster les listes de classe. */
export function canManageRosters(
  roleName?: string | null,
  rolePermissions?: string[],
): boolean {
  if (isTeacherRole(roleName) || isParentRole(roleName) || isEconomeRole(roleName)) return false;
  const role = (roleName ?? '').toUpperCase().trim();
  if (role === 'COMPTABLE' || role === 'PHOTOGRAPHER') return false;
  if (rolePermissions?.includes('full_access')) return true;
  if (ROLES_FULL.includes(role) || ROLES_STUDENT_EDIT.includes(role) || isSupervisorRole(role)) {
    return true;
  }
  if (
    role.startsWith('SECRETAIRE') ||
    role.startsWith('DIRECTEUR') ||
    role === 'ADMINISTRATEUR' ||
    role === 'CENSEUR'
  ) {
    return true;
  }
  return !!rolePermissions?.includes('students') || !!rolePermissions?.includes('formation-classe');
}

const ROLES_HORAIRES_ET_NOTES = ['DIRECTEUR_PEDAGOGIQUE', 'CENSEUR'];
const ROLES_HORAIRES_SEUL = [
  'ADMIN_PRESCOLAIRE',
  'ADMIN_FONDAMENTAL',
  'ADMIN_SECONDAIRE',
];
const ROLES_ECONOME = ['ECONOME'];
const ROLES_COMPTABLE = ['COMPTABLE'];
const ROLES_DISCIPLINE = ['DISCIPLINE', 'SURVEILLANT_GENERAL'];
const ROLES_PHOTOGRAPHY = ['PHOTOGRAPHER'];

type NavItem = {
  permissionKey: string;
  allowedRoles: string[];
};

const DESKTOP_NAV: NavItem[] = [
  { permissionKey: 'subjects', allowedRoles: [...ROLES_FULL, ...ROLES_STUDENT_EDIT, 'SECRETAIRE_GENERAL'] },
  { permissionKey: 'classes', allowedRoles: [...ROLES_FULL, ...ROLES_STUDENT_EDIT, 'SECRETAIRE_GENERAL'] },
  { permissionKey: 'rooms', allowedRoles: [...ROLES_FULL, ...ROLES_STUDENT_EDIT, 'SECRETAIRE_GENERAL'] },
  { permissionKey: 'academic-years', allowedRoles: [...ROLES_FULL, 'SECRETAIRE_GENERAL'] },
  { permissionKey: 'teachers', allowedRoles: [...ROLES_FULL, ...ROLES_STUDENT_EDIT, 'SECRETAIRE_GENERAL'] },
  {
    permissionKey: 'schedule',
    allowedRoles: [...ROLES_FULL, ...ROLES_HORAIRES_ET_NOTES, ...ROLES_HORAIRES_SEUL, 'SECRETAIRE_GENERAL'],
  },
  { permissionKey: 'students', allowedRoles: [...ROLES_FULL, 'SECRETAIRE_GENERAL'] },
  {
    permissionKey: 'grades',
    allowedRoles: [...ROLES_FULL, ...ROLES_HORAIRES_ET_NOTES, 'SECRETAIRE_GENERAL', ...TEACHER_ROLE_NAMES],
  },
  { permissionKey: 'teacher-hub', allowedRoles: [...TEACHER_ROLE_NAMES] },
  { permissionKey: 'discipline', allowedRoles: [...ROLES_FULL, ...ROLES_DISCIPLINE, 'SECRETAIRE_GENERAL'] },
  { permissionKey: 'formation-classe', allowedRoles: [...ROLES_FULL, ...ROLES_STUDENT_EDIT, 'SECRETAIRE_GENERAL'] },
  { permissionKey: 'finance', allowedRoles: [...ROLES_FULL, ...ROLES_ECONOME] },
  {
    permissionKey: 'stats-academiques',
    allowedRoles: [...ROLES_FULL, ...ROLES_HORAIRES_ET_NOTES],
  },
  {
    permissionKey: 'stats-financieres',
    allowedRoles: [...ROLES_FULL, ...ROLES_COMPTABLE],
  },
  {
    permissionKey: 'fiche-eleve',
    allowedRoles: [
      ...ROLES_FULL,
      ...ROLES_HORAIRES_ET_NOTES,
      ...ROLES_HORAIRES_SEUL,
      ...ROLES_ECONOME,
      'PARENT',
    ],
  },
  { permissionKey: 'photography', allowedRoles: [...ROLES_FULL, ...ROLES_PHOTOGRAPHY, 'SECRETAIRE_GENERAL'] },
  { permissionKey: 'school', allowedRoles: [...ROLES_FULL] },
  { permissionKey: 'users', allowedRoles: [...ROLES_FULL] },
];

function canSeeByPermissions(permissionKey: string, rolePermissions: string[]): boolean {
  if (rolePermissions.includes('full_access')) return true;
  if (permissionKey === 'dashboard' || permissionKey === 'public') return true;
  if (permissionKey === 'finance') {
    return rolePermissions.includes('finance') || rolePermissions.includes('economat');
  }
  if (permissionKey === 'stats-financieres') {
    return (
      rolePermissions.includes('stats-financieres') ||
      rolePermissions.includes('finance') ||
      rolePermissions.includes('comptabilite')
    );
  }
  if (permissionKey === 'rooms') {
    return rolePermissions.includes('rooms') || rolePermissions.includes('classes');
  }
  if (permissionKey === 'classes') {
    return (
      rolePermissions.includes('classes') ||
      rolePermissions.includes('rooms') ||
      rolePermissions.includes('teachers')
    );
  }
  if (permissionKey === 'stats-academiques') {
    return rolePermissions.includes('stats-academiques');
  }
  if (permissionKey === 'teacher-hub') {
    return rolePermissions.includes('teacher-hub');
  }
  return rolePermissions.includes(permissionKey);
}

export function canAccessPermission(
  roleName: string,
  permissionKey: string,
  rolePermissions?: string[],
): boolean {
  if (permissionKey === 'dashboard' || permissionKey === 'public') return true;
  if (isTeacherRole(roleName) && permissionKey === 'teacher-hub') return true;
  if (isTeacherRole(roleName) && permissionKey === 'stats-academiques') return true;
  if (
    isTeacherRole(roleName) &&
    (permissionKey === 'fiche-eleve' || permissionKey === 'students')
  ) {
    return false;
  }
  if (rolePermissions && rolePermissions.length > 0) {
    return canSeeByPermissions(permissionKey, rolePermissions);
  }
  if (ROLES_FULL.includes(roleName)) return true;
  const item = DESKTOP_NAV.find((n) => n.permissionKey === permissionKey);
  if (!item) return false;
  return item.allowedRoles.includes(roleName);
}

export function canSeeSensitiveDashboardStats(
  roleName: string,
  rolePermissions?: string[],
): boolean {
  if (rolePermissions?.includes('full_access')) return true;
  return ROLES_FULL.includes(roleName);
}

/** Admin ou directeur pédagogique : redonner l’accès de saisie au professeur. */
export function canResetGradeLock(
  roleName?: string | null,
  rolePermissions?: string[],
): boolean {
  if (rolePermissions?.includes('full_access')) return true;
  const role = (roleName ?? '').toUpperCase().trim();
  return (
    ROLES_FULL.includes(role) ||
    role === 'ADMINISTRATEUR' ||
    role === 'DIRECTEUR_ADMINISTRATIF' ||
    ROLES_STUDENT_EDIT.includes(role)
  );
}

/** Modification fiche / inscription — direction & coordinateurs uniquement. */
export function canEditStudent(
  roleName: string,
  rolePermissions?: string[],
): boolean {
  if (rolePermissions?.includes('full_access')) return true;
  if (rolePermissions?.includes('students')) return true;
  return ROLES_STUDENT_EDIT.includes(roleName);
}

/** NISU : direction, pédagogie, secrétariat — pas parent, prof, économe. */
export function canSeeStudentNisu(
  roleName: string,
  rolePermissions?: string[],
): boolean {
  if (rolePermissions?.includes('full_access')) return true;
  const role = (roleName ?? '').toUpperCase().trim();
  if (
    isTeacherRole(role) ||
    isParentRole(role) ||
    role === 'ECONOME' ||
    role === 'COMPTABLE' ||
    role === 'DISCIPLINE' ||
    role === 'SURVEILLANT_GENERAL' ||
    role === 'PHOTOGRAPHER'
  ) {
    return false;
  }
  if (ROLES_FULL.includes(role)) return true;
  if (ROLES_STUDENT_EDIT.includes(role)) return true;
  if (
    role === 'SECRETAIRE_GENERAL' ||
    role === 'SECRETAIRE_FORMATION_SUPERIEURE' ||
    role === 'ADMINISTRATEUR' ||
    role === 'DIRECTEUR_ADMINISTRATIF'
  ) {
    return true;
  }
  return false;
}

export function canSeeFinanceTab(
  roleName: string,
  rolePermissions?: string[],
): boolean {
  return (
    canAccessPermission(roleName, 'finance', rolePermissions) ||
    canAccessPermission(roleName, 'stats-financieres', rolePermissions)
  );
}

export function getVisibleTabIds(
  roleName: string,
  rolePermissions?: string[],
  options?: { hasLinkedChildren?: boolean },
): MobileTabId[] {
  const tabs: MobileTabId[] = ['home'];
  const hasKids = roleName === 'PARENT' || !!options?.hasLinkedChildren;

  if (roleName === 'PARENT') {
    // Parent : Enfants (N fiches liées), pas de Tableau de bord ops.
    tabs.push('children');
  } else {
    tabs.push('work');
    // Staff aussi parent : Work + Mes enfants (liés uniquement).
    if (hasKids) tabs.push('children');
  }

  // Annuaire professionnel — pas Discipline / Photo / Parent / Professeur.
  if (
    roleName !== 'PARENT' &&
    !isTeacherRole(roleName) &&
    (canAccessPermission(roleName, 'fiche-eleve', rolePermissions) ||
      canAccessPermission(roleName, 'students', rolePermissions) ||
      ROLES_FULL.includes(roleName))
  ) {
    tabs.push('students');
  }

  if (canSeeFinanceTab(roleName, rolePermissions)) {
    tabs.push('finance');
  }

  tabs.push('profile');
  return tabs;
}

export function getVisibleFamilies(
  roleName: string,
  rolePermissions?: string[],
): typeof MOBILE_FAMILIES {
  return MOBILE_FAMILIES.filter((family) => {
    if (family.id === 'account') return true;
    return screensForFamilyVisible(family.id, roleName, rolePermissions).length > 0;
  });
}

export function screensForFamilyVisible(
  familyId: MobileFamilyId,
  roleName: string,
  rolePermissions?: string[],
): ProductScreen[] {
  return PRODUCT_SCREENS.filter((s) => {
    if (s.mobileFamily !== familyId) return false;
    if (s.phase === 'desktop-only') return false;
    // Parent : fiches via onglet Enfants, pas via Menu.
    if (roleName === 'PARENT' && s.id === 'fiche-eleve') return false;
    // Professeur : pas de fiche élève dans le menu.
    if (isTeacherRole(roleName) && s.id === 'fiche-eleve') return false;
    return canAccessPermission(roleName, s.permissionKey, rolePermissions);
  });
}

export function getHomeShortcuts(
  roleName: string,
  rolePermissions?: string[],
): ProductScreen[] {
  return PRODUCT_SCREENS.filter(
    (s) =>
      s.desktopPath &&
      s.desktopPath !== '/dashboard' &&
      s.phase !== 'desktop-only' &&
      s.id !== 'login' &&
      s.id !== 'signup' &&
      canAccessPermission(roleName, s.permissionKey, rolePermissions),
  ).slice(0, 6);
}
