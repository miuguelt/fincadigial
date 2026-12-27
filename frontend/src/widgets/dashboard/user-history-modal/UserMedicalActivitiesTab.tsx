import { Activity, Stethoscope } from 'lucide-react';
import { Badge } from '@/shared/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import { formatHistoryDate } from './types';

interface UserMedicalActivitiesTabProps {
  diseases: any[];
  controls: any[];
}

export function UserMedicalActivitiesTab({
  diseases,
  controls,
}: UserMedicalActivitiesTabProps) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Stethoscope className="w-5 h-5" aria-hidden="true" />
            Diagnósticos de Enfermedades
            <Badge variant="secondary">{diseases.length}</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {diseases.length > 0 ? (
            <div className="space-y-3">
              {diseases.slice(0, 5).map((disease) => (
                <div key={disease.id} className="p-3 border rounded-lg">
                  <div className="flex justify-between items-start gap-2">
                    <div>
                      <p className="font-medium">{disease.disease?.name}</p>
                      <p className="text-sm text-muted-foreground">
                        Animal: {disease.animal?.record}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {formatHistoryDate(disease.diagnosis_date)}
                      </p>
                    </div>
                    <Badge variant={disease.status ? 'default' : 'secondary'}>
                      {disease.status ? 'Activo' : 'Inactivo'}
                    </Badge>
                  </div>
                </div>
              ))}
              {diseases.length > 5 && (
                <p className="text-sm text-muted-foreground text-center">
                  Y {diseases.length - 5} más...
                </p>
              )}
            </div>
          ) : (
            <p className="text-muted-foreground text-center py-4">
              No hay diagnósticos registrados.
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Activity className="w-5 h-5" aria-hidden="true" />
            Controles de Salud
            <Badge variant="secondary">{controls.length}</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {controls.length > 0 ? (
            <div className="space-y-3">
              {controls.slice(0, 5).map((control) => (
                <div key={control.id} className="p-3 border rounded-lg">
                  <div className="flex justify-between items-start gap-2">
                    <div>
                      <p className="font-medium">Control de Salud</p>
                      <p className="text-sm text-muted-foreground">
                        Animal: {control.animals?.record}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {formatHistoryDate(control.checkup_date)}
                      </p>
                    </div>
                    <Badge
                      variant={
                        control.healt_status === 'Exelente' ? 'default' : 'secondary'
                      }
                    >
                      {control.healt_status}
                    </Badge>
                  </div>
                </div>
              ))}
              {controls.length > 5 && (
                <p className="text-sm text-muted-foreground text-center">
                  Y {controls.length - 5} más...
                </p>
              )}
            </div>
          ) : (
            <p className="text-muted-foreground text-center py-4">
              No hay controles registrados.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
