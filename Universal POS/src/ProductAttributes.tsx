import { Plus, X } from 'lucide-react';
import { suggestedFields } from './businessProfiles';
import type { ProductAttribute } from './domain';

type Props = { businessType: string; value: ProductAttribute[]; onChange: (next: ProductAttribute[]) => void };
export function ProductAttributes({ businessType, value, onChange }: Props) {
  const suggestions = suggestedFields(businessType);
  const suggestedSet = new Set(suggestions.map(x => x.toLowerCase()));
  const custom = value.map((item, i) => ({ ...item, index: i })).filter(item => !suggestedSet.has(item.name.toLowerCase()));
  function updateSuggested(name: string, next: string) {
    const index = value.findIndex(item => item.name.toLowerCase() === name.toLowerCase());
    if (index === -1) onChange([...value, { name, value: next }]);
    else onChange(value.map((item, i) => i === index ? { ...item, value: next } : item));
  }
  return <details className="attributes-box"><summary><span>More product details</span><small>OPTIONAL</small></summary><p className="inventory-hint">Suggested for {businessType.toLowerCase()}. These are notes only; they don't track expiry, warranty or individual serial numbers.</p><div className="form-grid attribute-suggestions">{suggestions.map(name => <label key={name}>{name}<input maxLength={160} placeholder={`Add ${name.toLowerCase()}`} value={value.find(item => item.name.toLowerCase() === name.toLowerCase())?.value ?? ''} onChange={e => updateSuggested(name, e.target.value)}/></label>)}</div>{custom.map(item => <div className="custom-attribute" key={item.index}><label><span className="sr-only">Detail name</span><input maxLength={60} placeholder="Detail name" value={item.name} onChange={e => onChange(value.map((x, i) => i === item.index ? { ...x, name: e.target.value } : x))}/></label><label><span className="sr-only">Detail value</span><input maxLength={160} placeholder="Value" value={item.value} onChange={e => onChange(value.map((x, i) => i === item.index ? { ...x, value: e.target.value } : x))}/></label><button type="button" aria-label="Remove detail" onClick={() => onChange(value.filter((_, i) => i !== item.index))}><X size={16}/></button></div>)}<button className="add-payment" type="button" disabled={value.length >= 20} onClick={() => onChange([...value, { name: '', value: '' }])}><Plus size={14}/> Add your own detail</button></details>;
}
