import { IdCard, Mail } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import type { UserHistoryModalProps, UserHistoryStats } from './types';

interface UserStatsCardsProps {
  user: UserHistoryModalProps['user'];
  stats: UserHistoryStats;
}

export function UserStatsCards({ user, stats }: UserStatsCardsProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4 mb-6">
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-1">
            <IdCard className="w-4 h-4" aria-hidden="true" />
            Identificación
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-lg font-semibold">{user.identification}</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-1">
            <Mail className="w-4 h-4" aria-hidden="true" />
            Correo electrónico
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm break-words">{user.email}</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium text-muted-foreground">
            Total Actividades
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-2xl font-bold text-info">{stats.totalActivities}</p>
          <p className="text-xs text-muted-foreground">
            {stats.recentActivities} últimos 30 días
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium text-muted-foreground">
            Animales
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-2xl font-bold text-success">{stats.animalsManaged}</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium text-muted-foreground">
            Controles
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-2xl font-bold text-purple-600">
            {stats.controlsPerformed}
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium text-muted-foreground">
            Tratamientos
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-2xl font-bold text-orange-600">
            {stats.treatmentsApplied}
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
