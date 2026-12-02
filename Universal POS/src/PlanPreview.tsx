import { Check, Lightbulb, ShieldAlert, Sparkles } from 'lucide-react';

const concepts = [
  { name: 'Starter', description: 'A simple starting point for a registered shop.', ideas: ['Single-business setup', 'Basic local reports'], tone: 'peach' },
  { name: 'Pro', description: 'An idea for shops that need more tools.', ideas: ['Broader inventory and reporting', 'Backup and synchronization'], tone: 'lavender' },
  { name: 'Business', description: 'A longer-term idea for growing teams.', ideas: ['Multiple branches and devices', 'Advanced staff permissions'], tone: 'sage' },
] as const;

export function PlanPreview() {
  return <div className="plans-preview">
    <div className="plans-intro"><span className="plans-intro-icon"><Sparkles size={20} aria-hidden="true"/></span><div><strong>Ideas for the journey ahead</strong><p>Explore the proposed plan concepts. Names, features and pricing are not finalized.</p></div></div>
    <div className="plans-notice"><ShieldAlert size={18} aria-hidden="true"/><p><strong>Preview only</strong> There are no paid plans, subscriptions, trials or payment services available. Nothing here changes your demo or enables future features.</p></div>
    <section className="plan-card plan-guest" aria-labelledby="plan-guest-title"><div className="plan-card-head"><div><span className="plan-kicker">WHAT YOU CAN TRY NOW</span><h3 id="plan-guest-title">Guest demo</h3></div><span className="plan-tag">LOCAL DEMO</span></div><p>Explore sample products, demo sales and receipts on this device.</p><ul><li><Check size={14} aria-hidden="true"/> No registered business account</li><li><Check size={14} aria-hidden="true"/> Fictional data only; local storage and backups are unencrypted</li></ul></section>
    <div className="plans-heading"><Lightbulb size={16} aria-hidden="true"/><h3>Possible future plans</h3></div>
    <p className="plans-caption">These are ideas, not available services. Some features listed below have not been built.</p>
    <div className="plans-list">{concepts.map(plan => <section className={`plan-card plan-${plan.tone}`} aria-labelledby={`plan-${plan.name}-title`} key={plan.name}><div className="plan-card-head"><h3 id={`plan-${plan.name}-title`}>{plan.name}</h3><span className="plan-tag">PROPOSED</span></div><p>{plan.description}</p><ul>{plan.ideas.map(idea => <li key={idea}><span className="plan-bullet" aria-hidden="true"/>{idea}</li>)}</ul></section>)}</div>
    <p className="plans-footer">No subscription prices or plan limits have been decided. A future subscription must not delete your records when it expires; access and recovery rules still need to be designed.</p>
  </div>;
}
