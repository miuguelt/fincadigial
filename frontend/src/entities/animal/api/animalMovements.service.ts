import api, { unwrapApi } from "@/shared/api/client";
import type { PaginatedResponse } from "@/shared/api/generated/swaggerTypes";

export type MovementType =
	| "Traslado_Interno"
	| "Venta_Traslado_Externo"
	| "Venta_En_Predio";

export type MovementStatus =
	| "BORRADOR"
	| "RADICADO"
	| "EN_TRANSITO"
	| "CERRADO"
	| "ANULADO";

export interface AnimalMovementInput {
	animal_id: number;
	tipo_movimiento: MovementType;
	fecha_movimiento: string; // YYYY-MM-DD
	movement_status?: MovementStatus;
	finca_destino_id?: number;
	finca_destino_externa?: string;
	rpp_destino_externo?: string;
	precio_venta?: number;
	comprador?: string;
	comprador_nit?: string;
	arete_sinigan?: string;
	guia_movilizacion?: string;
	bono_venta_numero?: string;
	bono_venta_fecha?: string; // YYYY-MM-DD
	ruv_vacunacion?: string;
	ruv_cycle_id?: number;
	gsmi_document_id?: number;
	bono_document_id?: number;
	placa_vehiculo?: string;
	nombre_conductor?: string;
	cedula_conductor?: string;
	precinto_seguridad?: string;
	notes?: string;
}

export type AnimalMovementUpdateInput = Partial<
	Omit<AnimalMovementInput, "animal_id">
>;

export interface AnimalMovementResponse {
	id: number;
	animal_id: number;
	finca_origen_id: number;
	finca_destino_id?: number;
	finca_destino_externa?: string;
	rpp_destino_externo?: string;
	tipo_movimiento: MovementType;
	movement_status?: MovementStatus;
	fecha_movimiento: string;
	precio_venta?: number;
	comprador?: string;
	comprador_nit?: string;
	arete_sinigan?: string;
	guia_movilizacion?: string;
	bono_venta_numero?: string;
	bono_venta_fecha?: string;
	ruv_vacunacion?: string;
	ruv_cycle_id?: number;
	gsmi_document_id?: number;
	bono_document_id?: number;
	placa_vehiculo?: string;
	nombre_conductor?: string;
	cedula_conductor?: string;
	precinto_seguridad?: string;
	notes?: string;
	created_at?: string;
	updated_at?: string;
	animal?: {
		id: number;
		record: string;
		sex: string;
	};
	finca_origen?: {
		id: number;
		name: string;
	};
	finca_destino?: {
		id: number;
		name: string;
	};
}

function assertPersistedOnline(response: { status?: number; data?: any }): void {
	if (
		response.status === 202 ||
		response.data?.__offlineQueued === true ||
		response.data?.queued === true
	) {
		throw new Error(
			"No hay conexión con el servidor. El movimiento regulatorio requiere confirmación en línea.",
		);
	}
}

class AnimalMovementsService {
	/**
	 * Registra un nuevo movimiento de animal (borrador GSMI, venta o traslado).
	 * No se encola en modo sin conexión para evitar falsas confirmaciones.
	 */
	async registerMovement(
		payload: AnimalMovementInput,
	): Promise<AnimalMovementResponse> {
		const response = await api.post<AnimalMovementResponse>(
			"/animals/movements",
			payload,
			{ skipOffline: true } as any,
		);
		assertPersistedOnline(response);
		return unwrapApi<AnimalMovementResponse>(response);
	}

	/**
	 * Actualiza o radica un movimiento existente (p. ej. pasar de BORRADOR a RADICADO).
	 */
	async updateMovement(
		id: number,
		payload: AnimalMovementUpdateInput,
	): Promise<AnimalMovementResponse> {
		const response = await api.patch<AnimalMovementResponse>(
			`/animals/movements/${id}`,
			payload,
			{ skipOffline: true } as any,
		);
		assertPersistedOnline(response);
		return unwrapApi<AnimalMovementResponse>(response);
	}

	/**
	 * Get all movements associated with the active finca
	 */
	async getMovements(
		params?: Record<string, any>,
	): Promise<PaginatedResponse<AnimalMovementResponse>> {
		const response = await api.get<PaginatedResponse<AnimalMovementResponse>>(
			"/animals/movements",
			{ params },
		);
		return response.data;
	}

	/**
	 * Get movement history for a specific animal
	 */
	async getAnimalMovements(
		animalId: number,
	): Promise<AnimalMovementResponse[]> {
		const response = await api.get<AnimalMovementResponse[]>(
			`/animals/movements/animal/${animalId}`,
		);
		return response.data;
	}
}

export const animalMovementsService = new AnimalMovementsService();
