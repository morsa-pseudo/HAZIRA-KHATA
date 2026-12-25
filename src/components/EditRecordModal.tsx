import { useEffect, useMemo, useState } from 'react';
import { Trash2, X } from 'lucide-react';
import type { AttendanceRecord, LeaveType, RecordStatus } from '../types/attendance';
import {
  LEAVE_TYPES,
  evaluateRecord,
  isoToTimeInput,
  parseTimeInputToIso,
  formatPrettyDate,
} from '../lib/attendanceMath';
import { TimePickerField } from './ModernTimePicker';

interface EditRecordModalProps {
  record: AttendanceRecord | null;
  use24Hour: boolean;
  onClose: () => void;
  onSave: (updated: AttendanceRecord) => void;
  onDelete: (id: string) => void;
}

export function EditRecordModal({
  record,
  use24Hour,
  onClose,
  onSave,
  onDelete,
}: EditRecordModalProps) {
  const [status, setStatus] = useState<RecordStatus>('present');
  const [leaveType, setLeaveType] = useState<LeaveType>('Casual');
  const [arrivalInput, setArrivalInput] = useState('');
  const [exitInput, setExitInput] = useState('');
  const [note, setNote] = useState('');
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  useEffect(() => {
    if (!record) return;
    setStatus(record.status);
    setLeaveType(record.leaveType ?? 'Casual');
    setArrivalInput(isoToTimeInput(record.arrivalTime));
    setExitInput(isoToTimeInput(record.exitTime));
    setNote(record.note ?? '');
    setConfirmingDelete(false);
  }, [record]);

  const previewEval = useMemo(() => {
    if (!record) return null;
    const draft: AttendanceRecord = {
      ...record,
      status,
      leaveType: status === 'leave' ? leaveType : undefined,
      arrivalTime:
        status === 'present' && arrivalInput ? parseTimeInputToIso(record.date, arrivalInput) : null,
      exitTime:
        status === 'present' && exitInput ? parseTimeInputToIso(record.date, exitInput) : null,
      exitSafetyOffsetMinutes:
        status === 'present' && arrivalInput === '10:00'
          ? 1
          : status === 'present' && arrivalInput === isoToTimeInput(record.arrivalTime)
            ? record.exitSafetyOffsetMinutes
            : undefined,
      note,
    };
    return evaluateRecord(draft, new Date(), use24Hour);
  }, [record, status, leaveType, arrivalInput, exitInput, note, use24Hour]);

  if (!record) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      ...record,
      status,
      leaveType: status === 'leave' ? leaveType : undefined,
      arrivalTime:
        status === 'present' && arrivalInput ? parseTimeInputToIso(record.date, arrivalInput) : null,
      exitTime:
        status === 'present' && exitInput ? parseTimeInputToIso(record.date, exitInput) : null,
      exitSafetyOffsetMinutes:
        status === 'present' && arrivalInput === '10:00'
          ? 1
          : status === 'present' && arrivalInput === isoToTimeInput(record.arrivalTime)
            ? record.exitSafetyOffsetMinutes
            : undefined,
      note: note.trim(),
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md bg-md-surface-container-low text-md-on-surface rounded-t-[32px] sm:rounded-[32px] p-6 pb-8 sm:pb-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1 rounded-full bg-md-outline-variant mx-auto mb-4 sm:hidden" />
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="edit-modal-title" className="font-display font-bold text-xl">
              Edit Record
            </h2>
            <p className="text-xs text-md-on-surface-variant">{formatPrettyDate(record.date)}</p>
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

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {/* Status segmented selector */}
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-md-surface-container">
            <button
              type="button"
              onClick={() => setStatus('present')}
              className={`min-h-[42px] rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                status === 'present'
                  ? 'bg-md-primary text-md-on-primary'
                  : 'text-md-on-surface-variant hover:text-md-on-surface'
              }`}
            >
              In Office
            </button>
            <button
              type="button"
              onClick={() => setStatus('leave')}
              className={`min-h-[42px] rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                status === 'leave'
                  ? 'bg-md-tertiary text-md-on-tertiary'
                  : 'text-md-on-surface-variant hover:text-md-on-surface'
              }`}
            >
              Out of Office
            </button>
          </div>

          {status === 'leave' && (
            <div className="space-y-4">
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
            </div>
          )}

          {status === 'present' && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <span className="text-xs font-medium text-md-on-surface-variant">Arrival Time</span>
                <TimePickerField
                  label="Select Arrival Time"
                  value={arrivalInput}
                  onChange={setArrivalInput}
                  use24Hour={use24Hour}
                />
              </div>

              <div>
                <span className="text-xs font-medium text-md-on-surface-variant">Exit Time</span>
                <TimePickerField
                  label="Select Exit Time"
                  value={exitInput}
                  onChange={setExitInput}
                  use24Hour={use24Hour}
                />
              </div>
            </div>
          )}

          {previewEval && status === 'present' && arrivalInput && (
            <div className="rounded-2xl bg-md-surface-container p-3.5 text-xs flex items-center justify-between gap-3">
              <div>
                <div className="text-md-on-surface-variant">Calculated Exit</div>
                <div className="font-mono font-semibold text-sm tabular-nums text-md-on-surface">
                  {previewEval.targetExitLabel}
                </div>
              </div>
              <div className="text-right">
                <div className="text-md-on-surface-variant">Compliance</div>
                <div
                  className={`font-medium ${
                    previewEval.nonComplianceCount > 0 ? 'text-md-error' : 'text-md-success'
                  }`}
                >
                  {previewEval.complianceSummary}
                </div>
              </div>
            </div>
          )}

          {status === 'present' && (
            <label className="block">
              <span className="text-xs font-medium text-md-on-surface-variant">Note (optional)</span>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Add a brief remark"
                className="mt-1.5 w-full min-h-[46px] px-3.5 rounded-2xl bg-md-surface-container border border-md-outline-variant text-sm text-md-on-surface placeholder:text-md-on-surface-variant/60"
              />
            </label>
          )}

          {/* Delete confirmation inline */}
          {confirmingDelete ? (
            <div className="rounded-2xl bg-md-error-container text-md-on-error-container p-3.5 flex items-center justify-between gap-3 text-xs">
              <span>Delete this entry permanently?</span>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setConfirmingDelete(false)}
                  className="px-3 py-1.5 rounded-full font-medium hover:bg-black/10 cursor-pointer"
                >
                  Keep
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onDelete(record.id);
                    onClose();
                  }}
                  className="px-3 py-1.5 rounded-full bg-md-error text-md-on-error font-semibold cursor-pointer"
                >
                  Delete
                </button>
              </div>
            </div>
          ) : (
            <div className="pt-2 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setConfirmingDelete(true)}
                className="min-h-[44px] px-3.5 rounded-full text-sm font-medium text-md-error hover:bg-md-error-container/60 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                <span>Delete</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[44px] px-4 rounded-full text-sm font-medium text-md-on-surface-variant hover:bg-md-surface-container-high cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="min-h-[44px] px-6 rounded-full bg-md-primary text-md-on-primary text-sm font-semibold m3-press hover:brightness-95 cursor-pointer"
                >
                  Save
                </button>
              </div>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
