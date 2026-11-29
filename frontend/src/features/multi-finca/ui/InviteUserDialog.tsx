import React from "react";
import { GenericModal } from "@/shared/ui/common/GenericModal";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { Label } from "@/shared/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/select";
import { apiClient } from "@/shared/api/client";
import { useToast } from "@/app/providers/ToastContext";
import { Loader2, Mail, Shield } from "lucide-react";
import { Role } from "@/app/routes/routeConfig";

interface InviteUserDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  fincaId: number | null;
}

export const InviteUserDialog: React.FC<InviteUserDialogProps> = ({
  open,
  onOpenChange,
  fincaId,
}) => {
  const [email, setEmail] = React.useState("");
  const [role, setRole] = React.useState<Role>("Operario");
  const [loading, setLoading] = React.useState(false);
  const { showToast } = useToast();

  const handleInvite = async () => {
    if (!email || !fincaId) return;

    setLoading(true);
    try {
      await apiClient.post(`/api/v1/multi-finca/invite-user`, {
        email,
        finca_id: fincaId,
        role,
      });
      showToast(`Se ha enviado una invitación a ${email}`, "success");
      onOpenChange(false);
      setEmail("");
    } catch (error: any) {
      showToast(
        error.response?.data?.message || "No se pudo enviar la invitación",
        "error",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <GenericModal
      isOpen={open}
      onOpenChange={onOpenChange}
      title="Invitar Usuario a Finca"
      subtitle="Envía una invitación por correo electrónico para que un usuario se una a esta finca."
      description="Envía una invitación por correo electrónico para que un usuario se una a esta finca con un rol específico."
      icon={<Mail className="h-4 w-4 text-white" />}
      themeColor="blue"
      size="xl"
      footer={
        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 px-5 sm:px-6 py-3.5">
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={loading}
            className="min-h-[44px]"
          >
            Cancelar
          </Button>
          <Button
            onClick={handleInvite}
            disabled={loading || !email}
            className="min-h-[44px]"
          >
            {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Enviar Invitación
          </Button>
        </div>
      }
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="grid gap-2">
          <Label htmlFor="email">Correo Electrónico</Label>
          <Input
            id="email"
            type="email"
            placeholder="usuario@ejemplo.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={loading}
          />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="role">Rol en la Finca</Label>
          <Select
            value={role}
            onValueChange={(val) => setRole(val as Role)}
            disabled={loading}
          >
            <SelectTrigger id="role">
              <SelectValue placeholder="Seleccionar rol" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="Propietario">Propietario</SelectItem>
              <SelectItem value="Capataz">Capataz</SelectItem>
              <SelectItem value="Veterinario">Veterinario</SelectItem>
              <SelectItem value="Operario">Operario</SelectItem>
              <SelectItem value="Instructor">Instructor</SelectItem>
              <SelectItem value="Aprendiz">Aprendiz</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <p className="sm:col-span-2 text-[12px] text-muted-foreground flex items-center gap-1.5">
          <Shield className="h-3.5 w-3.5 shrink-0" />
          Los permisos están limitados según el rol seleccionado.
        </p>
      </div>
    </GenericModal>
  );
};
