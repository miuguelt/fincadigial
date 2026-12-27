import { MapPin, Users } from 'lucide-react';
import { Badge } from '@/shared/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/ui/table';
import { formatHistoryDate } from './types';

interface UserAnimalsTabProps {
  animals: any[];
}

export function UserAnimalsTab({ animals }: UserAnimalsTabProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Users className="w-5 h-5" aria-hidden="true" />
          Animales a Cargo
          <Badge variant="secondary">{animals.length}</Badge>
        </CardTitle>
      </CardHeader>
      <CardContent>
        {animals.length > 0 ? (
          <div className="w-full overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Registro</TableHead>
                  <TableHead>Raza</TableHead>
                  <TableHead>Especie</TableHead>
                  <TableHead>Sexo</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead>Fecha de Nacimiento</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {animals.map((animal) => (
                  <TableRow key={animal.idAnimal}>
                    <TableCell className="font-medium">{animal.record}</TableCell>
                    <TableCell>{animal.breed?.name || 'No especificada'}</TableCell>
                    <TableCell>{animal.breed?.species?.name || 'No especificada'}</TableCell>
                    <TableCell>{animal.gender}</TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          animal.status === 'Activo'
                            ? 'default'
                            : animal.status === 'Vendido'
                              ? 'secondary'
                              : 'destructive'
                        }
                      >
                        {animal.status}
                      </Badge>
                    </TableCell>
                    <TableCell>{formatHistoryDate(animal.birth_date)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        ) : (
          <div className="text-center py-8">
            <Users className="w-12 h-12 text-muted-foreground mx-auto mb-4" aria-hidden="true" />
            <p className="text-muted-foreground">
              No hay animales asignados a este usuario.
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

interface UserManagementTabProps {
  fields: any[];
}

export function UserManagementTab({ fields }: UserManagementTabProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <MapPin className="w-5 h-5" aria-hidden="true" />
          Gestión de Potreros y Pastoreo
          <Badge variant="secondary">{fields.length}</Badge>
        </CardTitle>
      </CardHeader>
      <CardContent>
        {fields.length > 0 ? (
          <div className="w-full overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Animal</TableHead>
                  <TableHead>Campo</TableHead>
                  <TableHead>Fecha de Inicio</TableHead>
                  <TableHead>Fecha de Fin</TableHead>
                  <TableHead>Duración</TableHead>
                  <TableHead>Estado</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {fields.map((field) => (
                  <TableRow key={field.id}>
                    <TableCell className="font-medium">{field.animal?.record}</TableCell>
                    <TableCell>{field.field?.name}</TableCell>
                    <TableCell>{formatHistoryDate(field.treatment_date)}</TableCell>
                    <TableCell>
                      {field.end_date ? formatHistoryDate(field.end_date) : 'Actual'}
                    </TableCell>
                    <TableCell>{field.duration || 'En curso'}</TableCell>
                    <TableCell>
                      <Badge variant={field.end_date ? 'secondary' : 'default'}>
                        {field.end_date ? 'Completado' : 'Activo'}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        ) : (
          <div className="text-center py-8">
            <MapPin className="w-12 h-12 text-muted-foreground mx-auto mb-4" aria-hidden="true" />
            <p className="text-muted-foreground">
              No hay registros de gestión de Potreros.
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
