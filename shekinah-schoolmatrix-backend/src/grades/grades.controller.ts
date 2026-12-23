import { Controller, Get, Post, Delete, Body, Query, Param, UseGuards, Req, ForbiddenException, BadRequestException } from '@nestjs/common';
import { GradesService } from './grades.service';
import { PreschoolGradesService } from './preschool-grades.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ParentScopeGuard } from '../auth/parent-scope.guard';
import {
  DenyParents,
  ParentScopedStudent,
} from '../auth/parent-scope.decorator';
import { isTeacherRoleName } from '../roles/roles.constants';
import { LevelScopeService, type RequestActor } from '../auth/level-scope.service';

const STUDENT_QUERY = { in: 'query', key: 'student_id' } as const;

@Controller('grades')
@UseGuards(JwtAuthGuard, ParentScopeGuard)
export class GradesController {
  constructor(
    private readonly gradesService: GradesService,
    private readonly preschoolGradesService: PreschoolGradesService,
    private readonly levelScope: LevelScopeService,
  ) {}

  @DenyParents()
  @Get('teacher-for-class-subject')
  async getTeacher(
    @Query('class_id') classId?: string,
    @Query('subject_id') subjectId?: string,
  ) {
    const teacher = await this.gradesService.getTeacherForClassSubject(classId!, subjectId!);
    return { ok: true, teacher };
  }

  @DenyParents()
  @Get('coefficients')
  async listCoefficients(
    @Query('academic_year_id') academicYearId?: string,
    @Query('class_id') classId?: string,
  ) {
    const list = await this.gradesService.findAllCoefficients({
      academic_year_id: academicYearId,
      class_id: classId,
    });
    return { ok: true, coefficients: list };
  }

  @DenyParents()
  @Post('coefficients')
  async setCoefficient(@Body() body: {
    academic_year_id: string;
    class_id: string;
    subject_id: string;
    coefficient: number;
  }) {
    const c = await this.gradesService.setCoefficient(body);
    return { ok: true, coefficient: c };
  }

  @DenyParents()
  @Delete('coefficients/:id')
  async deleteCoefficient(@Param('id') id: string) {
    await this.gradesService.deleteCoefficient(id);
    return { ok: true };
  }

  /** Grille de saisie : contient les notes de toute la classe. */
  @DenyParents()
  @Get('form-data')
  async getFormData(
    @Req() req: { user?: { role?: string; userId?: number; sub?: number; id?: number } },
    @Query('academic_year_id') academicYearId?: string,
    @Query('class_id') classId?: string,
    @Query('subject_id') subjectId?: string,
    @Query('period_id') periodId?: string,
    @Query('room_id') roomId?: string,
  ) {
    const uid = req.user?.userId ?? req.user?.sub ?? req.user?.id;
    const data = await this.gradesService.getGradesFormData({
      academic_year_id: academicYearId!,
      class_id: classId!,
      subject_id: subjectId!,
      period_id: periodId!,
      room_id: roomId || undefined,
      teacher_id: isTeacherRoleName(req.user?.role) ? uid : undefined,
    });
    const role = req.user?.role;
    const hasExisting = (data.rows?.length && data.rows.some((r: { grade_id?: string | null }) => r.grade_id)) ?? false;
    const can_edit = !isTeacherRoleName(role) || !hasExisting;
    return { ok: true, ...data, can_edit: !!can_edit };
  }

  @DenyParents()
  @Post('save')
  async saveGrades(
    @Req() req: { user?: { role?: string } },
    @Body() body: {
      academic_year_id: string;
      class_id: string;
      subject_id: string;
      period_id: string;
      grades: { student_id: string; coefficient: number; grade_value: number | null; detail?: string }[];
    },
  ) {
    if (isTeacherRoleName(req.user?.role)) {
      const hasExisting = await this.gradesService.hasExistingGrades({
        academic_year_id: body.academic_year_id,
        class_id: body.class_id,
        subject_id: body.subject_id,
        period_id: body.period_id,
        student_ids: body.grades.map((g) => g.student_id).filter(Boolean),
      });
      if (hasExisting) {
        throw new ForbiddenException(
          'Les notes ont déjà été enregistrées. Un professeur ne peut plus les modifier.',
        );
      }
    }
    await this.gradesService.saveGrades(body);
    return { ok: true };
  }

  @ParentScopedStudent(STUDENT_QUERY)
  @Get('student-exam-results')
  async studentExamResults(
    @Query('student_id') studentId?: string,
    @Query('academic_year_id') academicYearId?: string,
  ) {
    const data = await this.gradesService.getStudentExamResults(studentId!, academicYearId!);
    return { ok: true, ...data };
  }

  @DenyParents()
  @Get('preschool/form-data')
  async getPreschoolFormData(
    @Req() req: { user?: { role?: string; userId?: number; sub?: number; id?: number } },
    @Query('academic_year_id') academicYearId?: string,
    @Query('class_id') classId?: string,
    @Query('subject_id') subjectId?: string,
    @Query('period_id') periodId?: string,
    @Query('room_id') roomId?: string,
  ) {
    const uid = req.user?.userId ?? req.user?.sub ?? req.user?.id;
    const data = await this.preschoolGradesService.getPreschoolFormData({
      academic_year_id: academicYearId!,
      class_id: classId!,
      subject_id: subjectId!,
      period_id: periodId!,
      room_id: roomId || undefined,
      teacher_id: isTeacherRoleName(req.user?.role) ? uid : undefined,
    });
    const role = req.user?.role;
    const hasExisting = (data.rows?.length && data.rows.some((r: { grade_id?: string | null }) => r.grade_id)) ?? false;
    const can_edit = !isTeacherRoleName(role) || !hasExisting;
    return { ok: true, ...data, can_edit: !!can_edit };
  }

  @DenyParents()
  @Post('preschool/save')
  async savePreschoolGrades(
    @Req() req: { user?: { role?: string } },
    @Body() body: {
      academic_year_id: string;
      class_id: string;
      subject_id: string;
      period_id: string;
      grades: { student_id: string; level?: string; frequency?: string; observation?: string }[];
      appreciations?: { student_id: string; text?: string | null }[];
      decisions?: { assignment_id: string; decision?: string | null }[];
    },
  ) {
    if (isTeacherRoleName(req.user?.role)) {
      const hasExisting = await this.preschoolGradesService.hasExistingPreschoolGrades({
        academic_year_id: body.academic_year_id,
        class_id: body.class_id,
        subject_id: body.subject_id,
        period_id: body.period_id,
        student_ids: body.grades.map((g) => g.student_id).filter(Boolean),
      });
      if (hasExisting) {
        throw new ForbiddenException(
          'Les notes ont déjà été enregistrées. Un professeur ne peut plus les modifier.',
        );
      }
    }
    await this.preschoolGradesService.savePreschoolGrades(body);
    return { ok: true };
  }

  @DenyParents()
  @Get('preschool/appreciations')
  async getPreschoolAppreciations(
    @Req() req: { user?: { role?: string; userId?: number; sub?: number; id?: number } },
    @Query('academic_year_id') academicYearId?: string,
    @Query('class_id') classId?: string,
    @Query('period_id') periodId?: string,
    @Query('room_id') roomId?: string,
  ) {
    if (!academicYearId || !classId || !periodId) {
      throw new BadRequestException('Année, classe et contrôle sont requis.');
    }
    const uid = req.user?.userId ?? req.user?.sub ?? req.user?.id;
    const data = await this.preschoolGradesService.getAppreciationForm({
      academic_year_id: academicYearId,
      class_id: classId,
      period_id: periodId,
      room_id: roomId || undefined,
      teacher_id: isTeacherRoleName(req.user?.role) ? uid : undefined,
    });
    const can_edit = !isTeacherRoleName(req.user?.role) || !data.has_existing;
    return { ok: true, ...data, can_edit: !!can_edit };
  }

  @DenyParents()
  @Post('preschool/appreciations')
  async savePreschoolAppreciations(
    @Req() req: { user?: { role?: string; userId?: number; sub?: number; id?: number } },
    @Body() body: {
      academic_year_id: string;
      class_id: string;
      period_id: string;
      room_id?: string;
      appreciations: { student_id: string; text?: string | null }[];
    },
  ) {
    if (!body.academic_year_id || !body.class_id || !body.period_id) {
      throw new BadRequestException('Année, classe et contrôle sont requis.');
    }
    const uid = req.user?.userId ?? req.user?.sub ?? req.user?.id;
    const teacher = isTeacherRoleName(req.user?.role);
    if (teacher) {
      const form = await this.preschoolGradesService.getAppreciationForm({
        academic_year_id: body.academic_year_id,
        class_id: body.class_id,
        period_id: body.period_id,
        room_id: body.room_id || undefined,
        teacher_id: uid,
      });
      if (form.has_existing) {
        throw new ForbiddenException(
          'Les appréciations ont déjà été enregistrées. Un professeur ne peut plus les modifier.',
        );
      }
    }
    await this.preschoolGradesService.saveAppreciations({
      academic_year_id: body.academic_year_id,
      class_id: body.class_id,
      period_id: body.period_id,
      room_id: body.room_id || undefined,
      teacher_id: teacher ? uid : undefined,
      appreciations: body.appreciations ?? [],
    });
    return { ok: true };
  }

  @ParentScopedStudent(STUDENT_QUERY)
  @Get('preschool/student-results')
  async getPreschoolStudentResults(
    @Query('student_id') studentId?: string,
    @Query('academic_year_id') academicYearId?: string,
  ) {
    const data = await this.preschoolGradesService.getStudentPreschoolResults(studentId!, academicYearId!);
    return { ok: true, ...data };
  }

  @ParentScopedStudent(STUDENT_QUERY)
  @Get()
  async list(
    @Req() req: { user?: RequestActor },
    @Query('academic_year_id') academicYearId?: string,
    @Query('class_id') classId?: string,
    @Query('subject_id') subjectId?: string,
    @Query('period_id') periodId?: string,
    @Query('student_id') studentId?: string,
  ) {
    if (classId) await this.levelScope.assertClassAccess(req.user, classId);
    const list = await this.levelScope.filterByClassId(
      req.user,
      await this.gradesService.findGrades({
        academic_year_id: academicYearId,
        class_id: classId,
        subject_id: subjectId,
        period_id: periodId,
        student_id: studentId,
      }),
      (g) => g.class_id,
    );
    return { ok: true, grades: list };
  }
}
