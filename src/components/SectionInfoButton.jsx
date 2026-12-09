import { InfoIcon } from './Icons.jsx';
import { SECTION_GUIDES } from '../data/sectionGuides.js';
import { useGuide } from '../context/GuideContext.jsx';

export default function SectionInfoButton({
  guideKey,
  label = '',
  className = '',
  size = 14,
}) {
  const { openGuide } = useGuide();
  const guide = SECTION_GUIDES[guideKey];
  const titleText = label || guide?.hi?.title || 'Section Guide';

  return (
    <button
      type="button"
      className={`rk-info-btn ${className}`}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        openGuide(guideKey);
      }}
      title={`Guide: ${titleText}`}
      aria-label={`How to use ${titleText}`}
    >
      <InfoIcon size={size} />
    </button>
  );
}
