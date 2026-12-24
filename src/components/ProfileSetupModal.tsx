import { useEffect, useState } from 'react';
import { UserRound, X } from 'lucide-react';
import type { UserProfile } from '../types/attendance';

interface ProfileSetupModalProps {
  open: boolean;
  initialProfile: UserProfile | null;
  required?: boolean;
  onClose?: () => void;
  onSave: (profile: UserProfile) => void;
}

export function ProfileSetupModal({
  open,
  initialProfile,
  required = false,
  onClose,
  onSave,
}: ProfileSetupModalProps) {
  const [name, setName] = useState(initialProfile?.name ?? '');
  const [staffId, setStaffId] = useState(initialProfile?.staffId ?? '');
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setName(initialProfile?.name ?? '');
      setStaffId(initialProfile?.staffId ?? '');
      setError('');
    }
  }, [open, initialProfile]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const trimmedId = staffId.trim();
    if (!trimmedName) {
      setError('Please enter your name.');
      return;
    }
    if (!trimmedId) {
      setError('Please enter your Staff ID.');
      return;
    }
    onSave({ name: trimmedName, staffId: trimmedId });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-modal-title"
      onClick={() => {
        if (!required && onClose) onClose();
      }}
    >
      <div
        className="w-full max-w-md bg-md-surface-container-low text-md-on-surface rounded-[32px] p-6 sm:p-7 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-md-primary-container text-md-on-primary-container flex items-center justify-center shrink-0">
              <UserRound className="w-6 h-6" />
            </div>
            <div>
              <h2 id="profile-modal-title" className="font-display font-bold text-xl">
                {required ? 'Welcome to HAZIRA KHATA' : 'Update Profile'}
              </h2>
              <p className="text-xs text-md-on-surface-variant mt-0.5">
                {required
                  ? 'Enter your details to display on your attendance card'
                  : 'Edit the name and Staff ID shown at the top'}
              </p>
            </div>
          </div>
          {!required && onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="w-10 h-10 rounded-full hover:bg-md-surface-container-high flex items-center justify-center cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <label className="block">
            <span className="text-xs font-medium text-md-on-surface-variant">Full Name</span>
            <input
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setError('');
              }}
              placeholder="e.g. Ayesha Rahman"
              autoFocus
              className="mt-1.5 w-full min-h-[48px] px-4 rounded-2xl bg-md-surface-container border border-md-outline-variant text-sm text-md-on-surface placeholder:text-md-on-surface-variant/60"
            />
          </label>

          <label className="block">
            <span className="text-xs font-medium text-md-on-surface-variant">Staff ID</span>
            <input
              type="text"
              value={staffId}
              onChange={(e) => {
                setStaffId(e.target.value);
                setError('');
              }}
              placeholder="e.g. EMP-1042"
              className="mt-1.5 w-full min-h-[48px] px-4 rounded-2xl bg-md-surface-container border border-md-outline-variant text-sm font-mono text-md-on-surface placeholder:text-md-on-surface-variant/60"
            />
          </label>

          {error && <p className="text-xs text-md-error">{error}</p>}

          <div className="pt-2 flex items-center justify-end gap-2.5">
            {!required && onClose && (
              <button
                type="button"
                onClick={onClose}
                className="min-h-[46px] px-5 rounded-full text-sm font-medium text-md-on-surface-variant hover:bg-md-surface-container-high cursor-pointer"
              >
                Cancel
              </button>
            )}
            <button
              type="submit"
              className={`${
                required ? 'w-full' : ''
              } min-h-[48px] px-6 rounded-full bg-md-primary text-md-on-primary text-sm font-semibold m3-press hover:brightness-95 cursor-pointer`}
            >
              {required ? 'Continue to HAZIRA KHATA' : 'Save Details'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
