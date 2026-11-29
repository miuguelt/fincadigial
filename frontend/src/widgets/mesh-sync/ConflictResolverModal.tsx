import { AlertTriangle, Check, Server, Smartphone } from "lucide-react";
import type React from "react";
import { useEffect, useState, useCallback } from "react";
import { useAuth } from "@/features/auth/model/useAuth";
import {
	type SyncConflict,
	SyncConflictsApi,
} from "@/shared/api/offline/SyncConflictsApi";
import { GenericModal } from "@/shared/ui/common/GenericModal";
import { Button } from "@/shared/ui/button";
import { Badge } from "@/shared/ui/badge";

export const ConflictResolverModal: React.FC<{ onClose: () => void }> = ({
	onClose,
}) => {
	const { user } = useAuth();
	const currentFincaId = user?.finca_id;
	const [conflicts, setConflicts] = useState<SyncConflict[]>([]);
	const [loading, setLoading] = useState(true);
	const [resolvingId, setResolvingId] = useState<number | null>(null);

	const loadConflicts = useCallback(async () => {
		if (!currentFincaId) return;
		setLoading(true);
		const data = await SyncConflictsApi.getActiveConflicts(currentFincaId);
		setConflicts(data);
		setLoading(false);
	}, [currentFincaId]);

	useEffect(() => {
		loadConflicts();
	}, [loadConflicts]);

	const handleResolve = async (
		conflictId: number,
		resolution: "server" | "local" | "reject",
	) => {
		if (!currentFincaId) return;
		setResolvingId(conflictId);

		// Si elige "server", rechazamos la operación entrante.
		// Si elige "local" (celular), aceptamos la operación entrante.
		// Si elige "reject", la rechazamos completamente.
		const apiResolution = resolution === "server" ? "reject" : "accept";

		const success = await SyncConflictsApi.resolveConflict(
			currentFincaId,
			conflictId,
			apiResolution,
		);
		if (success) {
			setConflicts((prev) => prev.filter((c) => c.id !== conflictId));
		}
		setResolvingId(null);
	};

	const renderPayloadDiff = (local: any, incoming: any) => {
		const keys = new Set([
			...Object.keys(local || {}),
			...Object.keys(incoming || {}),
		]);

		return (
			<div className="overflow-x-auto rounded-xl border border-border bg-muted/40 p-3 text-xs sm:text-sm font-mono">
				<table className="w-full min-w-[520px] text-left border-collapse">
					<thead>
						<tr className="text-muted-foreground text-xs border-b border-border">
							<th className="pb-2 pr-3 font-bold">Campo</th>
							<th className="pb-2 pr-3 font-bold text-blue-600 dark:text-blue-400">
								Servidor (Actual)
							</th>
							<th className="pb-2 font-bold text-emerald-600 dark:text-emerald-400">
								Celular (Entrante)
							</th>
						</tr>
					</thead>
					<tbody>
						{Array.from(keys).map((key) => {
							if (["updated_at", "created_at", "id", "finca_id"].includes(key))
								return null;

							const localVal = JSON.stringify(local?.[key] ?? "-");
							const incVal = JSON.stringify(incoming?.[key] ?? "-");
							const isDiff =
								localVal !== incVal && incoming?.[key] !== undefined;

							return (
								<tr
									key={key}
									className={`border-b border-border/50 last:border-0 ${
										isDiff ? "bg-amber-500/10" : ""
									}`}
								>
									<td className="py-1.5 pr-3 font-semibold text-foreground">
										{key}
									</td>
									<td
										className={`py-1.5 pr-3 break-anywhere ${
											isDiff
												? "text-rose-600 dark:text-rose-400 line-through"
												: "text-muted-foreground"
										}`}
									>
										{localVal}
									</td>
									<td
										className={`py-1.5 break-anywhere ${
											isDiff
												? "text-emerald-600 dark:text-emerald-400 font-bold"
												: "text-muted-foreground"
										}`}
									>
										{incVal}
									</td>
								</tr>
							);
						})}
					</tbody>
				</table>
			</div>
		);
	};

	return (
		<GenericModal
			isOpen={true}
			onOpenChange={(open) => {
				if (!open) onClose();
			}}
			size="5xl"
			themeColor="amber"
			icon={<AlertTriangle className="h-4 w-4 text-white" />}
			title="Resolución de Conflictos"
			subtitle="Dos dispositivos modificaron el mismo dato estando sin internet."
			description="Comparación de datos y resolución de conflictos de sincronización"
			headerExtra={
				conflicts.length > 0 ? (
					<Badge className="bg-white/20 text-white border border-white/25 font-bold text-xs">
						{conflicts.length} pendiente{conflicts.length === 1 ? "" : "s"}
					</Badge>
				) : undefined
			}
			footer={
				<div className="flex justify-end px-5 py-3.5 sm:px-6 bg-background">
					<Button
						type="button"
						variant="outline"
						onClick={onClose}
						aria-label="Cerrar resolución de conflictos"
						className="h-10 px-6 rounded-xl font-semibold"
					>
						Cerrar
					</Button>
				</div>
			}
		>
			{loading ? (
				<div className="flex justify-center py-12">
					<div className="animate-spin rounded-full h-8 w-8 border-b-2 border-amber-500" />
				</div>
			) : conflicts.length === 0 ? (
				<div className="text-center py-12 space-y-3">
					<div className="bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 w-16 h-16 rounded-full flex items-center justify-center mx-auto">
						<Check size={30} />
					</div>
					<h3 className="text-lg font-bold text-foreground">Todo en orden</h3>
					<p className="text-sm text-muted-foreground">
						No hay conflictos pendientes de sincronización.
					</p>
				</div>
			) : (
				<div className="flex flex-col gap-5">
					{conflicts.map((conflict) => (
						<div
							key={conflict.id}
							className="border border-border rounded-xl overflow-hidden shadow-xs bg-card"
						>
							<div className="bg-muted/40 p-4 border-b border-border flex flex-wrap justify-between items-center gap-2">
								<div>
									<span className="text-xs font-bold uppercase text-muted-foreground tracking-wider">
										Entidad: {conflict.entity_type}
									</span>
									<h4 className="font-bold text-foreground text-base sm:text-lg">
										ID: {conflict.entity_id || "Nuevo"}
									</h4>
								</div>
								<p className="text-xs text-muted-foreground">
									Detectado el{" "}
									{new Date(conflict.created_at).toLocaleString("es-CO")}
								</p>
							</div>

							<div className="p-4">
								{renderPayloadDiff(
									conflict.local_payload,
									conflict.incoming_payload,
								)}
							</div>

							<div className="p-4 bg-muted/30 border-t border-border flex flex-col sm:flex-row gap-3">
								<Button
									type="button"
									variant="outline"
									disabled={resolvingId === conflict.id}
									onClick={() => handleResolve(conflict.id, "server")}
									className="h-10 flex-1 gap-2 rounded-xl border-blue-500/40 text-blue-700 dark:text-blue-300 hover:bg-blue-500/10 font-semibold"
								>
									<Server size={16} />
									Mantener Dato del Servidor
								</Button>

								<Button
									type="button"
									disabled={resolvingId === conflict.id}
									onClick={() => handleResolve(conflict.id, "local")}
									className="h-10 flex-1 gap-2 rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 font-semibold"
								>
									<Smartphone size={16} />
									Aceptar Dato del Celular
									{resolvingId === conflict.id && (
										<span className="animate-spin rounded-full h-4 w-4 border-b-2 border-white ml-1" />
									)}
								</Button>
							</div>
						</div>
					))}
				</div>
			)}
		</GenericModal>
	);
};
