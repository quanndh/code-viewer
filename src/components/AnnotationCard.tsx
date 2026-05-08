import clsx from 'clsx';
import type { CodeAnnotation } from '../lib/annotations';

export type AnnotationCardProps = Readonly<{
  annotation: CodeAnnotation;
  onClose: (id: string) => void;
}>;

export function AnnotationCard({ annotation, onClose }: AnnotationCardProps) {
  const isFinding = annotation.kind === 'finding';
  const label = isFinding ? 'Finding' : 'Comment';

  return (
    <div className={clsx('annotationCard', isFinding ? 'annotationCardFinding' : 'annotationCardComment')}>
      <div className="annotationHeader">
        <div className="annotationTitleRow">
          <span className={clsx('annotationBadge', isFinding ? 'annotationBadgeFinding' : 'annotationBadgeComment')}>
            {label}
          </span>
          <span className="annotationMeta">
            lines {annotation.range.from}-{annotation.range.to}
          </span>
        </div>

        <button
          type="button"
          className="annotationClose"
          onClick={() => onClose(annotation.id)}
          aria-label="Close"
        >
          ×
        </button>
      </div>

      {isFinding && annotation.title ? <div className="annotationTitle">{annotation.title}</div> : null}
      <div className="annotationBody">{annotation.body}</div>
    </div>
  );
}

