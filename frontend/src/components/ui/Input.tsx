import React, {useId} from 'react';
import './Input.css';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, helperText, id, className, ...props }, ref) => {
    const generatedId=useId();
    const inputId=id||generatedId;
    const descriptionId=error||helperText?`${inputId}-description`:undefined;
    return (
      <div className="input-wrapper">
        {label && (
          <label htmlFor={inputId} className="input-label">
            {label}
          </label>
        )}
        <input ref={ref} id={inputId} className={`input ${error ? 'input--error' : ''} ${className||''}`} aria-invalid={error?true:undefined} aria-describedby={descriptionId} {...props} />
        {error && <p id={descriptionId} className="input-error">{error}</p>}
        {helperText && !error && <p id={descriptionId} className="input-helper">{helperText}</p>}
      </div>
    );
  }
);

Input.displayName = 'Input';
