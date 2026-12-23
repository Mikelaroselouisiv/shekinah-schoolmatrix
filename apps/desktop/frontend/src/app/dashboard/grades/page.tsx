"use client";

import { useState, useEffect } from "react";
import { API_BASE, fetchWithAuth } from "@/src/lib/api";
import { ExportPdfButton } from "@/src/components/ExportPdfButton";

type AcademicYear = { id: string; name: string };
type ClassItem = { id: string; name: string; description?: string | null; level?: string | null; is_preschool: boolean };
type Subject = { id: string; name: string };
type Period = { id: string; name: string; order_index: number };

type FormDataRow = {
  student_id: string;
  student_name: string;
  coefficient?: number;
  grade_value?: number | null;
  detail?: string;
  grade_id?: string | null;
};
type PreschoolFormDataRow = {
  student_id: string;
  student_name: string;
  level: string | null;
  frequency: string | null;
  grade_id: string | null;
};
type CoefficientItem = {
  id: string;
  academic_year_id: string;
  academic_year_name: string;
  class_id: string;
  class_name: string;
  subject_id: string;
  subject_name: string;
  coefficient: number;
  created_at?: string;
};
type ThresholdItem = {
  id: string;
  academic_year_id: string;
  academic_year_name: string;
  class_id: string;
  class_name: string;
  min_average_admis: number;
  min_average_admis_ailleurs: number;
  min_average_redoubler: number;
  min_average_ajourne: number;
};

export default function GradesPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [academicYears, setAcademicYears] = useState<AcademicYear[]>([]);
  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [periods, setPeriods] = useState<Period[]>([]);

  const [academicYearId, setAcademicYearId] = useState("");
  const [classId, setClassId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [periodId, setPeriodId] = useState("");

  const [selectedClass, setSelectedClass] = useState<ClassItem | null>(null);
  const [formLoading, setFormLoading] = useState(false);
  const [teacher, setTeacher] = useState<{ id: number; name: string } | null>(null);
  const [defaultCoefficient, setDefaultCoefficient] = useState<number | null>(null);
  const [rows, setRows] = useState<FormDataRow[]>([]);
  const [preschoolRows, setPreschoolRows] = useState<PreschoolFormDataRow[]>([]);
  const [preschoolStep, setPreschoolStep] = useState<"notes" | "appreciations">("notes");
  const [appreciationRows, setAppreciationRows] = useState<{ student_id: string; student_name: string; appreciation: string }[]>([]);
  const [saving, setSaving] = useState(false);

  const [coefficients, setCoefficients] = useState<CoefficientItem[]>([]);
  const [coefAcademicYearId, setCoefAcademicYearId] = useState("");
  const [coefFilterClass, setCoefFilterClass] = useState("");
  const [classSubjects, setClassSubjects] = useState<Subject[]>([]);
  const [coefForm, setCoefForm] = useState({ class_id: "", subject_id: "", coefficient: "1" });
  const [coefSaving, setCoefSaving] = useState(false);
  const [coefLoading, setCoefLoading] = useState(false);

  const [thresholds, setThresholds] = useState<ThresholdItem[]>([]);
  const [thresholdAcademicYearId, setThresholdAcademicYearId] = useState("");
  const [thresholdFilterClass, setThresholdFilterClass] = useState("");
  const [thresholdForm, setThresholdForm] = useState({
    class_id: "",
    min_average_admis: "10",
    min_average_admis_ailleurs: "8",
    min_average_redoubler: "6",
    min_average_ajourne: "4",
  });
  const [thresholdSaving, setThresholdSaving] = useState(false);
  const [thresholdLoading, setThresholdLoading] = useState(false);

  const [currentUserRole, setCurrentUserRole] = useState<string | null>(null);
  const [teacherClasses, setTeacherClasses] = useState<ClassItem[]>([]);
  const [teacherSubjectsInClass, setTeacherSubjectsInClass] = useState<Subject[]>([]);
  const [canEditGrades, setCanEditGrades] = useState(true);

  async function loadAcademicYearsAndClasses() {
    setError("");
    try {
      const [yearsRes, classesRes, subjectsRes, ctxRes, meRes] = await Promise.all([
        fetchWithAuth(`${API_BASE}/academic-years`),
        fetchWithAuth(`${API_BASE}/classes`),
        fetchWithAuth(`${API_BASE}/subjects`),
        fetchWithAuth(`${API_BASE}/school/current-context`),
        fetchWithAuth(`${API_BASE}/users/me`),
      ]);
      const yearsData = await yearsRes.json();
      const classesData = await classesRes.json();
      const subjectsData = await subjectsRes.json();
      const ctxData = await ctxRes.json();
      const meData = meRes.ok ? await meRes.json() : {};
      if (!yearsRes.ok) throw new Error(yearsData.message || "Erreur années");
      if (!classesRes.ok) throw new Error(classesData.message || "Erreur classes");
      if (!subjectsRes.ok) throw new Error(subjectsData.message || "Erreur matières");
      setAcademicYears(yearsData.academic_years ?? []);
      setClasses(classesData.classes ?? []);
      setSubjects(subjectsData.subjects ?? []);
      setCurrentUserRole(meData.user?.role ?? null);
      const years = yearsData.academic_years ?? [];
      if (years.length > 0) {
        const defaultYearId = ctxRes.ok && ctxData.current_academic_year_id && years.some((y: AcademicYear) => y.id === ctxData.current_academic_year_id)
          ? ctxData.current_academic_year_id
          : years[0].id;
        setAcademicYearId((prev) => (prev === "" ? defaultYearId : prev));
      }
      if (meData.user?.role === "TEACHER") {
        const tcRes = await fetchWithAuth(`${API_BASE}/teachers/me/classes`);
        const tcData = tcRes.ok ? await tcRes.json() : {};
        const tClasses = (tcData.classes ?? []).map((c: { id: string; name: string }) => ({ id: c.id, name: c.name, is_preschool: false }));
        setTeacherClasses(tClasses);
      } else {
        setTeacherClasses([]);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erreur chargement");
    }
  }

  async function loadPeriods() {
    if (!academicYearId) {
      setPeriods([]);
      return;
    }
    try {
      const [periodsRes, ctxRes] = await Promise.all([
        fetchWithAuth(`${API_BASE}/periods?academic_year_id=${academicYearId}`),
        fetchWithAuth(`${API_BASE}/school/current-context`),
      ]);
      const data = await periodsRes.json();
      const ctxData = await ctxRes.json();
      if (!periodsRes.ok) throw new Error(data.message || "Erreur");
      const list = (data.periods ?? []).sort((a: Period, b: Period) => (a.order_index ?? 0) - (b.order_index ?? 0));
      setPeriods(list);
      if (list.length > 0) {
        const defaultPeriodId = ctxRes.ok && ctxData.current_period_id && list.some((p: Period) => p.id === ctxData.current_period_id)
          ? ctxData.current_period_id
          : list[0].id;
        setPeriodId((prev) => (prev === "" ? defaultPeriodId : prev));
      }
    } catch {
      setPeriods([]);
    }
  }

  useEffect(() => {
    loadAcademicYearsAndClasses().finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    loadPeriods();
  }, [academicYearId]);

  useEffect(() => {
    if (academicYears.length > 0 && !coefAcademicYearId) {
      setCoefAcademicYearId(academicYears[0].id);
    }
  }, [academicYears.length, coefAcademicYearId]);

  useEffect(() => {
    if (academicYears.length > 0 && !thresholdAcademicYearId) {
      setThresholdAcademicYearId(academicYears[0].id);
    }
  }, [academicYears.length, thresholdAcademicYearId]);

  async function loadThresholds() {
    if (!thresholdAcademicYearId) {
      setThresholds([]);
      return;
    }
    setThresholdLoading(true);
    try {
      const params = new URLSearchParams();
      params.set("academic_year_id", thresholdAcademicYearId);
      if (thresholdFilterClass) params.set("class_id", thresholdFilterClass);
      const res = await fetchWithAuth(`${API_BASE}/formation-classe/thresholds?${params}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Erreur");
      setThresholds(data.thresholds ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erreur");
      setThresholds([]);
    } finally {
      setThresholdLoading(false);
    }
  }

  useEffect(() => {
    loadThresholds();
  }, [thresholdAcademicYearId, thresholdFilterClass]);

  function handleEditThreshold(t: ThresholdItem) {
    setThresholdAcademicYearId(t.academic_year_id);
    setThresholdForm({
      class_id: t.class_id,
      min_average_admis: String(t.min_average_admis),
      min_average_admis_ailleurs: String(t.min_average_admis_ailleurs),
      min_average_redoubler: String(t.min_average_redoubler),
      min_average_ajourne: String(t.min_average_ajourne),
    });
  }

  async function handleSaveThreshold(e: React.FormEvent) {
    e.preventDefault();
    if (!thresholdAcademicYearId || !thresholdForm.class_id) return;
    const admis = parseFloat(thresholdForm.min_average_admis);
    const admisAilleurs = parseFloat(thresholdForm.min_average_admis_ailleurs);
    const redoubler = parseFloat(thresholdForm.min_average_redoubler);
    const ajourne = parseFloat(thresholdForm.min_average_ajourne);
    if ([admis, admisAilleurs, redoubler, ajourne].some((n) => isNaN(n))) return;
    setThresholdSaving(true);
    setError("");
    try {
      const res = await fetchWithAuth(`${API_BASE}/formation-classe/thresholds`, {
        method: "POST",
        body: JSON.stringify({
          academic_year_id: thresholdAcademicYearId,
          class_id: thresholdForm.class_id,
          min_average_admis: admis,
          min_average_admis_ailleurs: admisAilleurs,
          min_average_redoubler: redoubler,
          min_average_ajourne: ajourne,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Erreur");
      loadThresholds();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erreur");
    } finally {
      setThresholdSaving(false);
    }
  }

  async function loadClassSubjects(classId: string) {
    if (!classId) {
      setClassSubjects([]);
      return;
    }
    try {
      const res = await fetchWithAuth(`${API_BASE}/classes/${classId}/subjects`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Erreur");
      setClassSubjects(data.subjects ?? []);
    } catch {
      setClassSubjects([]);
    }
  }

  useEffect(() => {
    if (coefForm.class_id) {
      loadClassSubjects(coefForm.class_id);
    } else {
      setClassSubjects([]);
      setCoefForm((f) => ({ ...f, subject_id: "" }));
    }
  }, [coefForm.class_id]);

  async function loadCoefficients() {
    if (!coefAcademicYearId) {
      setCoefficients([]);
      return;
    }
    setCoefLoading(true);
    try {
      const params = new URLSearchParams();
      params.set("academic_year_id", coefAcademicYearId);
      if (coefFilterClass) params.set("class_id", coefFilterClass);
      const res = await fetchWithAuth(`${API_BASE}/grades/coefficients?${params}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Erreur");
      setCoefficients(data.coefficients ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erreur");
      setCoefficients([]);
    } finally {
      setCoefLoading(false);
    }
  }

  useEffect(() => {
    loadCoefficients();
  }, [coefAcademicYearId, coefFilterClass]);

  function handleEditCoefficient(c: CoefficientItem) {
    setCoefAcademicYearId(c.academic_year_id);
    setCoefForm({ class_id: c.class_id, subject_id: c.subject_id, coefficient: String(c.coefficient) });
    loadClassSubjects(c.class_id);
  }

  async function handleSaveCoefficient(e: React.FormEvent) {
    e.preventDefault();
    if (!coefAcademicYearId || !coefForm.class_id || !coefForm.subject_id) return;
    const coef = parseFloat(coefForm.coefficient);
    if (isNaN(coef) || coef < 0) return;
    setCoefSaving(true);
    setError("");
    try {
      const res = await fetchWithAuth(`${API_BASE}/grades/coefficients`, {
        method: "POST",
        body: JSON.stringify({
          academic_year_id: coefAcademicYearId,
          class_id: coefForm.class_id,
          subject_id: coefForm.subject_id,
          coefficient: coef,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Erreur");
      setCoefForm((f) => ({ ...f, coefficient: String(coef) }));
      loadCoefficients();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erreur");
    } finally {
      setCoefSaving(false);
    }
  }

  useEffect(() => {
    setSelectedClass(classes.find((c) => c.id === classId) ?? null);
  }, [classId, classes]);

  useEffect(() => {
    if (currentUserRole !== "TEACHER" || !classId) {
      setTeacherSubjectsInClass([]);
      return;
    }
    fetchWithAuth(`${API_BASE}/teachers/me/classes/${classId}/subjects`)
      .then((r) => r.json())
      .then((data) => {
        const list = data.subjects ?? [];
        setTeacherSubjectsInClass(list);
        setSubjectId((prev) => (list.some((s: Subject) => s.id === prev) ? prev : ""));
      })
      .catch(() => setTeacherSubjectsInClass([]));
  }, [currentUserRole, classId]);

  const appreciationStep = !!selectedClass?.is_preschool && preschoolStep === "appreciations";

  useEffect(() => {
    if (!selectedClass?.is_preschool) setPreschoolStep("notes");
  }, [selectedClass?.is_preschool]);

  useEffect(() => {
    if (appreciationStep) return;
    if (!academicYearId || !classId || !subjectId || !periodId) {
      setTeacher(null);
      setDefaultCoefficient(null);
      setRows([]);
      setPreschoolRows([]);
      return;
    }
    const isPreschool = selectedClass?.is_preschool ?? false;
    setFormLoading(true);
    setError("");
    const url = isPreschool
      ? `${API_BASE}/grades/preschool/form-data?academic_year_id=${academicYearId}&class_id=${classId}&subject_id=${subjectId}&period_id=${periodId}`
      : `${API_BASE}/grades/form-data?academic_year_id=${academicYearId}&class_id=${classId}&subject_id=${subjectId}&period_id=${periodId}`;
    fetchWithAuth(url)
      .then((r) => r.json())
      .then((data) => {
        if (data.message && !data.teacher && !data.rows) throw new Error(data.message);
        setTeacher(data.teacher ?? null);
        setCanEditGrades(data.can_edit !== false);
        if (!isPreschool) {
          setDefaultCoefficient(data.default_coefficient ?? null);
          setRows(data.rows ?? []);
          setPreschoolRows([]);
        } else {
          setDefaultCoefficient(null);
          setRows([]);
          setPreschoolRows(data.rows ?? []);
        }
      })
      .catch((e) => {
        setError(e instanceof Error ? e.message : "Erreur");
        setRows([]);
        setPreschoolRows([]);
      })
      .finally(() => setFormLoading(false));
  }, [academicYearId, classId, subjectId, periodId, selectedClass?.is_preschool, appreciationStep]);

  useEffect(() => {
    if (!appreciationStep) return;
    if (!academicYearId || !classId || !periodId) {
      setAppreciationRows([]);
      return;
    }
    setFormLoading(true);
    setError("");
    fetchWithAuth(
      `${API_BASE}/grades/preschool/appreciations?academic_year_id=${academicYearId}&class_id=${classId}&period_id=${periodId}`,
    )
      .then((r) => r.json())
      .then((data) => {
        if (data.message && !data.rows) throw new Error(data.message);
        setCanEditGrades(data.can_edit !== false);
        setAppreciationRows(
          (data.rows ?? []).map((r: { student_id: string; student_name: string; appreciation?: string }) => ({
            student_id: r.student_id,
            student_name: r.student_name,
            appreciation: r.appreciation ?? "",
          })),
        );
      })
      .catch((e) => {
        setError(e instanceof Error ? e.message : "Erreur");
        setAppreciationRows([]);
      })
      .finally(() => setFormLoading(false));
  }, [appreciationStep, academicYearId, classId, periodId]);

  async function handleSaveGrades(e: React.FormEvent) {
    e.preventDefault();
    if (appreciationStep) {
      if (!canEditGrades || !academicYearId || !classId || !periodId) return;
      setSaving(true);
      setError("");
      try {
        const res = await fetchWithAuth(`${API_BASE}/grades/preschool/appreciations`, {
          method: "POST",
          body: JSON.stringify({
            academic_year_id: academicYearId,
            class_id: classId,
            period_id: periodId,
            appreciations: appreciationRows.map((r) => ({
              student_id: r.student_id,
              text: r.appreciation?.trim() || "",
            })),
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || "Erreur enregistrement");
        setError("");
      } catch (e) {
        setError(e instanceof Error ? e.message : "Erreur");
      } finally {
        setSaving(false);
      }
      return;
    }
    if (!canEditGrades || !academicYearId || !classId || !subjectId || !periodId) return;
    const isPreschool = selectedClass?.is_preschool ?? false;
    setSaving(true);
    setError("");
    try {
      const url = isPreschool ? `${API_BASE}/grades/preschool/save` : `${API_BASE}/grades/save`;
      const body = isPreschool
        ? {
            academic_year_id: academicYearId,
            class_id: classId,
            subject_id: subjectId,
            period_id: periodId,
            grades: preschoolRows.map((r) => ({
              student_id: r.student_id,
              level: r.level?.trim() || undefined,
              frequency: r.frequency?.trim() || undefined,
            })),
          }
        : {
            academic_year_id: academicYearId,
            class_id: classId,
            subject_id: subjectId,
            period_id: periodId,
            grades: rows.map((r) => ({
              student_id: r.student_id,
              coefficient: r.coefficient ?? defaultCoefficient ?? 0,
              grade_value: r.grade_value,
              detail: r.detail?.trim() || undefined,
            })),
          };
      const res = await fetchWithAuth(url, { method: "POST", body: JSON.stringify(body) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Erreur enregistrement");
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erreur");
    } finally {
      setSaving(false);
    }
  }

  const isPreschool = selectedClass?.is_preschool ?? false;
  const canLoadForm = appreciationStep
    ? academicYearId && classId && periodId
    : academicYearId && classId && subjectId && periodId;
  const isTeacher = currentUserRole === "TEACHER";
  const classesForSaisie = isTeacher ? teacherClasses : classes;
  const subjectsForSaisie = isTeacher ? teacherSubjectsInClass : subjects;
  const subjectName = subjectsForSaisie.find((s) => s.id === subjectId)?.name ?? subjects.find((s) => s.id === subjectId)?.name ?? "";
  const periodName = periods.find((p) => p.id === periodId)?.name ?? "";

  if (loading) {
    return <div className="animate-pulse text-slate-500">Chargement...</div>;
  }

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-slate-900">Saisie des notes</h2>

      {error && <div className="p-3 rounded-lg bg-red-50 text-red-600 text-sm">{error}</div>}

      <div className="p-5 rounded-xl border border-[var(--app-border)] bg-white">
        <h3 className="font-semibold text-slate-900 mb-4">Sélection</h3>
        {isTeacher && (
          <p className="text-sm text-slate-600 mb-3">Vous ne voyez que les classes et matières qui vous sont assignées.</p>
        )}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Année scolaire</label>
            <select
              value={academicYearId}
              onChange={(e) => { setAcademicYearId(e.target.value); setPeriodId(""); }}
              className="w-full border border-[var(--app-border)] rounded-lg px-3 py-2"
            >
              <option value="">Sélectionner</option>
              {academicYears.map((y) => (
                <option key={y.id} value={y.id}>{y.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Classe</label>
            <select
              value={classId}
              onChange={(e) => setClassId(e.target.value)}
              className="w-full border border-[var(--app-border)] rounded-lg px-3 py-2"
            >
              <option value="">Sélectionner</option>
              {classesForSaisie.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}{"is_preschool" in c && c.is_preschool ? " (préscolaire)" : ""}
                </option>
              ))}
            </select>
          </div>
          {isPreschool ? (
            <div className="flex gap-2">
              <button type="button" onClick={() => setPreschoolStep("notes")} className={`rounded-lg px-3 py-2 text-sm ${preschoolStep === "notes" ? "bg-teal-700 text-white" : "bg-slate-100 text-slate-700"}`}>Notes</button>
              <button type="button" onClick={() => setPreschoolStep("appreciations")} className={`rounded-lg px-3 py-2 text-sm ${preschoolStep === "appreciations" ? "bg-teal-700 text-white" : "bg-slate-100 text-slate-700"}`}>Appréciations</button>
            </div>
          ) : null}
          {!appreciationStep ? (
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Matière</label>
            <select
              value={subjectId}
              onChange={(e) => setSubjectId(e.target.value)}
              className="w-full border border-[var(--app-border)] rounded-lg px-3 py-2"
              disabled={isTeacher && !classId}
            >
              <option value="">Sélectionner</option>
              {isTeacher && classId && teacherSubjectsInClass.length === 0 ? (
                <option value="" disabled>Aucune matière dans cette classe</option>
              ) : (
                subjectsForSaisie.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))
              )}
            </select>
          </div>
          ) : null}
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Période</label>
            <select
              value={periodId}
              onChange={(e) => setPeriodId(e.target.value)}
              className="w-full border border-[var(--app-border)] rounded-lg px-3 py-2"
            >
              <option value="">Sélectionner</option>
              {periods.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {canLoadForm && (
        <>
          {formLoading ? (
            <div className="p-8 text-center text-slate-500">Chargement des élèves et des notes...</div>
          ) : (
            <form onSubmit={handleSaveGrades} className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm text-slate-600">
                  {appreciationStep ? `Appréciation générale — ${periodName}` : `${subjectName} — ${periodName}`}
                  {teacher && !appreciationStep && <span className="ml-2">(Enseignant : {teacher.name})</span>}
                  {isPreschool && !appreciationStep && <span className="ml-2 font-medium text-amber-700">— Évaluation préscolaire</span>}
                </p>
                {canEditGrades ? (
                  <button type="submit" disabled={saving} className="app-btn-primary disabled:opacity-60">
                    {saving ? "Enregistrement..." : appreciationStep ? "Enregistrer les appréciations" : "Enregistrer les notes"}
                  </button>
                ) : (
                  <p className="text-sm text-amber-700 font-medium">
                    {appreciationStep
                      ? "Les appréciations ont été enregistrées. Seuls les responsables peuvent les modifier."
                      : "Les notes ont été enregistrées. Seul le directeur général peut les modifier."}
                  </p>
                )}
              </div>

              {appreciationStep ? (
                <div className="space-y-4">
                  {appreciationRows.map((r) => (
                    <label key={r.student_id} className="block rounded-xl border border-[var(--app-border)] bg-white p-4">
                      <span className="mb-2 block text-sm font-semibold text-slate-900">{r.student_name}</span>
                      <textarea
                        rows={6}
                        value={r.appreciation}
                        disabled={!canEditGrades}
                        onChange={(e) => setAppreciationRows((prev) => prev.map((row) => row.student_id === r.student_id ? { ...row, appreciation: e.target.value } : row))}
                        placeholder="Écrire l’appréciation générale"
                        className="min-h-[168px] w-full resize-y rounded-lg border border-[var(--app-border)] px-3 py-3 text-base leading-7 disabled:bg-slate-50"
                      />
                    </label>
                  ))}
                </div>
              ) : isPreschool ? (
                <div className="overflow-x-auto rounded-xl border border-[var(--app-border)]">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 border-b border-[var(--app-border)]">
                      <tr>
                        <th className="px-4 py-3 font-medium text-slate-900">Élève</th>
                        <th className="px-4 py-3 font-medium text-slate-900 w-32">Niveau</th>
                        <th className="px-4 py-3 font-medium text-slate-900 w-32">Fréquence</th>
                      </tr>
                    </thead>
                    <tbody>
                      {preschoolRows.length === 0 ? (
                        <tr><td colSpan={3} className="px-4 py-8 text-center text-slate-500">Aucun élève dans cette classe</td></tr>
                      ) : (
                        preschoolRows.map((r) => (
                          <tr key={r.student_id} className="border-b border-[var(--app-border)] hover:bg-slate-50/50">
                            <td className="px-4 py-3 font-medium text-slate-900">{r.student_name}</td>
                            <td className="px-4 py-2">
                              <input
                                type="text"
                                value={r.level ?? ""}
                                onChange={(e) => setPreschoolRows((prev) => prev.map((row) => row.student_id === r.student_id ? { ...row, level: e.target.value || null } : row))}
                                placeholder="Ex: A, EA, NA"
                                className="w-full border border-[var(--app-border)] rounded px-2 py-1.5 text-sm disabled:bg-slate-50 disabled:cursor-not-allowed"
                                disabled={!canEditGrades}
                              />
                            </td>
                            <td className="px-4 py-2">
                              <input
                                type="text"
                                value={r.frequency ?? ""}
                                onChange={(e) => setPreschoolRows((prev) => prev.map((row) => row.student_id === r.student_id ? { ...row, frequency: e.target.value || null } : row))}
                                placeholder="Ex: Régulier"
                                className="w-full border border-[var(--app-border)] rounded px-2 py-1.5 text-sm disabled:bg-slate-50 disabled:cursor-not-allowed"
                                disabled={!canEditGrades}
                              />
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-[var(--app-border)]">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 border-b border-[var(--app-border)]">
                      <tr>
                        <th className="px-4 py-3 font-medium text-slate-900">Élève</th>
                        <th className="px-4 py-3 font-medium text-slate-900 w-24">Coef.</th>
                        <th className="px-4 py-3 font-medium text-slate-900 w-28">Points</th>
                        <th className="px-4 py-3 font-medium text-slate-900">Détail</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.length === 0 ? (
                        <tr><td colSpan={4} className="px-4 py-8 text-center text-slate-500">Aucun élève dans cette classe</td></tr>
                      ) : (
                        rows.map((r) => (
                          <tr key={r.student_id} className="border-b border-[var(--app-border)] hover:bg-slate-50/50">
                            <td className="px-4 py-3 font-medium text-slate-900">{r.student_name}</td>
                            <td className="px-4 py-2">
                              <input
                                type="number"
                                step="0.5"
                                min="0"
                                value={r.coefficient ?? defaultCoefficient ?? ""}
                                onChange={(e) => setRows((prev) => prev.map((row) => row.student_id === r.student_id ? { ...row, coefficient: parseFloat(e.target.value) || 0 } : row))}
                                className="w-full border border-[var(--app-border)] rounded px-2 py-1.5 text-sm disabled:bg-slate-50 disabled:cursor-not-allowed"
                                disabled={!canEditGrades}
                              />
                            </td>
                            <td className="px-4 py-2">
                              <input
                                type="number"
                                step="0.01"
                                min="0"
                                value={r.grade_value ?? ""}
                                onChange={(e) => {
                                  const v = e.target.value;
                                  setRows((prev) => prev.map((row) => row.student_id === r.student_id ? { ...row, grade_value: v === "" ? null : parseFloat(v) } : row));
                                }}
                                placeholder="Points obtenus"
                                className="w-full border border-[var(--app-border)] rounded px-2 py-1.5 text-sm disabled:bg-slate-50 disabled:cursor-not-allowed"
                                disabled={!canEditGrades}
                              />
                            </td>
                            <td className="px-4 py-2">
                              <input
                                type="text"
                                value={r.detail ?? ""}
                                onChange={(e) => setRows((prev) => prev.map((row) => row.student_id === r.student_id ? { ...row, detail: e.target.value } : row))}
                                placeholder="Optionnel"
                                className="w-full border border-[var(--app-border)] rounded px-2 py-1.5 text-sm disabled:bg-slate-50 disabled:cursor-not-allowed"
                                disabled={!canEditGrades}
                              />
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </form>
          )}
        </>
      )}

      {classes.some((c) => !c.is_preschool) && (
        <>
          <div className="p-5 rounded-xl border border-[var(--app-border)] bg-white">
            <h3 className="font-semibold text-slate-900 mb-4">Seuils de décision de fin d&apos;année (hors préscolaire)</h3>
            <form onSubmit={handleSaveThreshold} className="space-y-4 mb-4">
              <div className="flex flex-wrap gap-4 items-end">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Année académique</label>
                  <select
                    value={thresholdAcademicYearId}
                    onChange={(e) => setThresholdAcademicYearId(e.target.value)}
                    className="border border-[var(--app-border)] rounded-lg px-3 py-2 min-w-[160px]"
                    required
                  >
                    <option value="">Sélectionner</option>
                    {academicYears.map((y) => (
                      <option key={y.id} value={y.id}>{y.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Classe</label>
                  <select
                    value={thresholdForm.class_id}
                    onChange={(e) => setThresholdForm((f) => ({ ...f, class_id: e.target.value }))}
                    className="border border-[var(--app-border)] rounded-lg px-3 py-2 min-w-[160px]"
                    required
                  >
                    <option value="">Sélectionner</option>
                    {classes.filter((c) => !c.is_preschool).map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Admis (min. moyenne /10)</label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    max="10"
                    value={thresholdForm.min_average_admis}
                    onChange={(e) => setThresholdForm((f) => ({ ...f, min_average_admis: e.target.value }))}
                    className="border border-[var(--app-border)] rounded-lg px-3 py-2 w-full"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Admis ailleurs (min. /10)</label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    max="10"
                    value={thresholdForm.min_average_admis_ailleurs}
                    onChange={(e) => setThresholdForm((f) => ({ ...f, min_average_admis_ailleurs: e.target.value }))}
                    className="border border-[var(--app-border)] rounded-lg px-3 py-2 w-full"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Redoubler (min. /10)</label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    max="10"
                    value={thresholdForm.min_average_redoubler}
                    onChange={(e) => setThresholdForm((f) => ({ ...f, min_average_redoubler: e.target.value }))}
                    className="border border-[var(--app-border)] rounded-lg px-3 py-2 w-full"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Ajourné (min. /10)</label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    max="10"
                    value={thresholdForm.min_average_ajourne}
                    onChange={(e) => setThresholdForm((f) => ({ ...f, min_average_ajourne: e.target.value }))}
                    className="border border-[var(--app-border)] rounded-lg px-3 py-2 w-full"
                  />
                </div>
              </div>
              <p className="text-xs text-slate-500">Renvoyé définitivement = moyenne &lt; seuil Ajourné</p>
              <button type="submit" disabled={thresholdSaving || !thresholdAcademicYearId} className="app-btn-primary disabled:opacity-60">
                {thresholdSaving ? "Enregistrement..." : "Enregistrer les seuils"}
              </button>
            </form>
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <h4 className="font-medium text-slate-900">Seuils définis</h4>
                {thresholds.length > 0 && (
                  <ExportPdfButton
                    table={{
                      title: "Seuils de décision de fin d'année",
                      subtitle: academicYears.find((y) => y.id === thresholdAcademicYearId)?.name,
                      columns: [
                        { header: "Année", key: "academic_year_name" },
                        { header: "Classe", key: "class_name" },
                        { header: "Admis (min.)", key: "min_average_admis" },
                        { header: "Admis ailleurs (min.)", key: "min_average_admis_ailleurs" },
                        { header: "Redoubler (min.)", key: "min_average_redoubler" },
                        { header: "Ajourné (min.)", key: "min_average_ajourne" },
                      ],
                      rows: thresholds.map((t) => ({
                        academic_year_name: t.academic_year_name,
                        class_name: t.class_name,
                        min_average_admis: t.min_average_admis,
                        min_average_admis_ailleurs: t.min_average_admis_ailleurs,
                        min_average_redoubler: t.min_average_redoubler,
                        min_average_ajourne: t.min_average_ajourne,
                      })),
                    }}
                    filename="seuils-decision-fin-annee.pdf"
                    label="Exporter en PDF"
                    className="text-sm px-2 py-1.5 rounded border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                  />
                )}
              </div>
              <div className="flex flex-wrap gap-3 mb-3">
                <select
                  value={thresholdFilterClass}
                  onChange={(e) => setThresholdFilterClass(e.target.value)}
                  className="border border-[var(--app-border)] rounded-lg px-3 py-2 text-sm"
                >
                  <option value="">Toutes les classes</option>
                  {classes.filter((c) => !c.is_preschool).map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
              {thresholdLoading ? (
                <p className="text-slate-500 text-sm py-4">Chargement...</p>
              ) : thresholds.length === 0 ? (
                <p className="text-slate-500 text-sm py-4">Aucun seuil défini. Sélectionnez une année académique.</p>
              ) : (
                <div className="overflow-x-auto rounded-lg border border-[var(--app-border)]">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 border-b border-[var(--app-border)]">
                      <tr>
                        <th className="px-4 py-2 font-medium text-slate-900">Année</th>
                        <th className="px-4 py-2 font-medium text-slate-900">Classe</th>
                        <th className="px-4 py-2 font-medium text-slate-900 w-20">Admis</th>
                        <th className="px-4 py-2 font-medium text-slate-900 w-20">Admis ailleurs</th>
                        <th className="px-4 py-2 font-medium text-slate-900 w-20">Redoubler</th>
                        <th className="px-4 py-2 font-medium text-slate-900 w-20">Ajourné</th>
                        <th className="px-4 py-2 font-medium text-slate-900 w-24">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {thresholds.map((t) => (
                        <tr key={t.id} className="border-b border-[var(--app-border)] hover:bg-slate-50/50">
                          <td className="px-4 py-2 text-slate-700">{t.academic_year_name}</td>
                          <td className="px-4 py-2 text-slate-700">{t.class_name}</td>
                          <td className="px-4 py-2 font-medium text-slate-900">{t.min_average_admis}</td>
                          <td className="px-4 py-2 font-medium text-slate-900">{t.min_average_admis_ailleurs}</td>
                          <td className="px-4 py-2 font-medium text-slate-900">{t.min_average_redoubler}</td>
                          <td className="px-4 py-2 font-medium text-slate-900">{t.min_average_ajourne}</td>
                          <td className="px-4 py-2">
                            <button
                              type="button"
                              onClick={() => handleEditThreshold(t)}
                              className="text-[var(--school-accent-1)] hover:underline text-xs"
                            >
                              Modifier
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>

          <div className="p-5 rounded-xl border border-[var(--app-border)] bg-white">
            <h3 className="font-semibold text-slate-900 mb-4">Définir les coefficients (hors préscolaire)</h3>
            
            <form onSubmit={handleSaveCoefficient} className="flex flex-wrap gap-4 items-end mb-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Année académique</label>
                <select
                  value={coefAcademicYearId}
                  onChange={(e) => setCoefAcademicYearId(e.target.value)}
                  className="border border-[var(--app-border)] rounded-lg px-3 py-2 min-w-[160px]"
                  required
                >
                  <option value="">Sélectionner</option>
                  {academicYears.map((y) => (
                    <option key={y.id} value={y.id}>{y.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Classe</label>
                <select
                  value={coefForm.class_id}
                  onChange={(e) => setCoefForm((f) => ({ ...f, class_id: e.target.value, subject_id: "" }))}
                  className="border border-[var(--app-border)] rounded-lg px-3 py-2 min-w-[160px]"
                  required
                >
                  <option value="">Sélectionner</option>
                  {classes.filter((c) => !c.is_preschool).map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Matière</label>
                <select
                  value={coefForm.subject_id}
                  onChange={(e) => setCoefForm((f) => ({ ...f, subject_id: e.target.value }))}
                  className="border border-[var(--app-border)] rounded-lg px-3 py-2 min-w-[160px]"
                  required
                  disabled={!coefForm.class_id}
                >
                  <option value="">{coefForm.class_id ? "Sélectionner" : "Choisir une classe d'abord"}</option>
                  {classSubjects.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Coefficient</label>
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  value={coefForm.coefficient}
                  onChange={(e) => setCoefForm((f) => ({ ...f, coefficient: e.target.value }))}
                  className="border border-[var(--app-border)] rounded-lg px-3 py-2 w-24"
                  required
                />
              </div>
              <button type="submit" disabled={coefSaving || !coefAcademicYearId} className="app-btn-primary disabled:opacity-60">
                {coefSaving ? "Enregistrement..." : "Enregistrer le coefficient"}
              </button>
            </form>
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <h4 className="font-medium text-slate-900">Coefficients définis</h4>
                {coefficients.length > 0 && (
                  <ExportPdfButton
                    table={{
                      title: "Coefficients par classe et matière",
                      subtitle: academicYears.find((y) => y.id === coefAcademicYearId)?.name,
                      columns: [
                        { header: "Année", key: "academic_year_name" },
                        { header: "Classe", key: "class_name" },
                        { header: "Matière", key: "subject_name" },
                        { header: "Coef.", key: "coefficient" },
                      ],
                      rows: coefficients.map((c) => ({
                        academic_year_name: c.academic_year_name,
                        class_name: c.class_name,
                        subject_name: c.subject_name,
                        coefficient: c.coefficient,
                      })),
                    }}
                    filename="coefficients-matieres.pdf"
                    label="Exporter en PDF"
                    className="text-sm px-2 py-1.5 rounded border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                  />
                )}
              </div>
              <div className="flex flex-wrap gap-3 mb-3">
                <select
                  value={coefFilterClass}
                  onChange={(e) => setCoefFilterClass(e.target.value)}
                  className="border border-[var(--app-border)] rounded-lg px-3 py-2 text-sm"
                >
                  <option value="">Toutes les classes</option>
                  {classes.filter((c) => !c.is_preschool).map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
              {coefLoading ? (
                <p className="text-slate-500 text-sm py-4">Chargement...</p>
              ) : coefficients.length === 0 ? (
                <p className="text-slate-500 text-sm py-4">Aucun coefficient défini. Sélectionnez une année académique pour afficher la liste.</p>
              ) : (
                <div className="overflow-x-auto rounded-lg border border-[var(--app-border)]">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 border-b border-[var(--app-border)]">
                      <tr>
                        <th className="px-4 py-2 font-medium text-slate-900">Année</th>
                        <th className="px-4 py-2 font-medium text-slate-900">Classe</th>
                        <th className="px-4 py-2 font-medium text-slate-900">Matière</th>
                        <th className="px-4 py-2 font-medium text-slate-900 w-20">Coef.</th>
                        <th className="px-4 py-2 font-medium text-slate-900 w-24">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {coefficients.map((c) => (
                        <tr key={c.id} className="border-b border-[var(--app-border)] hover:bg-slate-50/50">
                          <td className="px-4 py-2 text-slate-700">{c.academic_year_name}</td>
                          <td className="px-4 py-2 text-slate-700">{c.class_name}</td>
                          <td className="px-4 py-2 text-slate-700">{c.subject_name}</td>
                          <td className="px-4 py-2 font-medium text-slate-900">{c.coefficient}</td>
                          <td className="px-4 py-2">
                            <button
                              type="button"
                              onClick={() => handleEditCoefficient(c)}
                              className="text-[var(--school-accent-1)] hover:underline text-xs"
                            >
                              Modifier
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {!canLoadForm && !formLoading && (
        <p className="text-slate-500 text-sm">Sélectionnez une année, une classe, une matière et une période pour afficher le tableau de saisie.</p>
      )}
    </div>
  );
}
