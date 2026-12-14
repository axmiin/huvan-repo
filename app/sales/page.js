'use client';
import { useState } from 'react';
import EntryPage from '../../components/EntryPage';
import { useT } from '../../lib/i18n';

export default function Page() {
  const t = useT();
  const [open, setOpen] = useState(false);
  return (
    <EntryPage
      table="sales"
      title="Sales & Revenue"
      noun="sale"
      showBankBalance
      
      cats={['Daily sales', 'Catering', 'Invoice payment', 'Other income']}
      open={open}
      onClose={() => setOpen(false)}
      renderActions={() => (
        <button type="button" onClick={() => setOpen(true)}>{t('Add Revenue')}</button>
      )}
    />
  );
}
