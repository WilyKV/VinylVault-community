import { useAuth } from '@/shared/auth/AuthContext';
import { AdminPanel } from '@/modules/admin/pages/AdminPanel';

export default function AdminPanelWrapper() {
  const { user } = useAuth();

  if (!user?.isAdmin) {
    return null;
  }

  return <AdminPanel currentUserId={user.id} />;
}
