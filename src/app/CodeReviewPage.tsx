import { useCallback, useEffect, useMemo, useState } from 'react';
import codeRaw from '../sample-code.txt?raw';
import { CodeViewer } from '../components/CodeViewer';
import { SpotlightCommand } from '../components/SpotlightCommand';
import type { CodeAnnotation } from '../lib/annotations';
import { createId } from '../lib/annotations';
import type { LineRange } from '../lib/ranges';
import { parseRanges, serializeRanges } from '../lib/ranges';
import type { ActionMode } from '../components/InlineForm';

function isMacLike(): boolean {
  return /Mac|iPhone|iPad|iPod/i.test(navigator.platform);
}

function isModShiftKey(e: KeyboardEvent, key: string): boolean {
  const mod = isMacLike() ? e.metaKey : e.ctrlKey;
  return mod && e.shiftKey && e.key.toLowerCase() === key.toLowerCase();
}

export function CodeReviewPage() {
  const [selectedRanges, setSelectedRanges] = useState<LineRange[]>([]);
  const [spotlight, setSpotlight] = useState<Readonly<{ open: boolean; mode: ActionMode }>>({
    open: false,
    mode: 'comment',
  });
  const [sessionKey, setSessionKey] = useState(0);
  const [annotations, setAnnotations] = useState<CodeAnnotation[]>([]);
  const [expandedGroups, setExpandedGroups] = useState<ReadonlySet<string>>(() => new Set());
  const [dismissedAnnotationIds, setDismissedAnnotationIds] = useState<ReadonlySet<string>>(() => new Set());

  const hintMod = useMemo(() => (isMacLike() ? '⌘' : 'Ctrl'), []);

  const openSpotlight = useCallback(
    (mode: ActionMode) => setSpotlight({ open: true, mode }),
    [],
  );
  const closeSpotlight = useCallback(() => setSpotlight((s) => ({ ...s, open: false })), []);

  const refreshAllState = useCallback(() => {
    setSelectedRanges([]);
    setSpotlight({ open: false, mode: 'comment' });
    setSessionKey((k) => k + 1);
  }, []);

  const toggleGroup = useCallback(
    (groupKey: string) => {
      const [kind, fromStr] = groupKey.split(':', 2);
      const from = Number(fromStr);
      const groupAnnotationIds =
        Number.isFinite(from) && (kind === 'comment' || kind === 'finding')
          ? annotations.filter((a) => a.kind === kind && a.range.from === from).map((a) => a.id)
          : [];

      setExpandedGroups((prev) => {
        const isOpen = prev.has(groupKey);
        const allDismissed =
          groupAnnotationIds.length > 0 && groupAnnotationIds.every((id) => dismissedAnnotationIds.has(id));

        // If user clicks icon while group is open-but-empty (because all items were closed),
        // treat it as "restore items" (keep group open) instead of closing.
        if (isOpen && allDismissed) {
          setDismissedAnnotationIds((prevDismissed) => {
            if (!groupAnnotationIds.some((id) => prevDismissed.has(id))) return prevDismissed;
            const nextDismissed = new Set(prevDismissed);
            for (const id of groupAnnotationIds) nextDismissed.delete(id);
            return nextDismissed;
          });
          return prev;
        }

        const next = new Set(prev);
        if (isOpen) {
          next.delete(groupKey);
          return next;
        }

        // Opening: restore any items previously closed in this group.
        setDismissedAnnotationIds((prevDismissed) => {
          if (!groupAnnotationIds.some((id) => prevDismissed.has(id))) return prevDismissed;
          const nextDismissed = new Set(prevDismissed);
          for (const id of groupAnnotationIds) nextDismissed.delete(id);
          return nextDismissed;
        });

        next.add(groupKey);
        return next;
      });
    },
    [annotations, dismissedAnnotationIds],
  );

  const closeAllExpanded = useCallback(() => {
    setExpandedGroups(new Set());
  }, []);

  const dismissAnnotation = useCallback((id: string) => {
    setDismissedAnnotationIds((prev) => {
      const next = new Set(prev);
      next.add(id);
      return next;
    });
  }, []);

  const addAnnotation = useCallback((kind: 'comment' | 'finding', range: LineRange, body: string, title?: string) => {
    const createdAt = Date.now();
    const id = createId(kind);
    const item: CodeAnnotation = { id, kind, range, body, title, createdAt };
    setAnnotations((prev) => [item, ...prev]);
    const groupKey = `${kind}:${range.from}`;
    setExpandedGroups((prev) => {
      const next = new Set(prev);
      next.add(groupKey);
      return next;
    });
    setDismissedAnnotationIds((prev) => {
      if (!prev.has(id)) return prev;
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isModShiftKey(e, 'c')) {
        e.preventDefault();
        openSpotlight('comment');
        return;
      }
      if (isModShiftKey(e, 'f')) {
        e.preventDefault();
        openSpotlight('finding');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [openSpotlight]);

  return (
    <div className="page">
      <header className="topbar">
        <div className="brand">
          <div className="brandMark">CR</div>
          <div className="brandText">
            <div className="brandTitle">Code Review UI</div>
            <div className="brandSub">Select blocks, right-click to comment or create findings</div>
          </div>
        </div>

        <div className="shortcuts" aria-label="Keyboard shortcuts">
          <div className="shortcutPill">
            <span className="k">{hintMod}</span>+<span className="k">Shift</span>+<span className="k">C</span>
            <span className="shortcutLabel">Comment mode</span>
          </div>
          <div className="shortcutPill">
            <span className="k">{hintMod}</span>+<span className="k">Shift</span>+<span className="k">F</span>
            <span className="shortcutLabel">Finding mode</span>
          </div>
        </div>

        <div className="selectionMeta" aria-label="Current selection">
          <div className="selectionLabel">Selected</div>
          <div className="selectionValue">{selectedRanges.length ? serializeRanges(selectedRanges) : '—'}</div>
          <button
            type="button"
            className="btn btnGhost"
            onClick={() => setSelectedRanges([])}
            disabled={!selectedRanges.length}
          >
            Clear
          </button>
        </div>
      </header>

      <main className="main">
        <div className="fileHeader">
          <div className="filePath">
            <span className="fileBadge">acme/platform-api</span>
            <span className="fileSep">/</span>
            <span className="fileName">src/auth/middleware.ts</span>
          </div>
          <div className="fileMeta">
            <span className="fileMetaItem">TypeScript</span>
            <span className="fileMetaDot">•</span>
            <span className="fileMetaItem">{codeRaw.split('\n').length} lines</span>
          </div>
        </div>

        <CodeViewer
          key={sessionKey}
          code={codeRaw}
          language="tsx"
          selectedRanges={selectedRanges}
          onSelectedRangesChange={setSelectedRanges}
          annotations={annotations}
          expandedGroupKeys={expandedGroups}
          onToggleGroup={toggleGroup}
          dismissedAnnotationIds={dismissedAnnotationIds}
          onDismissAnnotation={dismissAnnotation}
          onSubmitAction={(payload) => {
            addAnnotation(payload.mode, payload.range, payload.body, payload.title);
            refreshAllState();
          }}
        />
      </main>

      <SpotlightCommand
        key={`spotlight-${sessionKey}`}
        isOpen={spotlight.open}
        mode={spotlight.mode}
        initialRanges={selectedRanges}
        onCancel={closeSpotlight}
        onConfirmRanges={(ranges) => {
          setSelectedRanges(ranges);
        }}
        onSubmit={(payload) => {
          closeAllExpanded();
          for (const r of payload.ranges) {
            addAnnotation(payload.mode, r, payload.body, payload.title);
          }
          refreshAllState();
        }}
      />

      {/* Hidden helper: allow paste of ranges into console/debug */}
      <input
        className="srOnly"
        aria-hidden="true"
        tabIndex={-1}
        value=""
        onChange={() => {}}
        data-example={parseRanges('11:20,30:40') ? 'ok' : 'bad'}
      />
    </div>
  );
}

