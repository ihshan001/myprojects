import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Capacitor } from '@capacitor/core';
import { ArrowDownRight, ArrowLeft, ArrowRight, ArrowUpRight, BarChart3, Bell, BookOpen, Check, ChevronDown, ChevronRight, CircleHelp, Clock3, Coffee, CreditCard, LayoutDashboard, Menu, Minus, MoreHorizontal, Package, PackagePlus, Printer, Plus, ReceiptText, RotateCcw, ScanLine, Search, Settings2, LockKeyhole, ShoppingBag, ShoppingBasket, Shirt, Sparkles, UsersRound, Store as StoreIcon, TrendingUp, Wallet, X, type LucideIcon } from 'lucide-react';
import { addProduct, completeHeldSale, completeManualBill, holdSale, createDemo, formatMoney, isToday, lookupBarcode, resolveLine, type CartLine, type Product, type ProductAttribute, type Variant, type Sale, type Store, type Tender } from './domain';
import { InventoryDetails } from './InventoryDetails';
import { BarcodeLookup } from './BarcodeLookup';
import { QuickSaleFavourites } from './QuickSaleFavourites';
import { QuickAddProduct } from './QuickAddProduct';
import { PrinterSettingsPanel } from './PrinterSettings';
import { Checkout } from './Checkout';
import { QuickBill } from './QuickBill';
import { SalesReport } from './SalesReport';
import { SaleReceipt } from './SaleReceipt';
import { DemoBackupPanel } from './DemoBackupPanel';
import { ProductCsvPanel } from './ProductCsvPanel';
import { HeldSales } from './HeldSales';
import { Customers } from './Customers';
import { Expenses } from './Expenses';
import { CashRegister } from './CashRegister';
import { StockCounts } from './StockCounts';
import { Suppliers } from './Suppliers';
import { PlanPreview } from './PlanPreview';
import { returnedQuantities } from './returns';
import { generateInternalCode } from './productCodes';
import { ProductAttributes } from './ProductAttributes';
import { ShopSettings } from './ShopSettings';
import { ProductImageInput } from './ProductImageInput';
import { Categories } from './Categories';
import { listCategories } from './categories';
import { todaysProductSummary } from './dashboard';
import { Onboarding, type DemoSetup } from './Onboarding';
import { createDemoRepository, DemoConflictError, type DemoRecord } from './demoRepository';
import './style.css';

const CameraScanner = React.lazy(() => import('./CameraScanner').then(module => ({ default: module.CameraScanner })));
const GoogleAccount = React.lazy(() => import('./auth/GoogleAccount').then(module => ({ default: module.GoogleAccount })));
function GoogleAccountPanel() { return <React.Suspense fallback={<p role="status">Opening account…</p>}><GoogleAccount/></React.Suspense>; }

type Tab = 'home' | 'products' | 'pos' | 'more';
const emptyProductForm = () => ({ name: '', category: 'General', price: '', cost: '', stock: '', sku: '', barcode: '', image: '', lowStockThreshold: '', description: '' });
const icons: Record<string, LucideIcon> = { shirt: Shirt, bag: ShoppingBag, coffee: Coffee, book: BookOpen, bottle: ShoppingBasket, sparkles: Sparkles, package: Package };
const nav: { id: Tab; label: string; icon: LucideIcon }[] = [
  { id: 'home', label: 'Home', icon: LayoutDashboard }, { id: 'products', label: 'Products', icon: Package },
  { id: 'pos', label: 'Sell', icon: ShoppingBag }, { id: 'more', label: 'More', icon: MoreHorizontal },
];

function ScanAction({ placement, onClick }: { placement: 'nav' | 'side'; onClick: () => void }) {
  return <button type="button" className={`scan-action scan-action-${placement}`} aria-label="Scan barcode" onClick={onClick}><span className="scan-action-orb"><ScanLine size={placement === 'nav' ? 25 : 19} strokeWidth={2}/></span><span className="scan-action-label">Scan</span></button>;
}

function ProductIcon({ product, size = 'normal' }: { product: Product; size?: 'normal' | 'large' }) {
  const Icon = icons[product.icon] || Package;
  if (product.image) return <span className={`product-icon product-picture ${size === 'large' ? 'large' : ''}`}><img src={product.image} alt=""/></span>;
  return <span className={`product-icon ${product.color} ${size === 'large' ? 'large' : ''}`}><Icon size={size === 'large' ? 27 : 22} strokeWidth={1.65}/></span>;
}
function availableStock(product: Product) { return product.variants ? product.variants.filter(v => v.active !== false).reduce((sum, v) => sum + v.stock, 0) : product.stock; }
function displayedPrice(product: Product) { const active = product.variants?.filter(v => v.active !== false) ?? []; return active.length ? Math.min(...active.map(v => v.price)) : product.price; }
function matchesProduct(product: Product, query: string) {
  const value = query.trim().toLocaleLowerCase();
  if (!value) return true;
  return [product.name, product.category, product.sku, product.barcode, ...(product.variants ?? []).flatMap(v => [v.name, v.sku, v.barcode])].some(field => field?.toLocaleLowerCase().includes(value));
}
function isLowStock(product: Product) {
  return product.active !== false && (product.variants !== undefined ? product.variants.some(v => v.active !== false && v.stock <= (product.lowStockThreshold ?? 5)) : product.stock <= (product.lowStockThreshold ?? 5));
}
function ProductSearch({ value, onChange, label, placeholder }: { value: string; onChange: (value: string) => void; label: string; placeholder: string }) {
  return <div className="search-box shared-product-search"><Search size={19} aria-hidden="true"/><input value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} aria-label={label}/>{value && <button type="button" className="search-clear" aria-label={`Clear ${label.toLowerCase()}`} onClick={() => onChange('')}><X size={16}/></button>}</div>;
}
function CategoryFilters({ categories, selected, onSelect, label }: { categories: string[]; selected: string; onSelect: (category: string) => void; label: string }) {
  return <div className="filter-scroll" role="group" aria-label={label}>{categories.map(c => <button type="button" key={c} onClick={() => onSelect(c)} aria-pressed={selected === c} className={`filter-chip ${selected === c ? 'active' : ''}`}>{c}</button>)}</div>;
}
function SellProduct({ product, favourite = false, onAdd }: { product: Product; favourite?: boolean; onAdd: () => void }) {
  const available = availableStock(product);
  return <button className={`pos-product ${favourite ? 'favourite-tile' : ''}`} type="button" onClick={onAdd} disabled={product.active === false || (product.variants ? !product.variants.some(v => v.active !== false && v.stock > 0) : product.stock === 0)}><ProductIcon product={product} size={favourite ? 'normal' : 'large'}/><span className="pos-product-copy"><strong>{product.name}</strong><small>{product.active === false ? 'Inactive' : `${available} available${product.variants !== undefined ? ' · Choose variation' : ''}`}</small><b>{product.variants !== undefined ? 'From ' : ''}{formatMoney(displayedPrice(product))}</b></span><span className="pos-add" aria-hidden="true"><Plus size={17}/></span></button>;
}
function Brand() { return <div className="brand"><span className="brand-mark"><StoreIcon size={21} strokeWidth={2}/></span><span className="brand-word">universal<span>pos</span><small>MADE FOR YOUR EVERYDAY</small></span></div>; }
function SectionHead({ eyebrow, title, action, onAction }: { eyebrow?: string; title: string; action?: string; onAction?: () => void }) { return <div className="section-head"><div>{eyebrow && <div className="eyebrow">{eyebrow}</div>}<h2>{title}</h2></div>{action && <button className="text-link" onClick={onAction}>{action} <ArrowRight size={15}/></button>}</div>; }
function SaleActivityRow({ sale, store, onOpen }: { sale: Sale; store: Store; onOpen: () => void }) {
  const refunds = (store.refunds ?? []).filter(refund => refund.saleId === sale.id);
  const status = refunds.length ? (returnedQuantities(sale, refunds).every((quantity, index) => quantity === sale.items[index].quantity) ? 'Refunded' : 'Partially refunded') : '';
  const quantity = sale.items.reduce((sum, item) => sum + item.quantity, 0);
  const date = new Date(sale.createdAt).toLocaleString('en-LK', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
  return <button className="activity-row" type="button" onClick={onOpen}>
    <span className="activity-icon"><ReceiptText size={19}/></span>
    <span className="activity-name"><span className="activity-title"><strong>{sale.kind === 'manual' ? 'Manual bill' : 'Sale completed'}</strong>{status && <span className="activity-status">{status}</span>}</span><small>{sale.kind === 'manual' ? 'No product items' : `${quantity} ${quantity === 1 ? 'item' : 'items'}`} · {date}</small></span>
    <span className="activity-amount">{formatMoney(sale.total)}<small>{sale.payment} · original total</small></span><ChevronRight className="activity-chevron" size={16} aria-hidden="true"/>
  </button>;
}
function DashboardCardHead({ icon: Icon, eyebrow, title, description, action, onAction }: { icon: LucideIcon; eyebrow: string; title: string; description: string; action: string; onAction: () => void }) {
  return <div className="dashboard-card-head"><span className="dashboard-card-icon"><Icon size={19}/></span><div className="dashboard-card-heading"><div className="eyebrow">{eyebrow}</div><h2>{title}</h2><p>{description}</p></div><button className="dashboard-card-action" onClick={onAction}>{action}<ArrowRight size={15}/></button></div>;
}
function Modal({ title, subtitle, onClose, children }: { title: string; subtitle?: string; onClose: () => void; children: React.ReactNode }) {
  const modalRef = useRef<HTMLElement>(null);
  const closeRef = useRef(onClose); closeRef.current = onClose;
  const titleId = useId(); const descriptionId = useId();
  useEffect(() => {
    const modal = modalRef.current; if (!modal) return;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    // Preserve explicit autofocus inside the dialog; otherwise give keyboard users a predictable starting point.
    if (!modal.contains(document.activeElement)) modal.querySelector<HTMLElement>('[data-modal-close]')?.focus();
    const focusable = () => Array.from(modal.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), a[href], summary, [tabindex]:not([tabindex="-1"])')).filter(el => {
      if (el.closest('[hidden], [aria-hidden="true"]')) return false;
      const closed = el.closest('details:not([open])');
      if (closed && el !== closed.querySelector('summary')) return false;
      return !!el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden';
    });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); closeRef.current(); return; }
      if (e.key !== 'Tab') return;
      const items = focusable();
      if (!items.length) { e.preventDefault(); modal.focus(); return; }
      const first = items[0], last = items[items.length - 1], active = document.activeElement;
      if (e.shiftKey && (active === first || !modal.contains(active))) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && (active === last || !modal.contains(active))) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('keydown', onKey); if (previous?.isConnected) previous.focus(); };
  }, []);
  return <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}><section ref={modalRef} tabIndex={-1} className="modal" role="dialog" aria-modal="true" aria-labelledby={titleId} aria-describedby={subtitle ? descriptionId : undefined}><div className="modal-head"><div><h2 id={titleId}>{title}</h2>{subtitle && <p id={descriptionId}>{subtitle}</p>}</div><button className="icon-button" data-modal-close aria-label="Close" onClick={onClose}><X size={19}/></button></div>{children}</section></div>;
}
function App({ initial, repository }: { initial: DemoRecord | null; repository: ReturnType<typeof createDemoRepository> }) {
  const [store, setStore] = useState(() => initial?.store ?? createDemo());
  const [revision, setRevision] = useState<number | null>(initial?.revision ?? null);
  const saving = useRef(false);
  const [needsOnboarding, setNeedsOnboarding] = useState(initial === null);
  const [onboardingError, setOnboardingError] = useState('');
  const [storageError, setStorageError] = useState('');
  const [tab, setTab] = useState<Tab>('home');
  const [cart, setCart] = useState<CartLine[]>([]);
  const [activeHeldId, setActiveHeldId] = useState<string | null>(null);
  const [holdLabel, setHoldLabel] = useState('');
  const [holdBusy, setHoldBusy] = useState(false);
  const [heldBusy, setHeldBusy] = useState(false);
  const [checkoutBusy, setCheckoutBusy] = useState(false);
  const [receiptBusy, setReceiptBusy] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [customersBusy, setCustomersBusy] = useState(false);
  const [expensesBusy, setExpensesBusy] = useState(false);
  const [registerBusy, setRegisterBusy] = useState(false);
  const [suppliersBusy, setSuppliersBusy] = useState(false);
  const [stockCountBusy, setStockCountBusy] = useState(false);
  const [favouritesBusy, setFavouritesBusy] = useState(false);
  const [quickAddBusy, setQuickAddBusy] = useState(false);
  const [printerBusy, setPrinterBusy] = useState(false);
  const [search, setSearch] = useState('');
  const [productImageBusy, setProductImageBusy] = useState(false);
  const [categoriesBusy, setCategoriesBusy] = useState(false);
  const [inventoryUnknown, setInventoryUnknown] = useState('');
  const [inventoryBarcode, setInventoryBarcode] = useState('');
  const [inventoryVariant, setInventoryVariant] = useState<string | undefined>();
  const [inventoryStock, setInventoryStock] = useState(false);
  const [barcodeInput, setBarcodeInput] = useState('');
  const [manualScanTarget, setManualScanTarget] = useState<'products' | 'pos' | null>(null);
  const [unknownBarcode, setUnknownBarcode] = useState('');
  const [quickAddBarcode, setQuickAddBarcode] = useState('');
  const [productSearch, setProductSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [stockFilter, setStockFilter] = useState<'all' | 'instock' | 'low' | 'out' | 'inactive'>('all');
  const [sellCategory, setSellCategory] = useState('All');
  const basketRef = useRef<HTMLElement>(null);
  const [basketVisible, setBasketVisible] = useState(false);
  const [modal, setModal] = useState<'product' | 'checkout' | 'receipt' | 'settings' | 'history' | 'reset' | 'inventory' | 'chooseVariant' | 'report' | 'backup' | 'account' | 'productCsv' | 'camera' | 'hold' | 'held' | 'customers' | 'expenses' | 'register' | 'suppliers' | 'stockCounts' | 'favourites' | 'quickAdd' | 'printerSettings' | 'plans' | 'quickActions' | 'alerts' | 'adjustStock' | 'categories' | 'manualBill' | null>(null);
  const [receipt, setReceipt] = useState<Sale | null>(null);
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null);
  const [hasVariants, setHasVariants] = useState(false);
  const [attributes, setAttributes] = useState<ProductAttribute[]>([]);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [form, setForm] = useState(emptyProductForm);
  const [expenseStartNew, setExpenseStartNew] = useState(false);
  const [alertStates, setAlertStates] = useState<Record<string, 'read' | 'dismissed'>>(() => { try { const value = JSON.parse(localStorage.getItem('pos-demo-alert-state') || '{}'); return value && typeof value === 'object' && !Array.isArray(value) ? value : {}; } catch { return {}; } });
  const [lastBackup, setLastBackup] = useState(() => { try { return Number(localStorage.getItem('pos-demo-last-backup')) || 0; } catch { return 0; } });
  const [, setClockTick] = useState(0);
  useEffect(() => { const timer = window.setInterval(() => setClockTick(value => value + 1), 60_000); return () => window.clearInterval(timer); }, []);
  const [settingsBusy, setSettingsBusy] = useState(false);
  const today = store.sales.filter(s => isToday(s.createdAt));
  const { itemsSold, topProducts } = todaysProductSummary(store.sales, new Date(), store.products);
  const todaySales = today.reduce((sum, sale) => sum + sale.total, 0) - (store.refunds ?? []).filter(refund => isToday(refund.createdAt)).reduce((sum, refund) => sum + refund.amount, 0);
  const lowStock = store.products.filter(p => p.active !== false).flatMap<{ product: Product; variant: Variant | undefined; stock: number }>(p => p.variants !== undefined ? p.variants.filter(v => v.active !== false && v.stock <= (p.lowStockThreshold ?? 5)).map(v => ({ product: p, variant: v, stock: v.stock })) : p.stock <= (p.lowStockThreshold ?? 5) ? [{ product: p, variant: undefined, stock: p.stock }] : []);
  useEffect(() => { try { localStorage.setItem('pos-demo-alert-state', JSON.stringify(alertStates)); } catch { /* Alerts still work until this tab closes. */ } }, [alertStates]);
  useEffect(() => {
    if (tab !== 'pos' || !basketRef.current || typeof IntersectionObserver === 'undefined') { setBasketVisible(false); return; }
    const observer = new IntersectionObserver(([entry]) => setBasketVisible(entry.isIntersecting), { threshold: 0, rootMargin: '0px 0px -150px 0px' });
    observer.observe(basketRef.current);
    return () => observer.disconnect();
  }, [tab]);
  const cartCount = cart.reduce((n, item) => n + item.quantity, 0);
  const cartTotal = cart.reduce((n, line) => { try { return n + resolveLine(store, line).price * line.quantity; } catch { return n; } }, 0);
  const selectedProduct = store.products.find(p => p.id === selectedProductId);
  const categoryOptions = useMemo(() => listCategories(store), [store.products, store.categories]);
  const categories = useMemo(() => ['All', ...categoryOptions.map(item => item.name)], [categoryOptions]);
  async function save(next: Store, checkpoint = false): Promise<boolean> {
    if (storageError) { setError(storageError); return false; }
    if (saving.current) { setError('A save is already in progress. Please wait.'); return false; }
    saving.current = true;
    try {
      const record = await repository.write(next, revision, { checkpoint });
      setRevision(record.revision); setStore(record.store); setError('');
      return true;
    } catch (error) {
      const message = error instanceof DemoConflictError ? error.message : 'Could not save on this device. No changes were saved; check storage settings.';
      if (error instanceof DemoConflictError) setStorageError(message);
      setError(message);
      return false;
    } finally { saving.current = false; }
  }
  async function undoRecovery(): Promise<boolean> {
    if (storageError) { setError(storageError); return false; }
    if (saving.current) { setError('A save is already in progress. Please wait.'); return false; }
    saving.current = true;
    try {
      const record = await repository.undoRecovery(revision);
      setRevision(record.revision); setStore(record.store); setError('');
      setCart([]); setActiveHeldId(null); setCategory('All'); setProductSearch(''); setSearch('');
      clearBackupReminder(); setModal(null); setNotice('Previous demo restored from the local checkpoint.');
      return true;
    } catch (error) {
      const message = error instanceof DemoConflictError ? error.message : 'Could not recover the previous demo. No changes were saved.';
      if (error instanceof DemoConflictError) setStorageError(message);
      setError(message); return false;
    } finally { saving.current = false; }
  }
  function go(next: Tab) { setTab(next); setNotice(''); window.scrollTo({ top: 0, behavior: 'smooth' }); }
  useEffect(() => {
    if (!manualScanTarget || modal) return;
    const input = document.getElementById(manualScanTarget === 'products' ? 'inventory-code' : 'barcode-lookup');
    if (input instanceof HTMLInputElement) { input.focus(); input.scrollIntoView({ block: 'center' }); }
    setManualScanTarget(null);
  }, [manualScanTarget, modal, tab]);
  function startNavigationScan() {
    const target = tab === 'products' ? 'products' : 'pos';
    if (tab !== target) go(target);
    if (Capacitor.getPlatform() === 'web') openModal('camera');
    else { setNotice('Camera scanning is available in the web demo. Enter or scan a code below.'); setManualScanTarget(target); }
  }
  function enterCodeManually() {
    setModal(null);
    setManualScanTarget(tab === 'products' ? 'products' : 'pos');
  }
  function addToCart(product: Product, variantId?: string): boolean {
    if (product.active === false) { setNotice('This product is inactive and cannot be sold.'); return false; }
    if (product.variants !== undefined && !variantId) { setSelectedProductId(product.id); openModal('chooseVariant'); return false; }
    let available: number;
    try { const selected = resolveLine(store, { productId: product.id, variantId }); if (selected.variant?.active === false) { setNotice('This variation is inactive and cannot be sold.'); return false; } available = selected.stock; } catch { setNotice('This product is not available.'); return false; }
    const current = cart.find(l => l.productId === product.id && l.variantId === variantId)?.quantity ?? 0;
    if (current >= available) { setNotice('No more stock available for this item.'); return false; }
    setNotice(''); setCart(currentCart => { const line = currentCart.find(l => l.productId === product.id && l.variantId === variantId); if (line && line.quantity >= available) return currentCart; return line ? currentCart.map(l => l.productId === product.id && l.variantId === variantId ? { ...l, quantity: l.quantity + 1 } : l) : [...currentCart, { productId: product.id, variantId, quantity: 1 }]; }); return true;
  }
  function useBarcode(value: string) {
    setUnknownBarcode('');
    try {
      const matches = lookupBarcode(store, value);
      if (!value.trim()) { setNotice('Enter a barcode first.'); return; }
      if (!matches.length) { setBarcodeInput(value.trim()); setUnknownBarcode(value.trim()); setNotice('No product matches this barcode.'); return; }
      if (matches.length > 1) { setNotice('This barcode is used by multiple items. Update their codes before scanning.'); return; }
      const { product, variant } = matches[0];
      if (addToCart(product, variant?.id)) setNotice(`Added ${product.name}${variant ? ` · ${variant.name}` : ''} to the basket.`);
      setBarcodeInput('');
    } catch (e) { setNotice(e instanceof Error ? e.message : 'Could not look up this barcode.'); }
  }
  function openInventoryBarcode(value: string) {
    try {
      if (!value.trim()) { setNotice('Enter a barcode first.'); return; }
      const matches = lookupBarcode(store, value);
      if (!matches.length) { setInventoryBarcode(value.trim()); setInventoryUnknown(value.trim()); setNotice('No product matches this barcode.'); return; }
      if (matches.length > 1) { setNotice('This barcode is used by multiple items. Update their codes before scanning.'); return; }
      const { product, variant } = matches[0]; setInventoryUnknown(''); setInventoryBarcode(''); setNotice(''); setSelectedProductId(product.id); setInventoryVariant(variant?.id); setInventoryStock(false); openModal('inventory');
    } catch (e) { setNotice(e instanceof Error ? e.message : 'Could not look up this barcode.'); }
  }
  function submitBarcode(e: React.FormEvent) { e.preventDefault(); useBarcode(barcodeInput); }
  function changeQuantity(productId: string, variantId: string | undefined, delta: number) {
    let available = 0;
    try { available = resolveLine(store, { productId, variantId }).stock; } catch { /* The item is no longer available. */ }
    setCart(lines => lines.map(l => l.productId === productId && l.variantId === variantId ? { ...l, quantity: Math.min(available, l.quantity + delta) } : l).filter(l => l.quantity > 0));
  }
  async function finishSale(discountedCart: CartLine[], tenders: Tender[], billDiscount: number, taxRateBps: number, customerId?: string, creditDueDate?: string) {
    if (saving.current) return;
    setCheckoutBusy(true);
    try {
      const next = completeHeldSale(store, discountedCart, tenders, activeHeldId, new Date(), billDiscount, taxRateBps, customerId, creditDueDate);
      if (!await save(next)) return;
      setReceipt(next.sales[0]); setCart([]); setActiveHeldId(null); setError(''); setModal('receipt');
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not complete the sale.'); }
    finally { setCheckoutBusy(false); }
  }
  async function finishManualBill(amount: number, description: string, tenders: Tender[], customerId?: string) {
    if (saving.current) return;
    setCheckoutBusy(true); setError('');
    try { const next = completeManualBill(store, amount, description, tenders, customerId); if (await save(next)) { setReceipt(next.sales[0]); setModal('receipt'); } }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not save the manual bill.'); }
    finally { setCheckoutBusy(false); }
  }
  async function submitHold(e: React.FormEvent) {
    e.preventDefault();
    if (holdBusy) return;
    setError(''); setHoldBusy(true);
    try {
      const next = holdSale(store, cart, holdLabel, activeHeldId ?? undefined);
      if (await save(next)) { setCart([]); setActiveHeldId(null); setModal(null); setNotice('Sale held on this device.'); }
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not hold the sale.'); }
    finally { setHoldBusy(false); }
  }
  function closeResumedBasket() {
    if (window.confirm('Close this basket and discard changes since it was last held? The saved held sale will remain.')) {
      setCart([]); setActiveHeldId(null); setNotice('Basket closed. The last held version is still saved.');
    }
  }
  async function submitProduct(e: React.FormEvent) {
    e.preventDefault(); if (productImageBusy) return; setError('');
    const toCents = (value: string) => { const n = Number(value); return Number.isFinite(n) && /^\d+(\.\d{1,2})?$/.test(value) ? Math.round(n * 100) : NaN; };
    try {
      const next = addProduct(store, { name: form.name, category: form.category.trim() || 'General', price: toCents(form.price), cost: form.cost ? toCents(form.cost) : 0, stock: hasVariants ? 0 : form.stock === '' ? 0 : /^\d+$/.test(form.stock) ? Number(form.stock) : NaN, color: 'peach', icon: 'package', attributes, image: form.image, description: form.description, ...(form.lowStockThreshold ? { lowStockThreshold: /^\d+$/.test(form.lowStockThreshold) ? Number(form.lowStockThreshold) : NaN } : {}), ...(hasVariants ? { variants: [] } : { sku: form.sku, barcode: form.barcode }) });
      if (await save(next)) { setAttributes([]); setForm(emptyProductForm()); if (hasVariants) { setSelectedProductId(next.products[0].id); setInventoryVariant(undefined); setInventoryStock(false); setModal('inventory'); } else { setModal(null); setNotice('Product added to your demo shop.'); } setHasVariants(false); }
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not add product.'); }
  }
  function openModal(name: typeof modal) { setError(''); setModal(name); }
  function openProductForm(barcode = '') { setForm({ ...emptyProductForm(), barcode }); setHasVariants(false); setAttributes([]); openModal('product'); }
  function openQuickSale() { setModal(null); go('pos'); window.setTimeout(() => document.getElementById('quick-sale-favourites')?.scrollIntoView({ block: 'start' }), 100); }
  function openExpense() { setExpenseStartNew(true); openModal('expenses'); }
  const alerts: { id: string; title: string; detail: string; action: string; open: () => void }[] = [
    ...lowStock.map(({ product, variant, stock }) => ({ id: `stock:${product.id}:${variant?.id ?? 'base'}:${stock}`, title: `${product.name}${variant ? ` · ${variant.name}` : ''}: ${stock === 0 ? 'out of stock' : 'running low'}`, detail: stock === 0 ? 'No units available.' : `${stock} left · threshold ${product.lowStockThreshold ?? 5}`, action: 'Review stock', open: () => { setSelectedProductId(product.id); setInventoryVariant(variant?.id); setInventoryStock(true); openModal('inventory'); } })),
    ...((!lastBackup || Date.now() - lastBackup >= 7 * 86400000) ? [{ id: `backup:${Math.floor(Date.now() / (7 * 86400000))}`, title: 'Back up your demo', detail: 'Download a separate local copy. Storage and backups are unencrypted.', action: 'Open backup', open: () => openModal('backup') }] : []),
    ...(cart.length ? [{ id: `basket:${JSON.stringify(cart)}`, title: 'Unfinished sale', detail: 'This basket is unsaved and will be lost on reload. Hold it or finish the sale.', action: 'Open basket', open: () => { setModal(null); go('pos'); } }] : []),
    ...(store.heldSales ?? []).map(held => ({ id: `held:${held.id}:${held.updatedAt}`, title: 'Held sale waiting', detail: `${held.label || 'Untitled sale'} · saved locally, stock is not reserved.`, action: 'View held sales', open: () => openModal('held') })),
  ];
  const alertKeys = JSON.stringify(alerts.map(alert => alert.id));
  useEffect(() => { const active = new Set<string>(JSON.parse(alertKeys)); setAlertStates(previous => { const retained = Object.fromEntries(Object.entries(previous).filter(([key]) => active.has(key))); return Object.keys(retained).length === Object.keys(previous).length ? previous : retained; }); }, [alertKeys]);
  const visibleAlerts = alerts.filter(alert => alertStates[alert.id] !== 'dismissed');
  const unreadCount = visibleAlerts.filter(alert => alertStates[alert.id] !== 'read').length;
  function updateAlert(id: string, state: 'read' | 'dismissed') { setAlertStates(old => { const active = new Set(alerts.map(alert => alert.id)); return { ...Object.fromEntries(Object.entries(old).filter(([key]) => active.has(key))), [id]: state }; }); }
  function clearBackupReminder() { setLastBackup(0); try { localStorage.removeItem('pos-demo-last-backup'); } catch { /* Device storage may be unavailable. */ } }
  function backupStarted() { const timestamp = Date.now(); setLastBackup(timestamp); try { localStorage.setItem('pos-demo-last-backup', String(timestamp)); } catch { /* Reminder remains local to this tab. */ } }

  const filteredProducts = store.products.filter(p => (category === 'All' || p.category.trim().toLocaleLowerCase() === category.trim().toLocaleLowerCase()) && (stockFilter === 'all' || (stockFilter === 'low' ? isLowStock(p) : stockFilter === 'inactive' ? p.active === false : stockFilter === 'instock' ? p.active !== false && availableStock(p) > 0 : p.active !== false && availableStock(p) === 0)) && matchesProduct(p, productSearch));
  const favouriteProducts = (store.favouriteProductIds ?? []).map(id => store.products.find(product => product.id === id)).filter((product): product is Product => !!product);
  const sellCategories = ['All', ...categoryOptions.filter(item => store.products.some(p => p.active !== false && p.category.trim().toLocaleLowerCase() === item.name.toLocaleLowerCase())).map(item => item.name)];
  const selectedSellCategory = sellCategories.includes(sellCategory) ? sellCategory : 'All';
  const posProducts = store.products.filter(p => p.active !== false && (selectedSellCategory === 'All' || p.category.trim().toLocaleLowerCase() === selectedSellCategory.toLocaleLowerCase()) && matchesProduct(p, search));
  if (needsOnboarding) return <><Onboarding error={onboardingError} onGoogle={() => openModal('account')} onComplete={async (setup: DemoSetup, destination) => {
    const next = { ...createDemo(setup.samples), shopName: setup.shopName, businessType: setup.businessType, language: setup.language, businessDetails: setup.details, businessPreferences: setup.preferences, printerSettings: { paperWidth: setup.paper } };
    if (await save(next)) { setOnboardingError(''); setTab(destination); if (destination === 'products') { setForm(emptyProductForm()); setHasVariants(false); setAttributes([]); setModal('product'); } setNeedsOnboarding(false); return true; }
    setOnboardingError('Could not save your demo. Check storage or reload if it was opened in another tab.'); return false;
  }}/>{modal === 'account' && <Modal title="Google account" subtitle="Separate from your guest demo." onClose={() => setModal(null)}><GoogleAccountPanel/></Modal>}</>;
  return <div className="app-shell">
    <aside className="sidebar"><Brand/><div className="side-label">YOUR WORKSPACE</div><div className="side-nav">{nav.map(({ id, label, icon: Icon }) => <React.Fragment key={id}>{id === 'pos' && <ScanAction placement="side" onClick={startNavigationScan}/>}<button className={tab === id ? 'selected' : ''} onClick={() => go(id)}><Icon size={19}/>{id === 'pos' ? 'Point of sale' : label}{id === 'pos' && cartCount > 0 && <span className="side-count">{cartCount}</span>}</button></React.Fragment>)}</div><div className="sidebar-bottom"><div className="side-help"><div className="help-icon"><Sparkles size={18}/></div><strong>Small shop, big dreams.</strong><p>Everything you need to keep your day moving.</p><button onClick={() => go('more')}>Explore your space <ArrowRight size={14}/></button></div><div className="side-profile"><span className="avatar">M</span><span><strong>{store.shopName}</strong><small>Demo workspace</small></span><ChevronDown size={16}/></div></div></aside>
    <div className="main-wrap"><header className="topbar"><div className="mobile-brand"><Brand/></div><div className="desktop-crumb"><span>YOUR WORKSPACE</span><ChevronRight size={14}/><strong>{nav.find(n => n.id === tab)?.label}</strong></div><div className="topbar-actions"><span className="demo-pill"><span/> Demo mode</span><button className="icon-button" title="Quick actions" aria-label="Open quick actions" onClick={() => openModal('quickActions')}><Plus size={20}/></button><button className="icon-button alerts-trigger" title="Notifications" aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ''}`} onClick={() => openModal('alerts')}><Bell size={19}/>{unreadCount > 0 && <span aria-hidden="true">{unreadCount > 99 ? '99+' : unreadCount}</span>}</button><button className="icon-button" title="Shop settings" aria-label="Shop settings" onClick={() => openModal('settings')}><Settings2 size={19}/></button></div></header>
      <main className={`page ${tab === 'pos' && cart.length ? 'has-basket-shortcut' : ''}`} key={tab}>
        {storageError && <div className="warning" role="alert">{storageError}</div>}
        {tab === 'home' && <>
          <div className="greeting-row"><div>{store.businessDetails?.logo && <img className="dashboard-logo" src={store.businessDetails.logo} alt="Business logo"/>}<div className="eyebrow"><span className="live-dot"/> YOUR SHOP AT A GLANCE</div><h1>Good to see you, {store.shopName} <span className="wave">✳</span></h1><p>Here's what's happening in your shop today.</p></div><div className="today-chip"><Clock3 size={16}/>{new Date().toLocaleDateString('en-LK', { weekday: 'short', day: 'numeric', month: 'short' })}</div></div>
          <div className="overview-heading"><SectionHead eyebrow="A FRESH LOOK AT TODAY" title="Your daily overview"/><span className="muted-note">Updates as you go <span className="green-dot"/></span></div>
          <div className="stat-grid"><div className="stat-card"><div className="stat-top"><span className="stat-icon orange"><TrendingUp size={19}/></span><span className="stat-note">TODAY</span></div><span className="stat-label">Total sales</span><strong>{formatMoney(todaySales)}</strong><small><span className="tiny-dot"/> Includes tax; less refunds today</small></div><div className="stat-card"><div className="stat-top"><span className="stat-icon lilac"><ReceiptText size={19}/></span><span className="stat-note">TODAY</span></div><span className="stat-label">Transactions</span><strong>{today.length.toString().padStart(2, '0')}</strong><small><span className="tiny-dot purple"/> Completed sales today</small></div><div className="stat-card"><div className="stat-top"><span className="stat-icon yellow"><Package size={19}/></span><span className="stat-note">TODAY</span></div><span className="stat-label">Items sold</span><strong>{itemsSold.toString().padStart(2, '0')}</strong><small><span className="tiny-dot gold"/> Gross units · includes returns</small></div><div className="stat-card"><div className="stat-top"><span className="stat-icon pink"><Bell size={19}/></span><span className="stat-note">NEEDS A LOOK</span></div><span className="stat-label">Low stock</span><strong>{lowStock.length.toString().padStart(2, '0')}</strong><small><span className="tiny-dot red"/> {lowStock.length === 1 ? 'Item' : 'Items'} at their threshold</small></div></div>
          <section className="dashboard-quick" aria-label="Dashboard quick actions"><div><span className="eyebrow">READY WHEN YOU ARE</span><h2>Quick actions</h2></div><div className="dashboard-quick-buttons"><button onClick={() => go('pos')}><ShoppingBag size={18}/> New sale</button><button onClick={() => openProductForm()}><PackagePlus size={18}/> Add product</button><button aria-label="Scan barcode for sale" onClick={startNavigationScan}><ScanLine size={18}/> Scan barcode</button><button onClick={() => openModal('history')}><ReceiptText size={18}/> View sales</button><button onClick={() => openModal('quickActions')}>More actions <ArrowRight size={15}/></button></div></section>
          <div className="dashboard-grid">
            <section className="panel dashboard-card activity-panel" aria-label="Recent activity">
              <DashboardCardHead icon={ReceiptText} eyebrow="YOUR SHOP'S STORY" title="Recent activity" description="Your latest completed demo sales" action="View sales" onAction={() => openModal('history')}/>
              {store.sales.length ? <><div className="dashboard-list-label"><span>LATEST SALES</span><span>Showing {Math.min(store.sales.length, 4)} of {store.sales.length}</span></div><div className="activity-list">{store.sales.slice(0, 4).map(s => <SaleActivityRow key={s.id} sale={s} store={store} onOpen={() => { setReceipt(s); openModal('receipt'); }}/>)}</div></> : <div className="dashboard-empty"><span className="dashboard-empty-icon"><ReceiptText size={22}/></span><div><strong>Your first sale starts here</strong><p>Completed demo sales will appear here, ready to review.</p><button className="dashboard-empty-action" onClick={() => go('pos')}>Start selling <ArrowRight size={15}/></button></div></div>}
            </section>
            <section className="panel dashboard-card low-panel" aria-label="Running low">
              <DashboardCardHead icon={Package} eyebrow="A LITTLE HEADS UP" title="Running low" description="Stock at or below its threshold" action="View products" onAction={() => go('products')}/>
              {lowStock.length ? <><div className="dashboard-list-label"><span>NEEDS A LOOK</span><span>{lowStock.length} {lowStock.length === 1 ? 'item or variation' : 'items or variations'}</span></div><div className="low-list">{lowStock.slice(0, 3).map(({ product, variant, stock }) => <button type="button" className="low-row" key={`${product.id}-${variant?.id ?? 'base'}`} aria-label={`Review stock for ${product.name}${variant ? ` ${variant.name}` : ''}`} onClick={() => { setSelectedProductId(product.id); setInventoryVariant(variant?.id); setInventoryStock(true); openModal('inventory'); }}><ProductIcon product={product}/><span className="low-name"><strong>{product.name}</strong><small>{variant ? variant.name : product.category} · threshold {product.lowStockThreshold ?? 5}</small></span><span className={`stock-pill ${stock === 0 ? 'out-of-stock' : ''}`}>{stock === 0 ? 'Out of stock' : `${stock} left`}</span><ChevronRight className="low-chevron" size={16} aria-hidden="true"/></button>)}</div>{lowStock.length > 3 && <p className="dashboard-more-note">Showing 3 of {lowStock.length} low-stock items or variations</p>}</> : <div className="dashboard-empty"><span className="dashboard-empty-icon stocked"><Check size={22}/></span><div><strong>All caught up</strong><p>No active products or variations are at their low-stock thresholds.</p><button className="dashboard-empty-action" onClick={() => go('products')}>Explore products <ArrowRight size={15}/></button></div></div>}
            </section>
          </div>
          <div className="dashboard-grid dashboard-extras"><section className="panel dashboard-card" aria-label="Top-selling products"><DashboardCardHead icon={TrendingUp} eyebrow="TODAY'S FAVOURITES" title="Top-selling products" description="Gross units sold today, including returns" action="View sales" onAction={() => openModal('history')}/>{topProducts.length ? <ol className="dashboard-top-list">{topProducts.slice(0, 5).map(item => <li key={item.id}><strong>{item.name}</strong><span>{item.quantity} sold</span></li>)}</ol> : <p className="inventory-hint">Top sellers will appear after your first sale today.</p>}</section><section className="panel dashboard-card" aria-label="Important alerts"><DashboardCardHead icon={Bell} eyebrow="A LITTLE HEADS UP" title="Important alerts" description={`${unreadCount} unread · on this device`} action="View alerts" onAction={() => openModal('alerts')}/>{visibleAlerts.length ? <ul className="dashboard-top-list">{visibleAlerts.slice(0, 3).map(alert => <li key={alert.id}><strong>{alert.title}</strong><span>{alertStates[alert.id] === 'read' ? 'Read' : 'New'}</span></li>)}</ul> : <p className="inventory-hint">No alerts to review right now.</p>}</section></div>
          <div className="demo-banner"><span className="demo-banner-icon"><Sparkles size={18}/></span><span><strong>You're exploring in demo mode</strong><small>Everything here is sample data, stored only on this device.</small></span><button onClick={() => go('more')}>Learn more <ArrowRight size={15}/></button></div>
        </>}
        {tab === 'products' && <>
          <div className="page-heading inventory-page-heading"><div><div className="eyebrow">YOUR LITTLE INVENTORY</div><h1>Products <span className="heading-count">{store.products.length}</span></h1><p>Everything in your shop, beautifully in order.</p></div><div className="product-actions"><button className="secondary-button" onClick={() => openModal('categories')}>Categories</button><button className="secondary-button" onClick={() => openModal('productCsv')}>Import / export</button><button className="primary-button" onClick={() => openProductForm()}><Plus size={18}/> Add product</button></div></div>
          <div className="inventory-overview" aria-label="Inventory overview"><div className="inventory-overview-copy"><span className="overview-icon"><Package size={20}/></span><span><strong>Your catalogue at a glance</strong><small>A little more organized, every day.</small></span></div><div className="inventory-metrics"><div><strong>{store.products.length}</strong><span>Products</span></div><div><strong>{lowStock.length}</strong><span>Low stock items</span></div><div><strong>{store.products.filter(p => p.active === false).length}</strong><span>Inactive products</span></div></div></div>
          <BarcodeLookup id="inventory-code" title="Find inventory by barcode" description="Find a product or variation in your catalogue." value={inventoryBarcode} onChange={value => { setInventoryBarcode(value); setInventoryUnknown(''); }} onSubmit={e => { e.preventDefault(); openInventoryBarcode(inventoryBarcode); }} submitLabel="Open product by code" cameraLabel="Scan inventory with camera" onCamera={Capacitor.getPlatform() === 'web' ? () => openModal('camera') : undefined}>{inventoryUnknown && <button className="barcode-create" type="button" onClick={() => openProductForm(inventoryUnknown)}>Register product with this code <ArrowRight size={15}/></button>}</BarcodeLookup>
          {notice && <div className="notice" role="status">{notice}</div>}
          <section className="panel product-list" aria-label="Product catalogue"><div className="catalogue-heading"><div><div className="eyebrow">YOUR COLLECTION</div><h2>All products</h2><p>Find and manage everything in one place.</p></div><span className="catalogue-count">{filteredProducts.length} {filteredProducts.length === 1 ? 'product' : 'products'}</span></div>
          <div className="list-toolbar"><ProductSearch value={productSearch} onChange={setProductSearch} placeholder="Search name, SKU or barcode" label="Search products"/><CategoryFilters categories={categories} selected={category} onSelect={setCategory} label="Product categories"/></div>
          <div className="catalogue-quick-filters" role="group" aria-label="Stock filters"><span>SHOW</span>{([['all', 'All products'], ['instock', 'In stock'], ['low', 'Low stock'], ['out', 'Out of stock'], ['inactive', 'Inactive']] as const).map(([value, label]) => <button type="button" key={value} className={`filter-chip ${stockFilter === value ? 'active' : ''}`} aria-pressed={stockFilter === value} onClick={() => setStockFilter(value)}>{label}</button>)}</div>
          <div className="list-header" aria-hidden="true"><span>PRODUCT</span><span>PRICE</span><span>IN STOCK</span><span></span></div>{filteredProducts.length ? filteredProducts.map(p => <div className="product-row" key={p.id}><ProductIcon product={p} size="large"/><span className="product-name"><strong>{p.name}</strong><small>{p.active === false ? 'Inactive · ' : ''}{p.category}{p.variants !== undefined ? ` · ${p.variants.length} variations` : ''}</small>{p.active !== false && (availableStock(p) === 0 ? <small className="catalogue-stock-status">Out of stock</small> : isLowStock(p) ? <small className="catalogue-stock-status">Low stock{p.variants !== undefined ? ' · some variations' : ''}</small> : null)}</span><span className="product-price">{p.variants !== undefined ? 'From ' : ''}{formatMoney(displayedPrice(p))}</span><span className={`product-stock ${isLowStock(p) ? 'low' : ''}`}>{availableStock(p)} <span>in stock</span></span><button className="edit-product" aria-label={`Manage ${p.name}`} onClick={() => { setSelectedProductId(p.id); setInventoryVariant(undefined); setInventoryStock(false); openModal('inventory'); }}>Manage <ChevronRight size={14}/></button></div>) : <div className="empty-state workspace-empty"><span><Search size={22}/></span><h3>No products found</h3><p>{store.products.length ? 'Try a different search or reset your filters.' : 'Add your first product to start building your catalogue.'}</p>{store.products.length ? <button type="button" className="dashboard-empty-action" onClick={() => { setProductSearch(''); setCategory('All'); setStockFilter('all'); }}>Clear filters <ArrowRight size={15}/></button> : <button type="button" className="dashboard-empty-action" onClick={() => openProductForm()}>Create your first item <ArrowRight size={15}/></button>}</div>}</section>
        </>}
        {tab === 'pos' && <><div className="page-heading"><div><div className="eyebrow">LET'S MAKE A SALE</div><h1>Point of sale<span className="heading-sparkle"> ✳</span></h1><p>A good day starts with a simple sale.</p></div><span className="pos-tip"><span className="green-dot"/> Demo · stored on this device</span></div><div className="pos-layout"><div><div className="pos-shortcuts"><button className="secondary-button" onClick={() => openModal('manualBill')}>Quick bill</button></div><div className="sell-search-area"><ProductSearch value={search} onChange={setSearch} placeholder="Search name, SKU or barcode" label="Search products to sell"/><a className="browse-link" href="#sell-products">{search ? `${posProducts.length} ${posProducts.length === 1 ? 'result' : 'results'}` : 'Browse items'} <ArrowDownRight size={15}/></a></div><BarcodeLookup id="barcode-lookup" title="Barcode lookup" description="Scan or enter a code to add an item to your basket." value={barcodeInput} onChange={value => { setBarcodeInput(value); setUnknownBarcode(''); }} onSubmit={submitBarcode} submitLabel="Add by barcode" cameraLabel="Scan with camera" onCamera={Capacitor.getPlatform() === 'web' ? () => openModal('camera') : undefined}>{unknownBarcode && <button className="barcode-create" type="button" onClick={() => { setQuickAddBarcode(unknownBarcode); openModal('quickAdd'); }}>Create product with this code <ArrowRight size={15}/></button>}</BarcodeLookup><section id="quick-sale-favourites" className="quick-favourites" aria-label="Quick sale favourites"><div className="quick-favourites-head"><div><span className="eyebrow">QUICK ACCESS</span><strong>Quick favourites</strong><small>Your go-to products, one tap away</small></div><button className="text-link" type="button" onClick={() => openModal('favourites')}>Manage favourites <ChevronRight size={15}/></button></div>{favouriteProducts.length ? <div className="quick-favourites-grid">{favouriteProducts.map(p => <SellProduct key={p.id} product={p} favourite onAdd={() => addToCart(p)}/>)}</div> : <p className="inventory-hint">Pin your most-used products for faster checkout.</p>}</section><div className="sell-add-row"><span>Can’t find an item?</span><button type="button" className="text-link" onClick={() => { setQuickAddBarcode(''); openModal('quickAdd'); }}><PackagePlus size={16}/> Quick add product</button></div><div id="sell-products" className="pos-section-title"><div><span className="eyebrow">YOUR CATALOGUE</span><strong>Pick your products</strong><small>Tap an item to add it to the sale</small></div><span>{posProducts.length} {posProducts.length === 1 ? 'ITEM' : 'ITEMS'}</span></div><CategoryFilters categories={sellCategories} selected={selectedSellCategory} onSelect={setSellCategory} label="Sale product categories"/>{notice && <div className="notice" role="status">{notice}</div>}<div className="pos-products">{posProducts.map(p => <SellProduct key={p.id} product={p} onAdd={() => addToCart(p)}/>)}</div>{!posProducts.length && <div className="empty-state workspace-empty"><span><Search size={22}/></span><h3>No products found</h3><p>{store.products.some(p => p.active !== false) ? 'Try a different search or category.' : 'Add a product with stock to start a sale.'}</p>{(search || selectedSellCategory !== 'All') && <button type="button" className="dashboard-empty-action" onClick={() => { setSearch(''); setSellCategory('All'); }}>Clear filters <ArrowRight size={15}/></button>}</div>}</div><section ref={basketRef} tabIndex={-1} className="panel cart-panel" aria-label="Current basket"><div className="cart-heading"><div><div className="eyebrow">THE CURRENT SALE</div><h2>Your basket <span>{cartCount}</span></h2></div><span className="cart-icon"><ShoppingBag size={21}/></span></div>{cart.length ? <div className="cart-items">{cart.map(line => { let selected; try { selected = resolveLine(store, line); } catch { return null; } const p = selected.product; return <div className="cart-row" key={`${p.id}-${line.variantId ?? 'base'}`}><ProductIcon product={p}/><div className="cart-item-name"><strong>{p.name}</strong><small>{selected.variant ? `${selected.variant.name} · ` : ''}{formatMoney(selected.price)} each</small><div className="stepper"><button aria-label={`Remove one ${selected.name}`} onClick={() => changeQuantity(p.id, line.variantId, -1)}><Minus size={13}/></button><span>{line.quantity}</span><button aria-label={`Add one ${selected.name}`} onClick={() => changeQuantity(p.id, line.variantId, 1)} disabled={line.quantity >= selected.stock}><Plus size={13}/></button><button className="quantity-five" aria-label={`Add five ${selected.name}`} onClick={() => changeQuantity(p.id, line.variantId, 5)} disabled={line.quantity + 5 > selected.stock}>+5</button></div><button type="button" className="text-link cart-remove" onClick={() => setCart(lines => lines.filter(item => item.productId !== p.id || item.variantId !== line.variantId))}>Remove {selected.name}</button></div><strong className="line-price">{formatMoney(selected.price * line.quantity)}</strong></div>; })}</div> : <div className="empty-cart"><span><ShoppingBag size={25}/></span><strong>Your basket is empty</strong><p>Choose a product to get started.</p></div>}<div className="cart-summary">{activeHeldId && <p className="cart-held-note">Resumed sale: changes are not saved until you hold again or complete it. <button type="button" className="text-link" onClick={closeResumedBasket}>Close resumed basket</button></p>}<div className="cart-hold-actions"><button className="secondary-button" disabled={!cart.length} onClick={() => { setHoldLabel((store.heldSales ?? []).find(item => item.id === activeHeldId)?.label ?? ''); openModal('hold'); }}>Hold sale</button><button className="secondary-button" onClick={() => openModal('held')}>Held sales ({(store.heldSales ?? []).length})</button></div><div><span>Subtotal</span><strong>{formatMoney(cartTotal)}</strong></div><div><span>Discounts</span><small>Discounts &amp; customer at payment</small></div><div className="cart-total"><span>Total</span><strong>{formatMoney(cartTotal)}</strong></div><button className="primary-button full" disabled={!cart.length} onClick={() => openModal('checkout')}>Continue to payment <ArrowRight size={17}/></button><p className="cart-footnote">Stock is not reserved; availability is rechecked at checkout. Demo data stays on this device.</p></div></section></div></>}
        {tab === 'more' && <><div className="page-heading"><div><div className="eyebrow">A LITTLE MORE FOR YOU</div><h1>Your workspace<span className="heading-sparkle"> ✳</span></h1><p>Everything else, right where you need it.</p></div></div><div className="more-grid"><section className="panel more-panel"><SectionHead eyebrow="YOUR SHOP" title="Make it yours"/><button className="menu-row" onClick={() => openModal('settings')}><span className="menu-icon peach"><StoreIcon size={19}/></span><span><strong>Shop settings</strong><small>Business name and category</small></span><ChevronRight size={18}/></button><button className="menu-row" onClick={() => openModal('history')}><span className="menu-icon lavender"><ReceiptText size={19}/></span><span><strong>Sales history</strong><small>See your completed demo sales</small></span><ChevronRight size={18}/></button><button className="menu-row" onClick={() => openModal('account')}><span className="menu-icon blue"><LockKeyhole size={19}/></span><span><strong>Google account</strong><small>Sign-in prototype · no device sync</small></span><ChevronRight size={18}/></button><button className="menu-row" onClick={() => openModal('backup')}><span className="menu-icon sage"><Package size={19}/></span><span><strong>Demo backup</strong><small>Local backup / restore · no Drive sync</small></span><ChevronRight size={18}/></button><button className="menu-row" onClick={() => openModal('reset')}><span className="menu-icon butter"><RotateCcw size={19}/></span><span><strong>Reset demo data</strong><small>Start fresh with sample products</small></span><ChevronRight size={18}/></button></section><section className="panel more-panel"><SectionHead eyebrow="THE JOURNEY AHEAD" title="Made to grow with you"/><p className="more-intro">This is the beginning of Universal POS. We're building a simple, offline-first home for your business.</p><button className="menu-row" onClick={() => openModal('printerSettings')}><span className="menu-icon butter"><Printer size={19}/></span><span><strong>Printing &amp; receipts</strong><small>Layout and browser test print</small></span><ChevronRight size={18}/></button><button className="menu-row" onClick={() => openModal('report')}><span className="menu-icon sage"><BarChart3 size={19}/></span><span><strong>Sales summary</strong><small>Sales and payment breakdown</small></span><ChevronRight size={18}/></button><button className="menu-row" onClick={() => openModal('customers')}><span className="menu-icon rose"><UsersRound size={19}/></span><span><strong>Customers</strong><small>Fictional demo contacts on this device</small></span><ChevronRight size={18}/></button><button className="menu-row" onClick={() => openModal('plans')}><span className="menu-icon peach"><Sparkles size={19}/></span><span><strong>Plan ideas</strong><small>Preview only · no billing or subscriptions</small></span><ChevronRight size={18}/></button><button className="menu-row" onClick={() => { setExpenseStartNew(false); openModal('expenses'); }}><span className="menu-icon rose"><Wallet size={19}/></span><span><strong>Expenses</strong><small>Fictional demo expenses on this device</small></span><ChevronRight size={18}/></button><button className="menu-row" onClick={() => openModal('register')}><span className="menu-icon butter"><Wallet size={19}/></span><span><strong>Cash register</strong><small>Automatic links and manual reconciliation</small></span><ChevronRight size={18}/></button><button className="menu-row" onClick={() => openModal('stockCounts')}><span className="menu-icon lavender"><Package size={19}/></span><span><strong>Stock counts</strong><small>Reconcile selected demo inventory</small></span><ChevronRight size={18}/></button><button className="menu-row" onClick={() => openModal('suppliers')}><span className="menu-icon sage"><Package size={19}/></span><span><strong>Suppliers &amp; purchases</strong><small>Fictional suppliers and stock receipts</small></span><ChevronRight size={18}/></button><div className="coming-row"><span className="menu-icon blue"><ScanLine size={19}/></span><span><strong>Labels &amp; camera</strong><small>Try labels and camera scanning in the web demo</small></span><span className="coming-pill">WEB DEMO</span></div></section></div><div className="demo-banner"><span className="demo-banner-icon"><CircleHelp size={18}/></span><span><strong>A safe place to explore</strong><small>This demo is stored locally. Cloud backup, accounts and real payments aren't connected yet.</small></span></div></>}
        <footer className="footer"><span>Made for the everyday hustle <span>✳</span></span><span>UNIVERSAL POS · EARLY PREVIEW</span></footer>
      </main>{tab === 'pos' && cart.length > 0 && !basketVisible && <button type="button" className="mobile-basket-shortcut" onClick={() => { basketRef.current?.focus({ preventScroll: true }); basketRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' }); }}><span className="mobile-basket-icon"><ShoppingBag size={18}/><b>{cartCount}</b></span><span><strong>View basket</strong><small>{cartCount} {cartCount === 1 ? 'item' : 'items'} · {formatMoney(cartTotal)} before discounts &amp; tax</small></span><ArrowRight size={18}/></button>}<nav className="bottom-nav" aria-label="Main navigation">{nav.map(({ id, label, icon: Icon }) => <React.Fragment key={id}>{id === 'pos' && <ScanAction placement="nav" onClick={startNavigationScan}/>}<button className={tab === id ? 'active' : ''} onClick={() => go(id)}><span className={id === 'pos' ? 'nav-sell' : ''}><Icon size={20}/>{id === 'pos' && cartCount > 0 && <i>{cartCount}</i>}</span><small>{label}</small></button></React.Fragment>)}</nav></div>
    {modal === 'quickActions' && <Modal title="Quick actions" subtitle="Get to your most-used demo tasks in a tap." onClose={() => setModal(null)}><div className="quick-action-list"><button onClick={() => { setModal(null); go('pos'); }}><ShoppingBag size={18}/><span><strong>New sale</strong><small>Open the current basket</small></span><ChevronRight size={17}/></button><button onClick={() => openModal('manualBill')}><ReceiptText size={18}/><span><strong>Quick bill</strong><small>Manual amount · no stock deduction</small></span><ChevronRight size={17}/></button><button onClick={openQuickSale}><Sparkles size={18}/><span><strong>Quick sale</strong><small>Open your favourite products</small></span><ChevronRight size={17}/></button><button onClick={() => openProductForm()}><PackagePlus size={18}/><span><strong>Add product</strong><small>Create a catalogue item</small></span><ChevronRight size={17}/></button><button onClick={() => openModal('adjustStock')}><Package size={18}/><span><strong>Stock adjustment</strong><small>Choose a product to adjust</small></span><ChevronRight size={17}/></button><button onClick={openExpense}><Wallet size={18}/><span><strong>Add expense</strong><small>Create a demo expense</small></span><ChevronRight size={17}/></button><button onClick={() => openModal('history')}><ReceiptText size={18}/><span><strong>View sales history</strong><small>Review completed sales</small></span><ChevronRight size={17}/></button></div></Modal>}
    {modal === 'adjustStock' && <Modal title="Stock adjustment" subtitle="Choose a product to manage its stock." onClose={() => setModal(null)}><div className="quick-action-list">{store.products.length ? store.products.map(product => <button key={product.id} onClick={() => { setSelectedProductId(product.id); setInventoryVariant(undefined); setInventoryStock(true); openModal('inventory'); }}><Package size={18}/><span><strong>{product.name}</strong><small>{availableStock(product)} available{product.active === false ? ' · Inactive' : ''}</small></span><ChevronRight size={17}/></button>) : <p className="inventory-hint">Add a product before adjusting stock.</p>}</div></Modal>}
    {modal === 'alerts' && <Modal title="Notifications & alerts" subtitle="Local reminders on this device; not background notifications." onClose={() => setModal(null)}><p className="inventory-hint">Printer connection status is not available in this browser-print demo. Read and dismissed states stay on this device and aren't included in backups.</p><div className="alert-list">{visibleAlerts.length ? visibleAlerts.map(alert => <article key={alert.id} className="alert-item"><div><strong>{alert.title}</strong><small>{alert.detail}</small><small>{alertStates[alert.id] === 'read' ? 'Read' : 'Unread'}</small></div><div className="alert-actions"><button onClick={alert.open}>{alert.action}</button>{alertStates[alert.id] !== 'read' && <button onClick={() => updateAlert(alert.id, 'read')} aria-label={`Mark ${alert.title} as read`}>Mark read</button>}<button onClick={() => updateAlert(alert.id, 'dismissed')} aria-label={`Dismiss ${alert.title}`}>Dismiss</button></div></article>) : <p className="inventory-hint">No alerts to review right now.</p>}</div></Modal>}
    {modal === 'categories' && <Modal title="Categories" subtitle="Organise your demo catalogue." onClose={() => { if (!categoriesBusy) setModal(null); }}><Categories store={store} save={save} onBusyChange={setCategoriesBusy} onChanged={() => setCategory('All')}/></Modal>}
    {modal === 'product' && <Modal title="Add a product" subtitle="Start with the essentials. You can keep it simple." onClose={() => { if (!productImageBusy) setModal(null); }}><form className="form" onSubmit={submitProduct}><label>Product name<input autoFocus required maxLength={100} placeholder="e.g. Everyday cotton tee" value={form.name} onChange={e => setForm({...form, name: e.target.value})}/></label><ProductImageInput value={form.image} onChange={image => setForm(current => ({ ...current, image }))} onBusyChange={setProductImageBusy}/><label>Category<input list="product-category-list" maxLength={50} placeholder="e.g. Clothing" value={form.category} onChange={e => setForm({...form, category: e.target.value})}/></label><datalist id="product-category-list">{categoryOptions.map(item => <option key={item.name} value={item.name}/>)}</datalist><div className="form-grid"><label>Selling price (Rs.)<input required type="number" min="0.01" step="0.01" placeholder="0.00" value={form.price} onChange={e => setForm({...form, price: e.target.value})}/></label><label>Cost price (Rs.) <small>Optional · defaults to 0</small><input type="number" min="0" step="0.01" placeholder="0.00" value={form.cost} onChange={e => setForm({...form, cost: e.target.value})}/></label></div><label className="variant-toggle"><input type="checkbox" checked={hasVariants} onChange={e => setHasVariants(e.target.checked)}/><span><strong>This product has variations</strong><small>For example, different sizes or colours</small></span></label>{hasVariants ? <p className="inventory-hint">Add each variation and its stock after creating the product.</p> : <label>Opening stock <small>Optional · defaults to 0</small><input aria-label="Opening stock" type="number" min="0" step="1" placeholder="0" value={form.stock} onChange={e => setForm({...form, stock: e.target.value})}/></label>}{!hasVariants && <><div className="form-grid"><label>SKU <small>Optional</small><input maxLength={50} value={form.sku} onChange={e => setForm({...form, sku: e.target.value})}/></label><label>Barcode <small>Optional</small><input maxLength={80} value={form.barcode} onChange={e => setForm({...form, barcode: e.target.value})}/></label></div><button type="button" className="secondary-button" onClick={() => { try { setForm({ ...form, barcode: generateInternalCode(store) }); } catch (e) { setError(e instanceof Error ? e.message : 'Could not generate code.'); } }}>Generate internal code</button><p className="inventory-hint">Internal codes are not GS1 retail barcodes. Save the product to assign it.</p></>}<label>Minimum stock alert level <small>Optional · default 5</small><input type="number" min="0" max="1000000" step="1" value={form.lowStockThreshold} onChange={e => setForm({ ...form, lowStockThreshold: e.target.value })}/></label><label>Description <small>Optional</small><textarea maxLength={500} value={form.description} onChange={e => setForm({ ...form, description: e.target.value })}/></label><ProductAttributes businessType={store.businessType} value={attributes} onChange={setAttributes}/>{error && <p className="form-error" role="alert">{error}</p>}<button className="primary-button full" type="submit" disabled={productImageBusy}>Save product · Add to products <ArrowRight size={17}/></button></form></Modal>}
    {modal === 'hold' && <Modal title="Hold this sale" subtitle="Save this basket locally and start another." onClose={() => { if (!holdBusy) setModal(null); }}><form className="form" onSubmit={submitHold}><p className="inventory-hint">Holding does not reserve stock or lock prices. Customer, tax, discounts and payments aren't saved. The basket is cleared only after the hold succeeds.</p><label>Sale label <small>Optional</small><input maxLength={80} autoFocus value={holdLabel} disabled={holdBusy} placeholder="e.g. Customer at counter" onChange={e => setHoldLabel(e.target.value)}/></label>{error && <p className="form-error" role="alert">{error}</p>}<button className="primary-button full" type="submit" disabled={holdBusy}>{activeHeldId ? 'Update held sale' : 'Save held sale'}</button></form></Modal>}
    {modal === 'held' && <Modal title="Held sales" subtitle="Your locally saved baskets." onClose={() => { if (!heldBusy) setModal(null); }}><HeldSales store={store} cartIsEmpty={cart.length === 0} activeHeldId={activeHeldId} save={save} saveError={error} onBusyChange={setHeldBusy} onResume={(items, id) => { setCart(items); setActiveHeldId(id); setModal(null); setNotice('Sale resumed using current prices. Stock will be checked again at checkout.'); }}/></Modal>}
    {modal === 'camera'  && <Modal title="Scan a code" subtitle={tab === 'products' ? 'Scan to open a product or variation. Camera processing stays on this device.' : 'Scan to add an item to your basket. Camera processing stays on this device.'} onClose={() => setModal(null)}><React.Suspense fallback={<p role="status">Opening scanner…</p>}><CameraScanner onScan={value => { setModal(null); if (tab === 'products') openInventoryBarcode(value); else useBarcode(value); }}/></React.Suspense><button className="scan-manual-button" type="button" onClick={enterCodeManually}>Enter code manually <ArrowRight size={15}/></button></Modal>}
    {modal === 'productCsv' && <Modal title="Product import / export" subtitle="Move demo products using a CSV spreadsheet." onClose={() => setModal(null)}><ProductCsvPanel store={store} save={save} saveError={error}/></Modal>}
    {modal === 'inventory' && selectedProduct && <Modal title="Manage product" subtitle="Your details, stock and history in one place." onClose={() => { if (!deleteBusy) setModal(null); }}><InventoryDetails key={selectedProduct.id} initialVariantId={inventoryVariant} initialStock={inventoryStock} store={store} product={selectedProduct} cart={cart} save={save} saveError={error} onDeleteBusy={setDeleteBusy} onDuplicated={id => { setSelectedProductId(id); setInventoryVariant(undefined); setInventoryStock(false); setNotice('Product duplicated with zero stock and no codes.'); }} onDeleted={() => { setModal(null); setSelectedProductId(null); setNotice('Unused product deleted.'); }}/></Modal>}
    {modal === 'chooseVariant' && selectedProduct && <Modal title="Choose a variation" subtitle={selectedProduct.name} onClose={() => setModal(null)}><div className="variant-choices">{selectedProduct.variants?.length ? selectedProduct.variants.map(v => <button key={v.id} disabled={v.stock === 0 || v.active === false} onClick={() => { addToCart(selectedProduct, v.id); setModal(null); }}><span><strong>{v.name}</strong><small>{v.active === false ? 'Inactive · ' : ''}{v.stock} in stock</small></span><b>{formatMoney(v.price)}</b><Plus size={17}/></button>) : <p className="inventory-hint">This product has no variations yet. Add one from Products.</p>}</div></Modal>}
    {modal === 'manualBill' && <Modal title="Quick bill" subtitle="A separate manual sale, without product-level stock." onClose={() => { if (!checkoutBusy) setModal(null); }}><QuickBill store={store} busy={checkoutBusy} error={error} cartHasItems={cart.length > 0} onComplete={finishManualBill}/></Modal>}
    {modal === 'checkout' && <Modal title="Finish this sale" subtitle="Add discounts and record how the customer paid." onClose={() => { if (!checkoutBusy) setModal(null); }}><Checkout store={store} cart={cart} error={error} busy={checkoutBusy} onComplete={finishSale}/></Modal>}
    {modal === 'account' && <Modal title="Google account" subtitle="Separate from your guest demo." onClose={() => setModal(null)}><GoogleAccountPanel/></Modal>}
    {modal === 'backup' && <Modal title="Demo backup" subtitle="Make a local copy or restore a previous demo." onClose={() => setModal(null)}><DemoBackupPanel onDownloadStarted={backupStarted} store={store} saveError={error} checkRecovery={() => repository.hasRecovery(revision)} onUndoRecovery={undoRecovery} onRestore={async restored => { if (!await save(restored, true)) return false; clearBackupReminder(); setCart([]); setActiveHeldId(null); setCategory('All'); setProductSearch(''); setSearch(''); setModal(null); setNotice('Demo backup restored.'); return true; }}/></Modal>}
    {modal === 'plans' && <Modal title="Plan ideas" subtitle="A look at possible future plans, not an offer." onClose={() => setModal(null)}><PlanPreview/></Modal>}
    {modal === 'quickAdd' && <Modal title="Quick add product" subtitle="Save a simple product without leaving your sale." onClose={() => { if (!quickAddBusy) setModal(null); }}><QuickAddProduct store={store} save={save} saveError={error} initialBarcode={quickAddBarcode} onBusyChange={setQuickAddBusy} onAdded={product => { setUnknownBarcode(''); setBarcodeInput(''); setCart(lines => [...lines, { productId: product.id, quantity: 1 }]); setModal(null); setNotice(`${product.name} saved and added to the basket.`); }}/></Modal>}
    {modal === 'printerSettings' && <Modal title="Printing & receipts" subtitle="Set up a browser receipt layout." onClose={() => { if (!printerBusy) setModal(null); }}><PrinterSettingsPanel store={store} save={save} saveError={error} onBusyChange={setPrinterBusy}/></Modal>}
    {modal === 'favourites' && <Modal title="Manage favourites" subtitle="Choose and order your quick-sale products." onClose={() => { if (!favouritesBusy) setModal(null); }}><QuickSaleFavourites store={store} save={save} saveError={error} onBusyChange={setFavouritesBusy} onDone={() => { setModal(null); setNotice('Quick favourites saved.'); }}/></Modal>}
    {modal === 'stockCounts' && <Modal title="Demo stock counts" subtitle="Record and review local stock counts." onClose={() => { if (!stockCountBusy) setModal(null); }}><StockCounts store={store} save={save} saveError={error} onBusyChange={setStockCountBusy}/></Modal>}
    {modal === 'suppliers' && <Modal title="Demo suppliers & purchases" subtitle="Local supplier invoices and stock receipts." onClose={() => { if (!suppliersBusy) setModal(null); }}><Suppliers store={store} save={save} saveError={error} onBusyChange={setSuppliersBusy}/></Modal>}
    {modal === 'register' && <Modal title="Demo cash register" subtitle="Manual cash reconciliation on this device." onClose={() => { if (!registerBusy) setModal(null); }}><CashRegister store={store} save={save} saveError={error} onBusyChange={setRegisterBusy}/></Modal>}
    {modal === 'expenses' && <Modal title="Demo expenses" subtitle="Local expense records for exploring the demo." onClose={() => { if (!expensesBusy) setModal(null); }}><Expenses startNew={expenseStartNew} store={store} save={save} saveError={error} onBusyChange={setExpensesBusy}/></Modal>}
    {modal === 'customers' && <Modal title="Demo customers" subtitle="A local directory for exploring the demo." onClose={() => { if (!customersBusy) setModal(null); }}><Customers store={store} save={save} saveError={error} onBusyChange={setCustomersBusy}/></Modal>}
    {modal === 'report' && <Modal title="Sales summary" subtitle="A little insight into your demo shop." onClose={() => setModal(null)}><SalesReport sales={store.sales} refunds={store.refunds ?? []} expenses={store.expenses ?? []} creditPayments={store.creditPayments ?? []}/></Modal>}
    {modal === 'receipt' && receipt && <Modal title="Sale complete" subtitle="Sale details and local return record." onClose={() => { if (!receiptBusy) setModal(null); }}><SaleReceipt key={receipt.id} store={store} sale={receipt} save={save} saveError={error} onBusyChange={setReceiptBusy} onDone={() => setModal(null)}/></Modal>}
    {modal === 'history' && <Modal title="Sales history" subtitle="Your completed demo sales, all in one place." onClose={() => setModal(null)}>{store.sales.length ? <div className="history-list">{store.sales.map(s => <SaleActivityRow key={s.id} sale={s} store={store} onOpen={() => { setReceipt(s); openModal('receipt'); }}/>)}</div> : <div className="empty-state"><ReceiptText size={28}/><h3>No sales just yet</h3><p>Make a demo sale and it'll appear here.</p></div>}</Modal>}
    {modal === 'settings' && <Modal title="Shop settings" subtitle="Details and preferences for this local demo." onClose={() => { if (!settingsBusy) setModal(null); }}><ShopSettings store={store} save={save} saveError={error} onDone={() => setModal(null)} onBusyChange={setSettingsBusy}/></Modal>}
    {modal === 'reset' && <Modal title="Start fresh?" subtitle="This only affects your demo workspace on this device." onClose={() => setModal(null)}><p className="reset-copy">This will remove all demo products, sales, customers, suppliers, purchases, expenses, cash registers, stock counts, quick-sale favourites and held baskets you've added and restore the original sample products. A temporary local checkpoint allows recovery only until the next saved change; storage loss still destroys both copies. Download a separate backup first.</p>{error && <p className="form-error" role="alert">{error}</p>}<div className="modal-actions"><button className="secondary-button" onClick={() => setModal(null)}>Keep my demo</button><button className="primary-button" onClick={async () => { if (await save(createDemo(), true)) { clearBackupReminder(); setCart([]); setActiveHeldId(null); setModal(null); setNotice('Demo data reset.'); } }}>Reset demo</button></div></Modal>}
  </div>;
}

function AppLoader() {
  const [state, setState] = useState<{ record: DemoRecord | null; repository: ReturnType<typeof createDemoRepository> } | null>(null);
  const [failure, setFailure] = useState('');
  useEffect(() => {
    let active = true;
    try {
      const repository = createDemoRepository(window.indexedDB, window.localStorage);
      repository.load().then(record => { if (active) setState({ record, repository }); }).catch(() => { if (active) setFailure('We could not open or migrate your saved demo data. It has not been overwritten. Check browser storage settings and reload.'); });
    } catch { setFailure('Local storage is unavailable. Check browser settings and reload; existing data has not been overwritten.'); }
    return () => { active = false; };
  }, []);
  if (failure) return <main className="welcome-shell"><div className="welcome-wrap"><section className="welcome-form"><div className="eyebrow">LOCAL DEMO STORAGE</div><h1>We couldn't open your demo</h1><p role="alert">{failure}</p><button className="primary-button" onClick={() => window.location.reload()}>Try again</button></section></div></main>;
  if (!state) return <main className="storage-loading" role="status">Opening your demo workspace…</main>;
  return <App initial={state.record} repository={state.repository}/>;
}

createRoot(document.getElementById('root')!).render(<AppLoader/>);

// The packaged native shell has its own assets; only browsers install this cache.
if (import.meta.env.PROD && Capacitor.getPlatform() === 'web' && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => { void navigator.serviceWorker.register('/sw.js').catch(() => { /* The demo still works online without an offline cache. */ }); });
}
