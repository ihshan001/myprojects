import type { FormEvent, ReactNode } from 'react';
import { ArrowRight, Camera, ScanLine } from 'lucide-react';

type Props = {
  id: string;
  title: string;
  description: string;
  value: string;
  onChange: (value: string) => void;
  onSubmit: (event: FormEvent) => void;
  submitLabel: string;
  cameraLabel: string;
  onCamera?: () => void;
  children?: ReactNode;
};

/** The same keyboard-scanner and camera entry point is used in inventory and at checkout. */
export function BarcodeLookup({ id, title, description, value, onChange, onSubmit, submitLabel, cameraLabel, onCamera, children }: Props) {
  return <form className="barcode-entry" onSubmit={onSubmit}>
    <div className="barcode-heading">
      <span className="barcode-icon" aria-hidden="true"><ScanLine size={20}/></span>
      <div><label htmlFor={id}>{title}</label><p>{description}</p></div>
      <span className="barcode-keyboard">TYPE OR SCAN</span>
    </div>
    <div className="barcode-controls">
      <div className="barcode-input-wrap"><ScanLine size={18} aria-hidden="true"/><input id={id} aria-label={title} type="text" autoComplete="off" maxLength={80} placeholder="Enter or scan a barcode" value={value} onChange={e => onChange(e.target.value)}/></div>
      <button className="barcode-submit" type="submit">{submitLabel}<ArrowRight size={16} aria-hidden="true"/></button>
      {onCamera && <button className="barcode-camera-button" type="button" onClick={onCamera}><Camera size={17} aria-hidden="true"/><span>{cameraLabel}</span></button>}
    </div>
    {children && <div className="barcode-extra">{children}</div>}
  </form>;
}
