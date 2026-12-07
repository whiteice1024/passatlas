import { useState } from 'react';
import { loweringSteps } from '../data/lowering-steps';
import './LoweringTabs.css';

interface Props {
  /** src/data/lowering-steps.ts 里的 key */
  id: string;
  caption?: string;
}

/**
 * 一步一个标签页的 IR 查看器。
 * 内容放在 src/data/lowering-steps.ts，MDX 里只写 <LoweringTabs id="linalg" client:visible />。
 */
export default function LoweringTabs({ id, caption }: Props) {
  const [active, setActive] = useState(0);
  const steps = loweringSteps[id];

  if (!steps || steps.length === 0) return null;

  const step = steps[Math.min(active, steps.length - 1)];
  if (!step) return null;

  return (
    <figure className="ltabs">
      <div className="ltabs__bar" role="tablist" aria-label={caption ?? 'IR steps'}>
        {steps.map((item, index) => (
          <button
            key={item.label}
            type="button"
            role="tab"
            aria-selected={index === active}
            className={index === active ? 'ltabs__tab ltabs__tab--on' : 'ltabs__tab'}
            onClick={() => setActive(index)}
          >
            <span className="ltabs__index">{String(index + 1).padStart(2, '0')}</span>
            {item.label}
          </button>
        ))}
      </div>
      <pre className="ltabs__code">
        <code>{step.code}</code>
      </pre>
      {step.note ? <figcaption className="ltabs__note">{step.note}</figcaption> : null}
    </figure>
  );
}
