import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ClassSubjectCoefficient } from './class-subject-coefficient.entity';
import { Grade } from './grade.entity';
import { PreschoolGrade } from './preschool-grade.entity';
import { PreschoolAppreciation } from './preschool-appreciation.entity';
import { GradeEntryLock } from './grade-entry-lock.entity';
import { GradeEntryLockService } from './grade-entry-lock.service';
import { Student } from '../students/student.entity';
import { ScheduleSlot } from '../teachers/schedule-slot.entity';
import { AcademicYear } from '../academic-year/academic-year.entity';
import { Class } from '../classes/class.entity';
import { Subject } from '../subjects/subject.entity';
import { Period } from '../period/period.entity';
import { StudentClassAssignment } from '../formation-classe/student-class-assignment.entity';
import { GradesService } from './grades.service';
import { PreschoolGradesService } from './preschool-grades.service';
import { GradesController } from './grades.controller';
import { ParentScopeModule } from '../auth/parent-scope.module';
import { LevelScopeModule } from '../auth/level-scope.module';
import { TeachersModule } from '../teachers/teachers.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      ClassSubjectCoefficient,
      Grade,
      PreschoolGrade,
      PreschoolAppreciation,
      GradeEntryLock,
      Student,
      ScheduleSlot,
      AcademicYear,
      Class,
      Subject,
      Period,
      StudentClassAssignment,
    ]),
    ParentScopeModule,
    LevelScopeModule,
    TeachersModule,
  ],
  controllers: [GradesController],
  providers: [GradesService, PreschoolGradesService, GradeEntryLockService],
  exports: [GradesService, PreschoolGradesService, GradeEntryLockService],
})
export class GradesModule {}
