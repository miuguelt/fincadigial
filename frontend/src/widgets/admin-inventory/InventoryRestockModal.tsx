/**
 * InventoryRestockModal
 *
 * Modal para registrar una ENTRADA de stock en un lote existente.
 * Crea un InventoryMovement tipo "Entrada" — NO modifica el lote directamente.
 * Esto preserva la trazabilidad completa de movimientos para estadísticas y auditoría.
 */

import { CheckCircle2, Plus, TrendingUp, TriangleAlert } from "lucide-react";
import { useState } from "react";
import { inventoryService } from "@/entities/inventory/api/inventory.service";
import type { InventoryLotResponse } from "@/shared/api/generated/swaggerTypes";
import { useToast } from "@/app/providers/ToastContext";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { GenericModal } from "@/shared/ui/common/GenericModal";
import { Input } from "@/shared/ui/input";
import { Label } from "@/shared/ui/label";
import { Textarea } from "@/shared/ui/textarea";
import { SuggestionChips } from "@/shared/ui/SuggestionChips";

interface InventoryRestockModalProps {
	lot: InventoryLotResponse | null;
	open: boolean;
	onClose: () => void;
	onSuccess?: () => void | Promise<void>;
}

const QUICK_INCREMENTS = [5, 10, 20, 50, 100];
const RESTOCK_FORM_ID = "inventory-restock-form";

export function InventoryRestockModal({
	lot,
	open,
	onClose,
	onSuccess,
}: InventoryRestockModalProps) {
	const { showToast } = useToast();
	const [quantity, setQuantity] = useState<string>("");
	const [notes, setNotes] = useState<string>("");
	const [saving, setSaving] = useState(false);

	const handleClose = () => {
		setQuantity("");
		setNotes("");
		onClose();
	};

	const handleQuickAdd = (amount: number) => {
		const currentVal = parseFloat(quantity) || 0;
		setQuantity(String(currentVal + amount));
	};

	if (!lot) return null;

	const qtyNum = parseInt(quantity, 10) || 0;
	const currentStock = Number(lot.current_quantity) || 0;
	const newStock = currentStock + qtyNum;

	const handleSubmit = async (e: React.FormEvent) => {
		e.preventDefault();
		const qty = parseFloat(quantity);
		if (isNaN(qty) || qty <= 0) {
			showToast("La cantidad a ingresar debe ser un número mayor a 0.", "error");
			return;
		}

		setSaving(true);
		try {
			await inventoryService.createMovement({
				lot_id: lot.id,
				movement_type: "Entrada",
				quantity: qty,
				reference_type: "restock_manual",
				notes: notes.trim() || undefined,
			});

			const productName = lot.product_name || `Lote ${lot.lot_number}`;
			showToast(
				`Se registraron +${qty} ${lot.unit} para ${productName}. Nuevo stock: ${currentStock + qty} ${lot.unit}.`,
				"success"
			);

			setQuantity("");
			setNotes("");
			await onSuccess?.();
			onClose();
		} catch (err: any) {
			const msg =
				err?.response?.data?.message ||
				err?.message ||
				"No se pudo registrar la entrada de stock. Intente de nuevo.";
			showToast(msg, "error");
		} finally {
			setSaving(false);
		}
	};

	return (
		<GenericModal
			isOpen={open}
			onOpenChange={(v) => !v && handleClose()}
			size="2xl"
			themeColor="emerald"
			icon={<TrendingUp className="h-4 w-4 text-white" />}
			title="Registrar Entrada de Stock"
			subtitle="Suma frascos o dosis al lote existente manteniendo la trazabilidad histórica de la finca."
			description="Formulario de entrada de inventario para un lote existente"
			footer={
				<div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 px-5 py-3.5 sm:px-6 bg-background">
					<Button
						type="button"
						variant="outline"
						onClick={handleClose}
						disabled={saving}
						className="h-10 w-full sm:w-auto px-5 font-semibold rounded-xl"
					>
						Cancelar
					</Button>
					<Button
						type="submit"
						form={RESTOCK_FORM_ID}
						disabled={saving || qtyNum <= 0}
						className="h-10 w-full sm:w-auto px-6 bg-emerald-600 hover:bg-emerald-700 text-white font-bold gap-2 rounded-xl shadow-sm"
					>
						<TrendingUp className="h-4 w-4" />
						{saving ? "Registrando…" : `Guardar Entrada (+${qtyNum || 0} ${lot.unit})`}
					</Button>
				</div>
			}
		>
			<div className="space-y-4">
				{/* Resumen del lote seleccionado en 3 columnas */}
				<div className="rounded-xl border border-border/70 bg-muted/35 p-4 grid grid-cols-1 sm:grid-cols-3 gap-4 items-center">
					<div className="space-y-1">
						<span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground block">
							Insumo / Producto
						</span>
						<h4 className="font-bold text-sm sm:text-base text-foreground flex items-center gap-2">
							<span>{lot.product_type === "Vacuna" ? "💉" : "💊"}</span>
							<span className="fit-clamp">{lot.product_name || "Producto sin nombre"}</span>
						</h4>
					</div>

					<div className="space-y-1">
						<span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground block">
							N° Lote y Proveedor
						</span>
						<div className="flex flex-wrap items-center gap-2">
							<Badge variant="outline" className="font-mono text-xs font-bold px-2 py-0.5">
								{lot.lot_number}
							</Badge>
							{lot.supplier && (
								<span className="text-xs text-muted-foreground fit-clamp max-w-[160px]">
									{lot.supplier}
								</span>
							)}
						</div>
					</div>

					<div className="space-y-1 sm:text-right">
						<span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground block">
							Stock actual en bodega
						</span>
						<div className="flex sm:justify-end items-center gap-2">
							<span
								className={`font-black text-base ${
									lot.is_low_stock ? "text-destructive" : "text-foreground"
								}`}
							>
								{currentStock} {lot.unit}
							</span>
							{lot.is_low_stock && (
								<span className="inline-flex items-center gap-1 rounded bg-rose-500/10 px-1.5 py-0.5 text-[11px] font-bold text-rose-600 dark:text-rose-400">
									<TriangleAlert className="h-3 w-3" /> Bajo
								</span>
							)}
						</div>
					</div>
				</div>

				<form id={RESTOCK_FORM_ID} onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
					{/* Columna 1: Cantidad y suma rápida */}
					<div className="space-y-3 rounded-xl border border-border/60 bg-card p-4">
						<div className="space-y-2">
							<Label htmlFor="restock-qty" className="font-bold text-sm text-foreground flex items-center justify-between">
								<span>¿Cuántas unidades llegaron?</span>
								<span className="text-xs font-normal text-muted-foreground">
									Unidad: <strong className="text-foreground">{lot.unit}</strong>
								</span>
							</Label>
							<Input
								id="restock-qty"
								type="number"
								min={1}
								step={0.001}
								placeholder="Ej: 50"
								value={quantity}
								onChange={(e) => setQuantity(e.target.value)}
								required
								autoFocus
								className="text-xl font-black h-11 text-center tracking-wider bg-background border-2 focus-visible:border-emerald-500 focus-visible:ring-emerald-500/20"
							/>

							<div className="flex flex-wrap items-center gap-1.5 pt-1">
								<span className="text-[11px] font-semibold text-muted-foreground mr-1">
									Suma rápida:
								</span>
								{QUICK_INCREMENTS.map((amt) => (
									<Button
										key={amt}
										type="button"
										variant="outline"
										size="sm"
										onClick={() => handleQuickAdd(amt)}
										className="h-8 px-2.5 text-xs font-bold rounded-lg border-emerald-500/30 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/10 active:scale-95"
									>
										<Plus className="h-3 w-3 mr-0.5" />
										{amt}
									</Button>
								))}
							</div>
						</div>

						{qtyNum > 0 && (
							<div className="rounded-xl bg-gradient-to-r from-emerald-500/15 via-teal-500/10 to-emerald-500/15 border border-emerald-500/30 p-3 flex items-center justify-between shadow-xs">
								<div className="space-y-0.5">
									<div className="text-xs font-bold text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
										<CheckCircle2 className="h-4 w-4 text-emerald-600" />
										Nuevo Stock Disponible
									</div>
									<div className="text-[11px] text-muted-foreground">
										{currentStock} (anterior) + {qtyNum} (entrada)
									</div>
								</div>
								<div className="text-right">
									<span className="font-black text-xl text-emerald-700 dark:text-emerald-300">
										{newStock}
									</span>{" "}
									<span className="text-xs font-bold text-emerald-800 dark:text-emerald-400">
										{lot.unit}
									</span>
								</div>
							</div>
						)}
					</div>

					{/* Columna 2: Observaciones */}
					<div className="space-y-2 rounded-xl border border-border/60 bg-card p-4">
						<Label htmlFor="restock-notes" className="font-bold text-xs uppercase tracking-wider text-muted-foreground">
							Observaciones o Comprobante{" "}
							<span className="font-normal normal-case">(Opcional)</span>
						</Label>
						<Textarea
							id="restock-notes"
							placeholder="Ej: Factura #1234 de Agropecuaria El Triunfo, compra mensual..."
							value={notes}
							onChange={(e) => setNotes(e.target.value)}
							rows={3}
							className="resize-none text-xs"
						/>
						<SuggestionChips
							suggestions={[
								"Factura de compra con lote verificado",
								"Reposición de stock para jornada sanitaria",
								"Ajuste de inventario físico",
								"Donación o traslado entre sedes",
							]}
							value={notes}
							onSelect={(v) => setNotes(String(v))}
						/>
					</div>
				</form>
			</div>
		</GenericModal>
	);
}
