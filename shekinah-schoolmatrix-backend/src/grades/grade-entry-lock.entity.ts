import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';

/**
 * Marque « déjà enregistré » pour une saisie de notes.
 * Distincte des notes elles-mêmes : un reset l’enlève sans effacer les notes.
 * Portée : une salle, une matière (ou les appréciations), un contrôle.
 */
@Entity('grade_entry_lock')
@Index(['academic_year_id', 'class_id', 'room_id', 'period_id'])
export class GradeEntryLock {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  academic_year_id: string;

  @Column({ type: 'uuid' })
  class_id: string;

  @Column({ type: 'uuid', nullable: true })
  room_id: string | null;

  @Column({ type: 'uuid', nullable: true })
  subject_id: string | null;

  @Column({ type: 'uuid' })
  period_id: string;

  /** `subject` = matière ; `appreciation` = appréciations préscolaires. */
  @Column({ type: 'varchar', length: 20 })
  kind: 'subject' | 'appreciation';

  @CreateDateColumn()
  created_at: Date;

  @UpdateDateColumn()
  updated_at: Date;
}
