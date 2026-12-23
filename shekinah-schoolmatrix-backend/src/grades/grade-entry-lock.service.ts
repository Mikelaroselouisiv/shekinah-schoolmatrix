import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, IsNull, Repository } from 'typeorm';
import { GradeEntryLock } from './grade-entry-lock.entity';
import { Student } from '../students/student.entity';

type RoomFilter = {
  room_id?: string;
  room_ids?: string[];
};

type SubjectScope = RoomFilter & {
  academic_year_id: string;
  class_id: string;
  subject_id: string;
  period_id: string;
};

type ClassPeriodScope = RoomFilter & {
  academic_year_id: string;
  class_id: string;
  period_id: string;
};

@Injectable()
export class GradeEntryLockService {
  constructor(
    @InjectRepository(GradeEntryLock)
    private readonly lockRepo: Repository<GradeEntryLock>,
    @InjectRepository(Student)
    private readonly studentRepo: Repository<Student>,
  ) {}

  async resolveRoomIds(params: {
    room_id?: string;
    student_ids?: string[];
  }): Promise<string[]> {
    if (params.room_id) return [params.room_id];
    const ids = (params.student_ids ?? []).filter(Boolean);
    if (!ids.length) return [];
    const students = await this.studentRepo.find({
      where: { id: In(ids) },
      relations: ['room'],
    });
    return [...new Set(students.map((s) => s.room?.id).filter((id): id is string => !!id))];
  }

  async isSubjectSubmitted(scope: SubjectScope): Promise<boolean> {
    const qb = this.lockRepo
      .createQueryBuilder('l')
      .where('l.academic_year_id = :ay', { ay: scope.academic_year_id })
      .andWhere('l.class_id = :c', { c: scope.class_id })
      .andWhere('l.subject_id = :s', { s: scope.subject_id })
      .andWhere('l.period_id = :p', { p: scope.period_id })
      .andWhere('l.kind = :k', { k: 'subject' });
    this.applyRoomFilter(qb, scope);
    return (await qb.getCount()) > 0;
  }

  async isAppreciationSubmitted(scope: ClassPeriodScope): Promise<boolean> {
    const qb = this.lockRepo
      .createQueryBuilder('l')
      .where('l.academic_year_id = :ay', { ay: scope.academic_year_id })
      .andWhere('l.class_id = :c', { c: scope.class_id })
      .andWhere('l.period_id = :p', { p: scope.period_id })
      .andWhere('l.kind = :k', { k: 'appreciation' });
    this.applyRoomFilter(qb, scope);
    return (await qb.getCount()) > 0;
  }

  async lockSubject(scope: SubjectScope & { student_ids?: string[] }): Promise<void> {
    const roomIds = await this.resolveRoomIds({
      room_id: scope.room_id,
      student_ids: scope.student_ids,
    });
    if (!roomIds.length) {
      await this.upsertLock({
        academic_year_id: scope.academic_year_id,
        class_id: scope.class_id,
        room_id: null,
        subject_id: scope.subject_id,
        period_id: scope.period_id,
        kind: 'subject',
      });
      return;
    }
    for (const roomId of roomIds) {
      await this.upsertLock({
        academic_year_id: scope.academic_year_id,
        class_id: scope.class_id,
        room_id: roomId,
        subject_id: scope.subject_id,
        period_id: scope.period_id,
        kind: 'subject',
      });
    }
  }

  async lockAppreciation(scope: ClassPeriodScope & { student_ids?: string[] }): Promise<void> {
    const roomIds = await this.resolveRoomIds({
      room_id: scope.room_id,
      student_ids: scope.student_ids,
    });
    if (!roomIds.length) {
      await this.upsertLock({
        academic_year_id: scope.academic_year_id,
        class_id: scope.class_id,
        room_id: null,
        subject_id: null,
        period_id: scope.period_id,
        kind: 'appreciation',
      });
      return;
    }
    for (const roomId of roomIds) {
      await this.upsertLock({
        academic_year_id: scope.academic_year_id,
        class_id: scope.class_id,
        room_id: roomId,
        subject_id: null,
        period_id: scope.period_id,
        kind: 'appreciation',
      });
    }
  }

  async unlockSubject(scope: SubjectScope): Promise<void> {
    const rows = await this.findLocks({
      academic_year_id: scope.academic_year_id,
      class_id: scope.class_id,
      period_id: scope.period_id,
      subject_id: scope.subject_id,
      kind: 'subject',
      room_id: scope.room_id,
      room_ids: scope.room_ids,
    });
    if (rows.length) await this.lockRepo.remove(rows);
  }

  async unlockAppreciation(scope: ClassPeriodScope): Promise<void> {
    const rows = await this.findLocks({
      academic_year_id: scope.academic_year_id,
      class_id: scope.class_id,
      period_id: scope.period_id,
      kind: 'appreciation',
      room_id: scope.room_id,
      room_ids: scope.room_ids,
    });
    if (rows.length) await this.lockRepo.remove(rows);
  }

  /** Enlève toutes les marques de la salle pour ce contrôle. Les notes restent. */
  async unlockRoomPeriod(scope: ClassPeriodScope): Promise<void> {
    const rows = await this.findLocks({
      academic_year_id: scope.academic_year_id,
      class_id: scope.class_id,
      period_id: scope.period_id,
      room_id: scope.room_id,
      room_ids: scope.room_ids,
    });
    if (rows.length) await this.lockRepo.remove(rows);
  }

  private applyRoomFilter(
    qb: ReturnType<Repository<GradeEntryLock>['createQueryBuilder']>,
    scope: RoomFilter,
  ) {
    if (scope.room_id) {
      qb.andWhere('(l.room_id = :roomId OR l.room_id IS NULL)', { roomId: scope.room_id });
      return;
    }
    if (scope.room_ids?.length) {
      qb.andWhere('(l.room_id IN (:...roomIds) OR l.room_id IS NULL)', { roomIds: scope.room_ids });
    }
  }

  private async findLocks(params: {
    academic_year_id: string;
    class_id: string;
    period_id: string;
    subject_id?: string;
    kind?: 'subject' | 'appreciation';
    room_id?: string;
    room_ids?: string[];
  }): Promise<GradeEntryLock[]> {
    const qb = this.lockRepo
      .createQueryBuilder('l')
      .where('l.academic_year_id = :ay', { ay: params.academic_year_id })
      .andWhere('l.class_id = :c', { c: params.class_id })
      .andWhere('l.period_id = :p', { p: params.period_id });
    if (params.kind) qb.andWhere('l.kind = :k', { k: params.kind });
    if (params.subject_id) qb.andWhere('l.subject_id = :s', { s: params.subject_id });
    if (params.room_id) {
      qb.andWhere('(l.room_id = :roomId OR l.room_id IS NULL)', { roomId: params.room_id });
    } else if (params.room_ids?.length) {
      qb.andWhere('(l.room_id IN (:...roomIds) OR l.room_id IS NULL)', { roomIds: params.room_ids });
    } else {
      return [];
    }
    return qb.getMany();
  }

  private async upsertLock(params: {
    academic_year_id: string;
    class_id: string;
    room_id: string | null;
    subject_id: string | null;
    period_id: string;
    kind: 'subject' | 'appreciation';
  }): Promise<void> {
    const existing = await this.lockRepo.findOne({
      where: {
        academic_year_id: params.academic_year_id,
        class_id: params.class_id,
        room_id: params.room_id === null ? IsNull() : params.room_id,
        subject_id: params.subject_id === null ? IsNull() : params.subject_id,
        period_id: params.period_id,
        kind: params.kind,
      },
    });
    if (existing) {
      await this.lockRepo.save(existing);
      return;
    }
    await this.lockRepo.save(this.lockRepo.create(params));
  }
}
