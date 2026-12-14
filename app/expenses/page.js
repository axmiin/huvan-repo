'use client';
import { useState } from 'react';
import EntryPage from '../../components/EntryPage';
import { useT } from '../../lib/i18n';

export default function Page() {
  const t = useT();
  const [open, setOpen] = useState(false);
  return (
    <EntryPage
      table="expenses"
      title="Expenses"
      noun="expense"
      showBankBalance

      cats={['Ingredients', 'Wages', 'Rent', 'Utilities', 'Supplies', 'Transport']}
      open={open}
      onClose={() => setOpen(false)}
      renderActions={() => (
        <button type="button" onClick={() => setOpen(true)}>{t('Add Expense')}</button>
      )}
    />
  );
}
