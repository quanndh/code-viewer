import clsx from 'clsx';
import { Highlight, themes } from 'prism-react-renderer';
import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent as ReactMouseEvent } from 'react';
import type { LineRange } from '../lib/ranges';
import { findRangeAtLine, mergeRanges, normalizeRange } from '../lib/ranges';
import type { ActionMode } from './InlineForm';
import { InlineForm } from './InlineForm';
import type { CodeAnnotation } from '../lib/annotations';
import { AnnotationCard } from './AnnotationCard';

type ContextMenuState = Readonly<{
  x: number;
  y: number;
  range: LineRange;
}> | null;

export type CodeViewerProps = Readonly<{
  code: string;
  language: string;
  selectedRanges: readonly LineRange[];
  onSelectedRangesChange: (ranges: LineRange[]) => void;
  onSubmitAction: (payload: { mode: ActionMode; range: LineRange; body: string; title?: string }) => void;
  annotations: readonly CodeAnnotation[];
  expandedGroupKeys: ReadonlySet<string>;
  dismissedAnnotationIds: ReadonlySet<string>;
  onToggleGroup: (groupKey: string) => void;
  onDismissAnnotation: (id: string) => void;
}>;

export function CodeViewer({
  code,
  language,
  selectedRanges,
  onSelectedRangesChange,
  onSubmitAction,
  annotations,
  expandedGroupKeys,
  dismissedAnnotationIds,
  onToggleGroup,
  onDismissAnnotation,
}: CodeViewerProps) {
  const [hoverLine, setHoverLine] = useState<number | null>(null);
  const [dragStart, setDragStart] = useState<number | null>(null);
  const [dragLine, setDragLine] = useState<number | null>(null);
  const [dragAdd, setDragAdd] = useState(false);
  const [contextMenu, setContextMenu] = useState<ContextMenuState>(null);
  const [activeForm, setActiveForm] = useState<Readonly<{ mode: ActionMode; range: LineRange }> | null>(null);

  const containerRef = useRef<HTMLDivElement | null>(null);

  const lines = useMemo(() => code.split('\n'), [code]);
  const selected = useMemo(() => mergeRanges(selectedRanges), [selectedRanges]);

  const isSelecting = dragStart !== null && dragLine !== null;
  const selectingRange = isSelecting ? normalizeRange({ from: dragStart, to: dragLine }) : null;

  const handleCommitRange = useCallback(
    (range: LineRange, add: boolean) => {
      const next = add ? mergeRanges([...selected, range]) : mergeRanges([range]);
      onSelectedRangesChange(next);
    },
    [onSelectedRangesChange, selected],
  );

  useEffect(() => {
    if (dragStart === null || dragLine === null) return;
    const onMouseUp = () => {
      const final = normalizeRange({ from: dragStart, to: dragLine });
      setDragStart(null);
      setDragLine(null);
      handleCommitRange(final, dragAdd);
    };
    window.addEventListener('mouseup', onMouseUp);
    return () => window.removeEventListener('mouseup', onMouseUp);
  }, [dragAdd, dragLine, dragStart, handleCommitRange]);

  const handleLineContextMenu = useCallback(
    (e: ReactMouseEvent, line: number) => {
      e.preventDefault();
      const r = findRangeAtLine(line, selected);
      if (!r) return;
      setActiveForm(null);
      setContextMenu({ x: e.clientX, y: e.clientY, range: r });
    },
    [selected],
  );

  const closeContextMenu = useCallback(() => setContextMenu(null), []);

  useEffect(() => {
    const onWindowClick = () => closeContextMenu();
    window.addEventListener('click', onWindowClick);
    return () => window.removeEventListener('click', onWindowClick);
  }, [closeContextMenu]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDragStart(null);
        setDragLine(null);
        setActiveForm(null);
        closeContextMenu();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [closeContextMenu]);

  const codeblockForRange = useCallback(
    (r: LineRange) => {
      const startIdx = Math.max(0, r.from - 1);
      const endIdx = Math.min(lines.length - 1, r.to - 1);
      return lines.slice(startIdx, endIdx + 1).join('\n');
    },
    [lines],
  );

  const annotationsByStartLine = useMemo(() => {
    const map = new Map<number, { comments: CodeAnnotation[]; findings: CodeAnnotation[] }>();
    for (const a of annotations) {
      const bucket = map.get(a.range.from) ?? { comments: [], findings: [] };
      if (a.kind === 'finding') bucket.findings.push(a);
      else bucket.comments.push(a);
      map.set(a.range.from, bucket);
    }
    for (const [, bucket] of map) {
      bucket.comments.sort((a, b) => a.createdAt - b.createdAt);
      bucket.findings.sort((a, b) => a.createdAt - b.createdAt);
    }
    return map;
  }, [annotations]);

  return (
    <div className="codeSurface" ref={containerRef}>
      <Highlight theme={themes.vsDark} code={code} language={language as never}>
        {({ className, style, tokens, getLineProps, getTokenProps }) => (
          <pre className={clsx('code', className)} style={style}>
            {tokens.map((lineTokens, i) => {
              const lineNo = i + 1;
              const inSelected = findRangeAtLine(lineNo, selected);
              const inSelecting = selectingRange ? lineNo >= selectingRange.from && lineNo <= selectingRange.to : false;
              const showPlus = hoverLine === lineNo && !contextMenu;
              const lineBuckets = annotationsByStartLine.get(lineNo) ?? { comments: [], findings: [] };
              const commentGroupKey = `comment:${lineNo}`;
              const findingGroupKey = `finding:${lineNo}`;
              const commentsOpen = expandedGroupKeys.has(commentGroupKey);
              const findingsOpen = expandedGroupKeys.has(findingGroupKey);

              const lineProps = getLineProps({ line: lineTokens, key: i });

              const expandedCards: React.ReactNode[] = [];
              if (commentsOpen) {
                for (const a of lineBuckets.comments) {
                  if (dismissedAnnotationIds.has(a.id)) continue;
                  expandedCards.push(
                    <div className="annotationRow" key={`comment-${a.id}`}>
                      <AnnotationCard annotation={a} onClose={onDismissAnnotation} />
                    </div>,
                  );
                }
              }
              if (findingsOpen) {
                for (const a of lineBuckets.findings) {
                  if (dismissedAnnotationIds.has(a.id)) continue;
                  expandedCards.push(
                    <div className="annotationRow" key={`finding-${a.id}`}>
                      <AnnotationCard annotation={a} onClose={onDismissAnnotation} />
                    </div>,
                  );
                }
              }

              const afterThisLine =
                activeForm && activeForm.range.to === lineNo ? (
                  <div className="inlineFormRow" key={`${lineNo}-form`}>
                    <InlineForm
                      mode={activeForm.mode}
                      range={activeForm.range}
                      codeblockText={codeblockForRange(activeForm.range)}
                      onCancel={() => setActiveForm(null)}
                      onSubmit={(payload) => {
                        onSubmitAction(payload);
                        setActiveForm(null);
                      }}
                    />
                  </div>
                ) : null;

              return (
                <div key={lineNo} className="codeRowWrap">
                  <div
                    {...lineProps}
                    className={clsx(
                      'codeRow',
                      inSelected && 'codeRowSelected',
                      inSelecting && 'codeRowSelecting',
                      activeForm && activeForm.range.to === lineNo && 'codeRowAnchor',
                    )}
                    data-line={lineNo}
                    onMouseEnter={() => {
                      setHoverLine(lineNo);
                      if (dragStart !== null) setDragLine(lineNo);
                    }}
                    onMouseLeave={() => {
                      if (hoverLine === lineNo) setHoverLine(null);
                    }}
                    onContextMenu={(e) => handleLineContextMenu(e, lineNo)}
                  >
                    <div className="gutter">
                      <div className="annoSlot" aria-hidden="true">
                        {lineBuckets.comments.length ? (
                          <button
                            type="button"
                            className={clsx('annoBtn', 'annoBtnComment', commentsOpen && 'annoBtnOpen')}
                            aria-label={`Comments starting at line ${lineNo}`}
                            onClick={(e) => {
                              e.preventDefault();
                              onToggleGroup(commentGroupKey);
                            }}
                          >
                            …
                          </button>
                        ) : null}
                        {lineBuckets.findings.length ? (
                          <button
                            type="button"
                            className={clsx('annoBtn', 'annoBtnFinding', findingsOpen && 'annoBtnOpen')}
                            aria-label={`Findings starting at line ${lineNo}`}
                            onClick={(e) => {
                              e.preventDefault();
                              onToggleGroup(findingGroupKey);
                            }}
                          >
                            !
                          </button>
                        ) : null}
                      </div>
                      <div className="plusSlot">
                        <button
                          type="button"
                          className={clsx('plusBtn', showPlus && 'plusBtnVisible')}
                          aria-label={`Select from line ${lineNo}`}
                          onMouseDown={(e) => {
                            e.preventDefault();
                            closeContextMenu();
                            setActiveForm(null);
                            setDragStart(lineNo);
                            setDragLine(lineNo);
                            setDragAdd(e.shiftKey);
                          }}
                        >
                          +
                        </button>
                      </div>
                      <div className="lineNo">{lineNo}</div>
                    </div>
                    <div className="codeLine">
                      {lineTokens.map((token, key) => (
                        <span key={key} {...getTokenProps({ token, key })} />
                      ))}
                    </div>
                  </div>
                  {expandedCards.length ? <div className="annotationStack">{expandedCards}</div> : null}
                  {afterThisLine}
                </div>
              );
            })}
          </pre>
        )}
      </Highlight>

      {contextMenu ? (
        <div
          className="contextMenu"
          style={{ left: contextMenu.x, top: contextMenu.y }}
          role="menu"
          aria-label="Selection menu"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            className="contextMenuItem"
            role="menuitem"
            onClick={() => {
              setActiveForm({ mode: 'comment', range: contextMenu.range });
              setContextMenu(null);
            }}
          >
            Create comment
          </button>
          <button
            type="button"
            className="contextMenuItem"
            role="menuitem"
            onClick={() => {
              setActiveForm({ mode: 'finding', range: contextMenu.range });
              setContextMenu(null);
            }}
          >
            Create finding
          </button>
        </div>
      ) : null}
    </div>
  );
}

