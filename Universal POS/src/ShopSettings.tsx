import { useState, type FormEvent } from 'react';
import { Check } from 'lucide-react';
import { businessTypes } from './businessProfiles';
import { BusinessDetailsFields, BusinessPreferenceFields } from './BusinessSetupFields';
import { cleanBusinessDetails, defaultPreferences, EMPTY_BUSINESS_DETAILS, validBusinessDetails, validBusinessPreferences } from './workspaceSettings';
import { DEFAULT_PRINTER_SETTINGS, type PaperWidth } from './printerSettings';
import type { Store } from './domain';

export function ShopSettings({ store, save, saveError, onDone, onBusyChange }: { store: Store; save: (next: Store) => Promise<boolean>; saveError: string; onDone: () => void; onBusyChange: (busy: boolean) => void }) {
  const [shopName, setShopName] = useState(store.shopName);
  const [businessType, setBusinessType] = useState(store.businessType);
  const [language, setLanguage] = useState(store.language ?? 'en');
  const [details, setDetails] = useState(store.businessDetails ?? { ...EMPTY_BUSINESS_DETAILS });
  const [preferences, setPreferences] = useState(store.businessPreferences ?? defaultPreferences());
  const [paper, setPaper] = useState<PaperWidth>((store.printerSettings ?? DEFAULT_PRINTER_SETTINGS).paperWidth);
  const [imageBusy, setImageBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  async function submit(e: FormEvent) {
    e.preventDefault(); if (saving || imageBusy) return;
    const clean = cleanBusinessDetails(details);
    if (!shopName.trim() || !validBusinessDetails(clean)) { setError('Check the shop name and business details.'); return; }
    if (!validBusinessPreferences(preferences)) { setError('Choose at least one payment method.'); return; }
    setError(''); setSaving(true); onBusyChange(true);
    try { if (await save({ ...store, shopName: shopName.trim(), businessType, language, businessDetails: clean, businessPreferences: preferences, printerSettings: { paperWidth: paper } })) onDone(); else setError('Could not save changes on this device.'); }
    finally { setSaving(false); onBusyChange(false); }
  }
  return <form className="form shop-settings-form" onSubmit={submit}>
    <label>Shop name<input required maxLength={60} value={shopName} onChange={e => setShopName(e.target.value)}/></label>
    <label>Business type<select value={businessType} onChange={e => setBusinessType(e.target.value)}>{businessTypes.map(t => <option key={t}>{t}</option>)}</select></label>
    <label>Preferred language<select value={language} onChange={e => setLanguage(e.target.value as 'en' | 'si' | 'ta')}><option value="en">English</option><option value="si">සිංහල</option><option value="ta">தமிழ்</option></select></label>
    <p className="inventory-hint">Sinhala and Tamil are draft setup previews; the rest of the app remains in English.</p>
    <BusinessDetailsFields details={details} onChange={setDetails} onImageBusy={value => { setImageBusy(value); onBusyChange(value); }}/>
    <div className="settings-section-title">Business preferences</div><BusinessPreferenceFields preferences={preferences} onChange={setPreferences} paper={paper} onPaper={setPaper}/>
    {(error || saveError) && <p className="form-error" role="alert">{error || saveError}</p>}<button className="primary-button full" disabled={saving || imageBusy}>Save changes <Check size={17}/></button>
  </form>;
}
