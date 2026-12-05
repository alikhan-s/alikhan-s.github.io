interface RollingTextProps {
  text: string;
  className?: string;
  hoverClassName?: string;
}

/**
 * Kinetic vertical rolling-text label inspired by vandanar.design and d-a-d.gr.
 * Place inside a parent element with the `group` class (e.g. <a className="group ..."> or <button className="group ...">).
 * Uses `aria-hidden` on the duplicate clone so screen readers and accessible locators read the label once.
 */
export function RollingText({ text, className = '', hoverClassName = '' }: RollingTextProps) {
  return (
    <span className={`rolling-label ${className}`}>
      <span className="rolling-track">
        <span className="rolling-line rolling-primary">{text}</span>
        <span aria-hidden="true" className={`rolling-line rolling-clone ${hoverClassName}`}>
          {text}
        </span>
      </span>
    </span>
  );
}
