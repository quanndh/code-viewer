import clsx from 'clsx';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { LineRange } from '../lib/ranges';
import { parseRanges, serializeRanges } from '../lib/ranges';
import type { ActionMode } from './InlineForm';

export type SpotlightCommandProps = Readonly<{
  isOpen: boolean;
  mode: ActionMode;
  initialRanges: readonly LineRange[];
  onCancel: () => void;
  onConfirmRanges: (ranges: LineRange[]) => void;
  onSubmit: (payload: { mode: ActionMode; ranges: LineRange[]; body: string; title?: string }) => void;
}>;

export function SpotlightCommand({
  isOpen,
  mode,
  initialRanges,
  onCancel,
  onConfirmRanges,
  onSubmit,
}: SpotlightCommandProps) {
  const [value, setValue] = useState('');
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);
  const titleRef = useRef<HTMLInputElement | null>(null);
  const bodyRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const shouldOpenForm = initialRanges.length > 0;
    setHasSubmitted(shouldOpenForm);
    setTitle('');
    setBody('');
    setValue(serializeRanges(initialRanges));
    const t = window.setTimeout(() => {
      inputRef.current?.focus();
      if (shouldOpenForm) {
        const el = mode === 'finding' ? titleRef.current : bodyRef.current;
        el?.focus();
      }
    }, 0);
    return () => window.clearTimeout(t);
  }, [initialRanges, isOpen, mode]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onCancel]);

  const parsed = useMemo(() => parseRanges(value), [value]);
  const isValid = parsed !== null;
  const label = mode === 'comment' ? 'Create comment' : 'Create finding';

  const canSubmit = Boolean(parsed) && body.trim().length > 0 && (mode !== 'finding' || title.trim().length > 0);
  const submit = () => {
    if (!parsed) return;
    if (!canSubmit) return;
    onSubmit({ mode, ranges: parsed, title: mode === 'finding' ? title : undefined, body });
  };

  useEffect(() => {
    if (!isOpen) return;
    if (!hasSubmitted) return;
    if (!isValid) return;
    const el = mode === 'finding' ? titleRef.current : bodyRef.current;
    if (!el) return;
    const t = window.setTimeout(() => el.focus(), 0);
    return () => window.clearTimeout(t);
  }, [hasSubmitted, isOpen, isValid, mode]);

  if (!isOpen) return null;

  return (
    <div className="spotlightOverlay" role="dialog" aria-modal="true" aria-label={`${label} command`}>
      <div className="spotlightStack">
        <div className={clsx('spotlight', !isValid && 'spotlightInvalid')}>
          <div className="spotlightHint">
            <span className="spotlightPill">{label}</span>
            <span className="spotlightMeta">Select code blocks by line ranges</span>
          </div>
          <input
            ref={inputRef}
            className="spotlightInput"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="11:20,30:40"
            onKeyDown={(e) => {
              if (e.key !== 'Enter') return;
              setHasSubmitted(true);
              if (parsed === null) return;
              onConfirmRanges(parsed);
            }}
          />
          <div className="spotlightFooter">
            <span className="spotlightExample">Example: 11:20,30:40</span>
            <span className="spotlightKeys">Enter to confirm • Esc to close</span>
          </div>
        </div>

        <div className={clsx('formModal', hasSubmitted && isValid && 'formModalOpen')}>
          <div className="formModalInner">
            <div className="formModalTitle">{label} form</div>
            <div className="formModalBody">
              {mode === 'finding' ? (
                <label className="field">
                  <div className="fieldLabel">Title</div>
                  <input
                    ref={titleRef}
                    className="input"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Missing MFA for admin accounts"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && e.shiftKey) {
                        e.preventDefault();
                        submit();
                      }
                    }}
                  />
                </label>
              ) : null}

              <label className="field">
                <div className="fieldLabel">{mode === 'comment' ? 'Comment' : 'Finding notes'}</div>
                <textarea
                  ref={bodyRef}
                  className="textarea"
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  placeholder={mode === 'comment' ? 'Write a comment…' : 'Describe the finding…'}
                  rows={4}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && e.shiftKey) {
                      e.preventDefault();
                      submit();
                    }
                  }}
                />
              </label>

              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, padding: '12px 12px 0' }}>
                <div className="muted">
                  Shift+Enter to submit • Ranges: {isValid && parsed ? serializeRanges(parsed) : '—'}
                </div>
                <div style={{ display: 'inline-flex', gap: 8 }}>
                  <button type="button" className="btn btnGhost" onClick={onCancel}>
                    Close
                  </button>
                  <button
                    type="button"
                    className={clsx('btn', mode === 'finding' ? 'btnAccent' : 'btnPrimary')}
                    disabled={!canSubmit || !isValid}
                    onClick={submit}
                  >
                    Submit
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

