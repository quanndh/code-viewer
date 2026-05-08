import clsx from 'clsx';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { LineRange } from '../lib/ranges';

export type ActionMode = 'comment' | 'finding';

export type InlineFormProps = Readonly<{
  mode: ActionMode;
  range: LineRange;
  codeblockText: string;
  onSubmit: (payload: { mode: ActionMode; range: LineRange; body: string; title?: string }) => void;
  onCancel: () => void;
}>;

export function InlineForm({ mode, range, codeblockText, onSubmit, onCancel }: InlineFormProps) {
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const titleRef = useRef<HTMLInputElement | null>(null);
  const bodyRef = useRef<HTMLTextAreaElement | null>(null);

  const canSubmit = body.trim().length > 0 && (mode !== 'finding' || title.trim().length > 0);
  const submit = () => {
    if (!canSubmit) return;
    onSubmit({ mode, range, body, title: mode === 'finding' ? title : undefined });
  };

  useEffect(() => {
    const el = mode === 'finding' ? titleRef.current : bodyRef.current;
    if (!el) return;
    const t = window.setTimeout(() => el.focus(), 0);
    return () => window.clearTimeout(t);
  }, [mode, range.from, range.to]);

  const header = useMemo(() => {
    const label = mode === 'comment' ? 'Create comment' : 'Create finding';
    return `${label} • lines ${range.from}-${range.to}`;
  }, [mode, range.from, range.to]);

  return (
    <div className="inlineForm" role="region" aria-label={header}>
      <div className="inlineFormHeader">
        <div className="inlineFormTitle">{header}</div>
        <div className="inlineFormActions">
          <div className="inlineFormHint">Shift+Enter to submit</div>
          <button type="button" className="btn btnGhost" onClick={onCancel}>
            Cancel
          </button>
          <button
            type="button"
            className={clsx('btn', mode === 'finding' ? 'btnAccent' : 'btnPrimary')}
            onClick={submit}
            disabled={!canSubmit}
          >
            Submit
          </button>
        </div>
      </div>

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

      <details className="details">
        <summary className="detailsSummary">Selected code</summary>
        <pre className="codeblockPreview">{codeblockText}</pre>
      </details>
    </div>
  );
}

