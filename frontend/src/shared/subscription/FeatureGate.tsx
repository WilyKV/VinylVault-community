import type { ReactNode } from 'react';
import { useSubscription } from '@/shared/subscription/SubscriptionContext';

interface FeatureGateProps {
  feature: string;
  children: ReactNode;
  fallback?: ReactNode;
}

export default function FeatureGate({ feature, children, fallback }: FeatureGateProps) {
  const { canAccess } = useSubscription();
  if (canAccess(feature)) return <>{children}</>;

  return <>{fallback ?? <p className="rounded-xl border border-slate-700 p-4 text-slate-300">Fonctionnalité indisponible.</p>}</>;
}
