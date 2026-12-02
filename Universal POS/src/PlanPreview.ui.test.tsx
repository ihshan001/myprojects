import { afterEach, expect, test } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import { PlanPreview } from './PlanPreview';

afterEach(cleanup);
test('plan preview makes proposed offerings and unavailable billing clear', () => {
  const { container } = render(<PlanPreview/>);
  expect(screen.getByText(/no paid plans, subscriptions, trials or payment services available/i)).toBeTruthy();
  expect(screen.getByText(/Names, features and pricing are not finalized/)).toBeTruthy();
  expect(screen.getByText(/local storage and backups are unencrypted/)).toBeTruthy();
  for (const name of ['Starter', 'Pro', 'Business']) {
    const section = screen.getByRole('region', { name });
    expect(within(section).getByText('PROPOSED')).toBeTruthy();
  }
  expect(container.querySelectorAll('button, input, select, a')).toHaveLength(0);
});
