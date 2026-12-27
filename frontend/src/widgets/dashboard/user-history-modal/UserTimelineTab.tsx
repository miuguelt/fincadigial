import {
  Activity,
  Clock,
  MapPin,
  Stethoscope,
  Syringe,
  Users,
} from 'lucide-react';
import { Badge } from '@/shared/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import { formatHistoryDate, type UserActivity, type UserActivityType } from './types';

interface UserTimelineTabProps {
  activities: UserActivity[];
}

function getActivityIcon(type: UserActivityType) {
  switch (type) {
    case 'animal_created':
      return <Users className="w-4 h-4" aria-hidden="true" />;
    case 'disease_treated':
      return <Stethoscope className="w-4 h-4" aria-hidden="true" />;
    case 'treatment_applied':
      return <Syringe className="w-4 h-4" aria-hidden="true" />;
    case 'field_management':
      return <MapPin className="w-4 h-4" aria-hidden="true" />;
    case 'control_performed':
    case 'genetic_improvement':
    default:
      return <Activity className="w-4 h-4" aria-hidden="true" />;
  }
}

function getActivityColorClass(type: UserActivityType): string {
  switch (type) {
    case 'disease_treated':
      return 'bg-destructive/10 text-destructive';
    case 'treatment_applied':
      return 'bg-success/10 text-success';
    case 'control_performed':
      return 'bg-purple-100 text-purple-600';
    case 'animal_created':
      return 'bg-info/10 text-info';
    case 'genetic_improvement':
      return 'bg-warning/10 text-warning';
    default:
      return 'bg-muted text-muted-foreground';
  }
}

export function UserTimelineTab({ activities }: UserTimelineTabProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Clock className="w-5 h-5" aria-hidden="true" />
          Línea de Tiempo de Actividades
          <Badge variant="secondary">{activities.length} actividades</Badge>
        </CardTitle>
      </CardHeader>
      <CardContent>
        {activities.length > 0 ? (
          <div className="space-y-4">
            {activities.map((activity) => (
              <div
                key={activity.id}
                className="flex items-start space-x-4 pb-4 border-b border-border/50 last:border-b-0"
              >
                <div className="flex-shrink-0">
                  <div
                    className={`w-10 h-10 rounded-full flex items-center justify-center ${getActivityColorClass(
                      activity.type
                    )}`}
                  >
                    {getActivityIcon(activity.type)}
                  </div>
                </div>
                <div className="flex-1 min-w-0 break-words">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <h4 className="text-sm font-medium text-foreground">
                      {activity.title}
                    </h4>
                    <div className="flex items-center space-x-2">
                      {activity.animalRecord && (
                        <Badge variant="outline" className="text-xs">
                          {activity.animalRecord}
                        </Badge>
                      )}
                      {activity.status && (
                        <Badge
                          variant={
                            activity.status === 'Activo' || activity.status === 'Aplicado'
                              ? 'default'
                              : activity.status === 'Completado'
                                ? 'secondary'
                                : 'destructive'
                          }
                          className="text-xs"
                        >
                          {activity.status}
                        </Badge>
                      )}
                      <span className="text-xs text-muted-foreground">
                        {formatHistoryDate(activity.date)}
                      </span>
                    </div>
                  </div>
                  <p className="text-sm text-muted-foreground mt-1">
                    {activity.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-8">
            <Clock className="w-12 h-12 text-muted-foreground mx-auto mb-4" aria-hidden="true" />
            <p className="text-muted-foreground">
              No se encontraron actividades que coincidan con los filtros.
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
