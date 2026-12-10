import type { Metadata } from 'next';
import { DonorShell } from '@/components/donor/DonorShell';
import { ContributeClient } from './ContributeClient';

// kiranam.online/contribute — where people set their monthly amount, pay for
// the month and set up autopay. The iPhone app links here (Profile → Set
// monthly contribution, Home → Contribute on our website) because the iOS app
// takes no payments itself (App Store Guideline 3.2.2(iv)).

export const metadata: Metadata = {
  title: 'Monthly contribution — Karunya Kiranam',
  description: 'Set your monthly contribution to Karunya Kiranam, pay for this month, or set up autopay.',
  robots: { index: false },
};

export default function ContributePage() {
  return (
    <DonorShell bottomBar>
      <ContributeClient />
    </DonorShell>
  );
}
