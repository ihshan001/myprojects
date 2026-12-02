import { ProductImageInput } from './ProductImageInput';
import { PAYMENT_METHODS, type BusinessDetails, type BusinessPreferences } from './workspaceSettings';
import type { PaperWidth } from './printerSettings';

type DetailProps = { details: BusinessDetails; onChange: (value: BusinessDetails) => void; onImageBusy: (value: boolean) => void };
export function BusinessDetailsFields({ details, onChange, onImageBusy }: DetailProps) {
  return <div className="business-details-fields form">
    <div className="setup-privacy-note">Use fictional details only. This demo and its backups are stored unencrypted on this device.</div>
    <div className="form-grid"><label>Owner's name <small>Optional</small><input maxLength={100} value={details.owner} onChange={e => onChange({ ...details, owner: e.target.value })}/></label><label>Phone number <small>Optional</small><input type="tel" maxLength={40} value={details.phone} onChange={e => onChange({ ...details, phone: e.target.value })}/></label></div>
    <label>Address <small>Optional</small><input maxLength={200} value={details.address} onChange={e => onChange({ ...details, address: e.target.value })}/></label>
    <ProductImageInput kind="logo" value={details.logo} onChange={logo => onChange({ ...details, logo })} onBusyChange={onImageBusy}/>
    <div className="setup-currency"><span>Currency</span><strong>LKR · Sri Lankan rupee</strong><small>Fixed for this demo</small></div>
  </div>;
}
type PrefProps = { preferences: BusinessPreferences; onChange: (value: BusinessPreferences) => void; paper: PaperWidth; onPaper: (value: PaperWidth) => void };
export function BusinessPreferenceFields({ preferences, onChange, paper, onPaper }: PrefProps) {
  return <div className="business-preferences-fields form">
    <label>Receipt layout width <small>Browser content width, not printer paper</small><select value={paper} onChange={e => onPaper(e.target.value as PaperWidth)}><option value="58mm">58 mm</option><option value="80mm">80 mm</option><option value="A4">A4</option></select></label>
    <label className="setup-switch"><input type="checkbox" checked={preferences.taxEnabled} onChange={e => onChange({ ...preferences, taxEnabled: e.target.checked })}/><span><strong>Enable tax calculations</strong><small>Enter an optional rate per demo sale; this is not tax compliance.</small></span></label>
    <fieldset className="setup-methods"><legend>Available payment methods</legend><p>Choose at least one. Methods are recorded, not processed.</p><div>{PAYMENT_METHODS.map(method => <label key={method}><input type="checkbox" checked={preferences.paymentMethods.includes(method)} onChange={e => onChange({ ...preferences, paymentMethods: e.target.checked ? [...preferences.paymentMethods, method] : preferences.paymentMethods.filter(item => item !== method) })}/>{method}</label>)}</div></fieldset>
    {preferences.paymentMethods.length > 0 && <label>Default payment method<select value={preferences.paymentMethods[0]} onChange={e => { const method = preferences.paymentMethods.find(item => item === e.target.value); if (method) onChange({ ...preferences, paymentMethods: [method, ...preferences.paymentMethods.filter(item => item !== method)] }); }}>{preferences.paymentMethods.map(method => <option key={method}>{method}</option>)}</select></label>}
    <div className="setup-unavailable"><strong>Stock tracking</strong><p>Always on in this demo. Turning tracking off or selling beyond available stock is not supported yet, to protect inventory and return records.</p><label><input type="checkbox" checked disabled readOnly/> Track stock</label><label><input type="checkbox" disabled readOnly/> Allow sales when stock is insufficient</label></div>
  </div>;
}
