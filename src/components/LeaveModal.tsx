import { useState } from 'react';
import { CalendarOff, X } from 'lucide-react';
import type { LeaveType } from '../types/attendance';
import { LEAVE_TYPES, getLocalDateKey, isWeekendDateKey } from '../lib/attendanceMath';

interface LeaveModalProps {
  open: boolean;
  onClose: () => void;
  onSaveLeaveDates: (dates: string[], leaveType: LeaveType, note: string) => void;
}

export function LeaveModal({ open, onClose, onSaveLeaveDates }: LeaveModalProps) {
  const today = getLocalDateKey();
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(today);
  const [leaveType, setLeaveType] = useState<LeaveType>('Casual');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!startDate) {
      setError('Please select a start date.');
      return;
    }
    const end = endDate && endDate >= startDate ? endDate : startDate;

    const dates: string[] = [];
    const [sy, sm, sd] = startDate.split('-').map(Number);
    const [ey, em, ed] = end.split('-').map(Number);
    const cursor = new Date(sy, sm - 1, sd);
    const last = new Date(ey, em - 1, ed);

    let safety = 0;
    while (cursor <= last && safety < 62) {
      const key = getLocalDateKey(cursor);
      if (!isWeekendDateKey(key)) {
        dates.push(key);
      }
      cursor.setDate(cursor.getDate() + 1);
      safety += 1;
    }

    if (dates.length === 0) {
      setError('Selected date(s) fall on Friday or Saturday (Weekend). No leave entry is required.');
      return;
    }

    onSaveLeaveDates(dates, leaveType, note.trim());
    setNote('');
    setLeaveType('Casual');
    setError('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="leave-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md bg-md-surface-container-low text-md-on-surface rounded-t-[32px] sm:rounded-[32px] p-6 pb-8 sm:pb-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1 rounded-full bg-md-outline-variant mx-auto mb-4 sm:hidden" />
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-md-tertiary-container text-md-on-tertiary-container flex items-center justify-center shrink-0">
              <CalendarOff className="w-5 h-5" />
            </div>
            <div>
              <h2 id="leave-modal-title" className="font-display font-bold text-xl">
                Record Leave
              </h2>
              <p className="text-xs text-md-on-surface-variant">
                Fridays &amp; Saturdays are marked as Weekend automatically
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-10 h-10 rounded-full hover:bg-md-surface-container-high flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <label className="block">
            <span className="text-xs font-medium text-md-on-surface-variant">Leave type</span>
            <select
              value={leaveType}
              onChange={(e) => setLeaveType(e.target.value as LeaveType)}
              className="mt-1.5 w-full min-h-[46px] px-3.5 rounded-2xl bg-md-surface-container border border-md-outline-variant text-sm text-md-on-surface focus:outline-none focus:border-md-primary cursor-pointer"
            >
              {LEAVE_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block">
              <span className="text-xs font-medium text-md-on-surface-variant">From date</span>
              <input
                type="date"
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  if (!endDate || endDate < e.target.value) setEndDate(e.target.value);
                  setError('');
                }}
                className="mt-1.5 w-full min-h-[46px] px-3.5 rounded-2xl bg-md-surface-container border border-md-outline-variant text-sm text-md-on-surface"
                required
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-md-on-surface-variant">To date</span>
              <input
                type="date"
                value={endDate}
                min={startDate}
                onChange={(e) => {
                  setEndDate(e.target.value);
                  setError('');
                }}
                className="mt-1.5 w-full min-h-[46px] px-3.5 rounded-2xl bg-md-surface-container border border-md-outline-variant text-sm text-md-on-surface"
              />
            </label>
          </div>

          <label className="block">
            <span className="text-xs font-medium text-md-on-surface-variant">
              Purpose of leave
            </span>
            <textarea
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Briefly describe the purpose of your leave"
              className="mt-1.5 w-full px-3.5 py-2.5 rounded-2xl bg-md-surface-container border border-md-outline-variant text-sm text-md-on-surface placeholder:text-md-on-surface-variant/60 resize-none focus:outline-none focus:border-md-primary"
            />
          </label>

          {error && <p className="text-xs text-md-error">{error}</p>}

          <div className="pt-2 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-5 rounded-full text-sm font-medium text-md-on-surface-variant hover:bg-md-surface-container-high cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[44px] px-6 rounded-full bg-md-primary text-md-on-primary text-sm font-semibold m3-press hover:brightness-95 cursor-pointer"
            >
              Mark On Leave
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
