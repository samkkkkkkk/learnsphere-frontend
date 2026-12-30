// 일정 추가/수정 겸용 모달
import React, { useEffect, useState } from 'react';
import { NOT_BLANK_PATTERN, TITLE_MAX_LENGTH, countChars } from '../../constants/limits';
import LengthNotice from '../ui/LengthNotice';
import Modal from '../ui/Modal';
import { getTodayStr } from './dateUtils';
import { type Goal, type Schedule, type ScheduleFormType } from './useLearningData';

type Props = {
  open: boolean;
  goals: Goal[];
  /** 지정 시 수정 모드 — 폼이 해당 일정으로 채워진다 */
  editing?: Schedule | null;
  onClose: () => void;
  /** 저장에 성공하면 true. 실패하면 모달을 닫지 않는다. */
  onSubmit: (form: ScheduleFormType) => Promise<boolean>;
};

const EMPTY_FORM: ScheduleFormType = {
  goalId: '',
  date: getTodayStr(),
  time: '',
  content: '',
  duration: 60,
};

export default function ScheduleModal({ open, goals, editing, onClose, onSubmit }: Props) {
  const [scheduleForm, setScheduleForm] = useState<ScheduleFormType>({ ...EMPTY_FORM, date: getTodayStr() });
  const [isSaving, setIsSaving] = useState(false);

  // 수정 대상이 바뀌면 폼을 그 일정으로 채운다
  useEffect(() => {
    if (editing) {
      setScheduleForm({
        goalId: String(editing.goalId),
        date: editing.date,
        time: editing.time,
        content: editing.content,
        duration: editing.duration,
      });
    } else {
      setScheduleForm({ ...EMPTY_FORM, date: getTodayStr() });
    }
  }, [editing, open]);

  const contentTooLong = countChars(scheduleForm.content ?? '') > TITLE_MAX_LENGTH;

  const handleClose = () => {
    if (isSaving) return;
    onClose();
  };

  const handleScheduleFormChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { id, value, type } = e.target;
    setScheduleForm({
      ...scheduleForm,
      // 지우는 중간 상태('')를 보존한다 — Number('')=0이 끼어들면 입력이 망가진다
      [id]: type === 'number' ? (value === '' ? '' : Number(value)) : value,
    });
  };

  const handleScheduleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    const saved = await onSubmit(scheduleForm);
    setIsSaving(false);
    if (saved) onClose(); // 실패하면 입력한 내용을 남겨 다시 저장할 수 있게 한다
  };

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title={editing ? '학습 일정 수정' : '학습 일정 추가'}
      maxWidth={500}
      closeOnOverlayClick={false}
    >
      <form id="scheduleForm" onSubmit={handleScheduleSubmit}>
        <div className="form-group">
          <label htmlFor="goalId">연결된 목표</label>
          <select id="goalId" value={scheduleForm.goalId ?? ''} onChange={handleScheduleFormChange} required>
            <option value="">목표를 선택하세요</option>
            {goals.map((goal) => (
              <option value={goal.id} key={goal.id}>{goal.title}</option>
            ))}
          </select>
        </div>
        <div className="form-row">
          <div className="form-group">
            <label htmlFor="date">날짜</label>
            <input type="date" id="date" value={scheduleForm.date ?? getTodayStr()} min={editing ? undefined : getTodayStr()} onChange={handleScheduleFormChange} required />
          </div>
          <div className="form-group">
            <label htmlFor="time">시간</label>
            <input type="time" id="time" value={scheduleForm.time ?? ''} onChange={handleScheduleFormChange} required />
          </div>
        </div>
        <div className="form-group">
          <label htmlFor="content">학습 내용</label>
          <input type="text" id="content" value={scheduleForm.content ?? ''} onChange={handleScheduleFormChange} placeholder="예: React Hooks 학습" required pattern={NOT_BLANK_PATTERN} title="띄어쓰기가 아닌 글자를 넣어 주세요." />
          <LengthNotice text={scheduleForm.content ?? ''} max={TITLE_MAX_LENGTH} />
        </div>
        <div className="form-group">
          <label htmlFor="duration">예상 소요 시간 (분)</label>
          <input type="number" id="duration" min={15} max={300} value={scheduleForm.duration ?? 60} onChange={handleScheduleFormChange} required />
        </div>
        <div className="modal-actions">
          <button type="button" className="btn btn-outline" onClick={handleClose} disabled={isSaving}>취소</button>
          <button type="submit" className="btn btn-primary" disabled={isSaving || contentTooLong}>{editing ? '일정 수정' : '일정 추가'}</button>
        </div>
      </form>
    </Modal>
  );
}
