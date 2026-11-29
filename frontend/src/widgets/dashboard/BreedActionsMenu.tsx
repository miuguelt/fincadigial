import React, { useState } from "react";
import { MoreVertical, PawPrint } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/shared/ui/dropdown-menu";
import { GenericModal } from "@/shared/ui/common/GenericModal";
import { BreedResponse } from "@/shared/api/generated/swaggerTypes";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { AnimalDetailModal } from "@/widgets/dashboard/animals/AnimalDetailModal";

// Importar servicios
import { animalsService } from "@/entities/animal/api/animal.service";

interface BreedActionsMenuProps {
  breed: BreedResponse;
}

export const BreedActionsMenu: React.FC<BreedActionsMenuProps> = ({
  breed,
}) => {
  const [showAnimalsModal, setShowAnimalsModal] = useState(false);
  const [selectedAnimalId, setSelectedAnimalId] = useState<number | null>(null);
  const [animals, setAnimals] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  const loadAnimals = async () => {
    setLoading(true);
    try {
      const result = await animalsService.getAnimals({ page: 1, limit: 1000 });
      const animalsData = Array.isArray(result) ? result : [];

      // Filtrar animales por breed_id
      const filteredAnimals = animalsData.filter(
        (animal: any) => animal.breed_id === breed.id,
      );
      setAnimals(filteredAnimals);
    } catch (err) {
      console.error("Error loading animals:", err);
      setAnimals([]);
    } finally {
      setLoading(false);
    }
  };

  const handleOpenAnimalsModal = () => {
    setShowAnimalsModal(true);
    loadAnimals();
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "Sano":
        return "bg-success/10 text-success";
      case "Enfermo":
        return "bg-destructive/10 text-destructive";
      case "En tratamiento":
        return "bg-warning/10 text-warning";
      case "En observación":
        return "bg-info/10 text-info";
      default:
        return "bg-muted text-foreground";
    }
  };

  const renderAnimalsList = () => {
    if (loading) {
      return (
        <div className="py-10 text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">Cargando animales...</p>
        </div>
      );
    }

    if (animals.length === 0) {
      return (
        <div className="py-10 text-center">
          <p className="text-muted-foreground">
            No hay animales registrados para esta raza
          </p>
        </div>
      );
    }

    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        {animals.map((animal, index) => (
          <div
            key={animal.id || index}
            onClick={() => animal.id && setSelectedAnimalId(animal.id)}
            className="border border-border rounded-xl p-4 bg-card hover:bg-accent/50 hover:border-primary/40 cursor-pointer transition-all shadow-sm group"
          >
            <div className="space-y-2 text-sm">
              <div className="flex justify-between items-center">
                <span className="font-medium text-foreground">Registro:</span>
                <span className="text-primary font-bold group-hover:underline">
                  {animal.record || "-"}
                </span>
              </div>

              {animal.name && (
                <div className="flex justify-between">
                  <span className="font-medium text-foreground">Nombre:</span>
                  <span className="text-muted-foreground">{animal.name}</span>
                </div>
              )}

              <div className="flex justify-between items-center">
                <span className="font-medium text-foreground">Estado:</span>
                <Badge className={`text-xs ${getStatusColor(animal.status)}`}>
                  {animal.status || "Sin estado"}
                </Badge>
              </div>

              <div className="flex justify-between">
                <span className="font-medium text-foreground">Sexo:</span>
                <span className="text-muted-foreground">
                  {animal.sex || animal.gender || "-"}
                </span>
              </div>

              <div className="flex justify-between">
                <span className="font-medium text-foreground">
                  Fecha de Nacimiento:
                </span>
                <span className="text-muted-foreground">
                  {animal.birth_date
                    ? new Date(animal.birth_date).toLocaleDateString("es-CO")
                    : "-"}
                </span>
              </div>

              {animal.weight && (
                <div className="flex justify-between">
                  <span className="font-medium text-foreground">Peso:</span>
                  <span className="text-muted-foreground">
                    {animal.weight} kg
                  </span>
                </div>
              )}

              {animal.notes && (
                <div>
                  <span className="font-medium text-foreground">Notas:</span>
                  <p className="text-muted-foreground mt-1">{animal.notes}</p>
                </div>
              )}

              <div className="flex justify-between">
                <span className="font-medium text-foreground">Creado:</span>
                <span className="text-muted-foreground">
                  {animal.created_at
                    ? new Date(animal.created_at).toLocaleDateString("es-CO")
                    : "-"}
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>
    );
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            className="icon-btn p-1.5 hover:bg-accent rounded-md transition-colors"
            onClick={(e) => e.stopPropagation()}
            title="Más acciones"
            aria-label="Más acciones"
          >
            <MoreVertical className="h-4 w-4" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          <DropdownMenuItem
            onClick={(e) => {
              e.stopPropagation();
              handleOpenAnimalsModal();
            }}
            className="cursor-pointer"
          >
            <PawPrint className="mr-2 h-4 w-4" />
            Ver Animales
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <GenericModal
        isOpen={showAnimalsModal}
        onOpenChange={setShowAnimalsModal}
        title={`Animales de la raza ${breed.name || "Raza"}`}
        description="Listado de animales registrados"
        size="2xl"
        enableBackdropBlur
        footer={
          <div className="flex justify-end px-5 sm:px-6 py-3 border-t border-border/60 bg-muted/25 rounded-b-2xl">
            <Button type="button" variant="outline" onClick={() => setShowAnimalsModal(false)}>
              Cerrar
            </Button>
          </div>
        }
        className="bg-card/95 backdrop-blur-md text-card-foreground border-border/50"
      >
        <div className="space-y-4">{renderAnimalsList()}</div>
      </GenericModal>

      {selectedAnimalId && (
        <AnimalDetailModal
          isOpen={Boolean(selectedAnimalId)}
          onOpenChange={(open) => {
            if (!open) setSelectedAnimalId(null);
          }}
          animalId={selectedAnimalId}
        />
      )}
    </>
  );
};
