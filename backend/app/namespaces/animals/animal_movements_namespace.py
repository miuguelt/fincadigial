from flask_restx import Namespace, Resource, fields
import flask
from flask_jwt_extended import jwt_required
from datetime import datetime
from app.models.animal_movements import (
    AnimalMovement,
    MovementStatus,
    MovementType,
)
from app.models.animals import Animals, AnimalStatus
from app.models.finca import Finca
from app.models.animalFields import AnimalFields
from app.models.livestock_summary import LivestockSummary
from app import db
from app.utils.namespace_helpers import _cache_clear
from app.utils.response_handler import APIResponse
from app.utils.tenant_context import get_current_finca_id
import logging

logger = logging.getLogger(__name__)

# Create a standard Flask-RESTX Namespace instead of create_optimized_namespace
# to avoid default CRUD route registration conflicts and control route registration.
animal_movements_ns = Namespace(
    "animal-movements",
    description="🇨🇴 Registro de Ventas y Traslados de Ganado (ICA/SINIGAN)",
    path="/animals/movements",
)

# Swagger models for requests
movement_post_model = animal_movements_ns.model(
    "AnimalMovementPost",
    {
        "animal_id": fields.Integer(required=True, description="ID del animal a mover"),
        "tipo_movimiento": fields.String(
            required=True,
            choices=["Traslado_Interno", "Venta_Traslado_Externo", "Venta_En_Predio"],
            description="Tipo de movilización",
        ),
        "fecha_movimiento": fields.String(
            required=True, description="Fecha del movimiento (YYYY-MM-DD)"
        ),
        "finca_destino_id": fields.Integer(
            description="ID de la finca destino para traslados internos"
        ),
        "finca_destino_externa": fields.String(
            description="Nombre del predio externo de destino"
        ),
        "rpp_destino_externo": fields.String(
            description="Código RPP ICA del predio externo de destino (12 dígitos)"
        ),
        "precio_venta": fields.Float(description="Monto financiero de la venta"),
        "comprador": fields.String(description="Nombre del comprador"),
        "comprador_nit": fields.String(description="NIT/Cédula del comprador"),
        "arete_sinigan": fields.String(description="Arete de identificación SINIGAN"),
        "guia_movilizacion": fields.String(
            description="Guía Sanitaria de Movilización Interna (GSMI) ICA"
        ),
        "movement_status": fields.String(
            choices=["BORRADOR", "RADICADO", "EN_TRANSITO", "CERRADO", "ANULADO"],
            default="RADICADO",
            description="Estado del ciclo de vida del movimiento (BORRADOR no cambia el estado del animal)",
        ),
        "ruv_vacunacion": fields.String(
            description="Registro Único de Vacunación (RUV) contra Aftosa"
        ),
        "bono_venta_numero": fields.String(
            description="Número del Bono de Venta oficial (SINIGAN)"
        ),
        "bono_venta_fecha": fields.String(
            description="Fecha del Bono de Venta (YYYY-MM-DD)"
        ),
        "ruv_cycle_id": fields.Integer(
            description="ID del ciclo RUV asociado de la finca"
        ),
        "gsmi_document_id": fields.Integer(
            description="ID del soporte documental GSMI en bóveda privada"
        ),
        "bono_document_id": fields.Integer(
            description="ID del soporte documental de Bono de Venta en bóveda privada"
        ),
        "placa_vehiculo": fields.String(description="Placa del vehículo transportador"),
        "nombre_conductor": fields.String(
            description="Nombre del transportador/conductor"
        ),
        "cedula_conductor": fields.String(
            description="Cédula del transportador/conductor"
        ),
        "precinto_seguridad": fields.String(
            description="Precinto de seguridad oficial colocado por el ICA"
        ),
        "traslado_sanitario_emergencia": fields.Boolean(
            description="Permite traslados internos de emergencia médica o aislamiento con justificación",
            default=False,
        ),
        "justificacion_sanitaria": fields.String(
            description="Justificación médica/veterinaria del traslado sanitario de emergencia"
        ),
        "notes": fields.String(description="Observaciones"),
    },
)


movement_patch_model = animal_movements_ns.model(
    "AnimalMovementPatch",
    {
        "movement_status": fields.String(
            choices=["BORRADOR", "RADICADO", "EN_TRANSITO", "CERRADO", "ANULADO"],
            description="Nuevo estado del movimiento",
        ),
        "guia_movilizacion": fields.String(description="Número GSMI oficial"),
        "bono_venta_numero": fields.String(description="Número de Bono de Venta"),
        "bono_venta_fecha": fields.String(
            description="Fecha de Bono de Venta (YYYY-MM-DD)"
        ),
        "ruv_cycle_id": fields.Integer(description="ID del ciclo RUV de la finca"),
        "ruv_vacunacion": fields.String(description="Número RUV"),
        "gsmi_document_id": fields.Integer(description="ID del documento GSMI"),
        "bono_document_id": fields.Integer(description="ID del documento Bono de Venta"),
        "finca_destino_id": fields.Integer(description="ID de la finca destino"),
        "finca_destino_externa": fields.String(
            description="Nombre del predio externo de destino"
        ),
        "rpp_destino_externo": fields.String(
            description="Código RSPP/RPP del predio externo (12 dígitos)"
        ),
        "arete_sinigan": fields.String(description="Arete/DIN SINIGAN"),
        "precio_venta": fields.Float(description="Monto de la venta"),
        "comprador": fields.String(description="Nombre del comprador"),
        "comprador_nit": fields.String(description="NIT o cédula del comprador"),
        "placa_vehiculo": fields.String(description="Placa del vehículo"),
        "nombre_conductor": fields.String(description="Nombre del conductor"),
        "cedula_conductor": fields.String(description="Cédula del conductor"),
        "precinto_seguridad": fields.String(description="Precinto de seguridad"),
        "traslado_sanitario_emergencia": fields.Boolean(default=False),
        "justificacion_sanitaria": fields.String(),
        "notes": fields.String(description="Observaciones"),
    },
)

_ACTIVE_MOVEMENT_STATUSES = (
    MovementStatus.RADICADO,
    MovementStatus.EN_TRANSITO,
    MovementStatus.CERRADO,
)


def _parse_optional_date(value, field_name):
    if value in (None, ""):
        return None, None
    try:
        return datetime.strptime(str(value), "%Y-%m-%d").date(), None
    except ValueError:
        return None, {field_name: "Formato de fecha inválido. Usar YYYY-MM-DD"}


def _parse_movement_status(raw_status, default_status=MovementStatus.RADICADO):
    if raw_status in (None, ""):
        return default_status, None
    try:
        return MovementStatus(str(raw_status).upper()), None
    except ValueError:
        valid = ", ".join(s.value for s in MovementStatus)
        return None, {"movement_status": f"Estado inválido. Valores permitidos: {valid}"}


def _validate_regulatory_refs(finca_id, data):
    """Valida que los IDs regulatorios opcionales pertenezcan a la finca activa."""
    errors = {}
    ruv_cycle_id = data.get("ruv_cycle_id")
    gsmi_document_id = data.get("gsmi_document_id")
    bono_document_id = data.get("bono_document_id")

    if ruv_cycle_id is None and gsmi_document_id is None and bono_document_id is None:
        return errors

    try:
        from app.models.regulatory import RegulatoryDocument, RuvCycle
    except ImportError:
        return errors

    if ruv_cycle_id is not None:
        cycle = RuvCycle.query.filter_by(
            id=ruv_cycle_id, finca_id=finca_id, is_deleted=False
        ).first()
        if not cycle:
            errors["ruv_cycle_id"] = "El ciclo RUV indicado no pertenece a la finca activa"

    for doc_field in ("gsmi_document_id", "bono_document_id"):
        doc_id = data.get(doc_field)
        if doc_id is not None:
            doc = RegulatoryDocument.query.filter_by(
                id=doc_id, finca_id=finca_id, is_deleted=False
            ).first()
            if not doc:
                errors[doc_field] = "El documento indicado no pertenece a la finca activa"

    return errors


def _validate_rpp_code(rpp_destino_externo):
    if not rpp_destino_externo:
        return None
    rpp_clean = str(rpp_destino_externo).strip()
    if not rpp_clean.isdigit() or len(rpp_clean) != 12:
        return {
            "rpp_destino_externo": "El código RPP del predio destino ante el ICA debe contener exactamente 12 dígitos numéricos"
        }
    return None


def _validate_active_movement_requirements(
    *,
    finca_id,
    tipo_movimiento,
    finca_destino_id,
    finca_destino_externa,
    guia_movilizacion,
    rpp_destino_externo,
):
    """Valida requisitos obligatorios para radicar/ejecutar un movimiento real."""
    if tipo_movimiento == MovementType.Traslado_Interno:
        if not finca_destino_id:
            return APIResponse.validation_error(
                {
                    "finca_destino_id": "Se requiere la finca de destino para un traslado interno"
                }
            )
        if finca_destino_id == finca_id:
            return APIResponse.validation_error(
                {
                    "finca_destino_id": "La finca de destino no puede ser la misma finca de origen"
                }
            )
        finca_destino = Finca.query.get(finca_destino_id)
        if not finca_destino or not finca_destino.is_active:
            return APIResponse.error(
                "La finca de destino no existe o está inactiva", status_code=400
            )
        if not guia_movilizacion:
            return APIResponse.validation_error(
                {
                    "guia_movilizacion": "La Guía Sanitaria de Movilización (GSMI) del ICA es obligatoria para trasladar animales"
                }
            )
    elif tipo_movimiento == MovementType.Venta_Traslado_Externo:
        if not finca_destino_externa:
            return APIResponse.validation_error(
                {
                    "finca_destino_externa": "Se requiere el nombre del predio pecuario de destino"
                }
            )
        if not guia_movilizacion:
            return APIResponse.validation_error(
                {
                    "guia_movilizacion": "La Guía Sanitaria de Movilización (GSMI) del ICA es obligatoria para transporte por carretera"
                }
            )
        rpp_err = _validate_rpp_code(rpp_destino_externo)
        if rpp_err:
            return APIResponse.validation_error(rpp_err)
    return None


def _apply_movement_effects(
    *,
    animal,
    finca_id,
    tipo_movimiento,
    fecha_movimiento,
    finca_destino_id,
    guia_movilizacion,
    arete_sinigan,
    precio_venta,
    comprador,
    notes,
):
    """Ejecuta los efectos reales de un movimiento radicado sobre animal y saldos."""
    active_fields = AnimalFields.query.filter_by(
        animal_id=animal.id, removal_date=None
    ).all()
    for af in active_fields:
        af.removal_date = fecha_movimiento
        db.session.add(af)

    if arete_sinigan:
        from app.services.sinigan_service import SiniganService

        SiniganService.assign_sinigan_to_animal(
            animal_id=animal.id,
            arete_sinigan=arete_sinigan,
            finca_id=finca_id,
            guia_movilizacion=guia_movilizacion,
            fecha_registro=fecha_movimiento,
            predio_origen=animal.finca.name if animal.finca else "Origen",
            notes=notes or "Registro automático por movimiento",
            commit=False,
        )

    if precio_venta and float(precio_venta) > 0:
        from app.models.financial import (
            Transaction,
            TransactionType,
            TransactionCategory,
        )

        Transaction.create(
            finca_id=finca_id,
            animal_id=animal.id,
            transaction_type=TransactionType.Income,
            category=TransactionCategory.Animal,
            amount=precio_venta,
            date=fecha_movimiento,
            description=f"Venta de animal {animal.record} - Comprador: {comprador or 'N/A'}",
        )

    if tipo_movimiento == MovementType.Traslado_Interno:
        animal.finca_id = finca_destino_id
        db.session.add(animal)
    else:
        animal.status = AnimalStatus.Vendido
        animal.sale_date = fecha_movimiento
        animal.exit_date = fecha_movimiento
        animal.exit_reason = f"Venta a {comprador or 'Comprador externo'}"
        db.session.add(animal)

    db.session.flush()

    summary_origen = LivestockSummary.get_for_finca(finca_id)
    summary_origen.recalculate()

    if tipo_movimiento == MovementType.Traslado_Interno:
        summary_destino = LivestockSummary.get_for_finca(finca_destino_id)
        summary_destino.recalculate()


def _clear_movement_caches():
    for name in (
        "Animals",
        "Transaction",
        "LivestockSummary",
        "AnimalFields",
        "AnimalMovement",
        "Fields",
        "Field",
    ):
        _cache_clear(name)


@animal_movements_ns.route("/")
class AnimalMovementsResource(Resource):
    """Resource to handle listing and registering movements"""

    @animal_movements_ns.doc(
        "list_movements",
        description="Listar el historial de movimientos de la finca activa",
        security=["Bearer"],
    )
    @jwt_required()
    def get(self):
        try:
            finca_id = get_current_finca_id()
            if not finca_id:
                return APIResponse.validation_error("Contexto de finca no establecido")

            page = flask.request.args.get("page", default=1, type=int)
            limit = flask.request.args.get("limit", default=20, type=int)

            # Apply tenant isolation: get movements originating or destined to the active finca
            query = AnimalMovement.query.filter(
                (AnimalMovement.finca_origen_id == finca_id)
                | (AnimalMovement.finca_destino_id == finca_id)
            ).order_by(
                AnimalMovement.fecha_movimiento.desc(), AnimalMovement.created_at.desc()
            )

            pagination = query.paginate(page=page, per_page=limit, error_out=False)
            items = [item.to_namespace_dict() for item in pagination.items]

            return APIResponse.paginated_success(
                data=items,
                page=page,
                limit=limit,
                total_items=pagination.total,
                message="Historial de movimientos obtenido exitosamente",
            )
        except Exception as e:
            logger.error(f"Error listing movements: {str(e)}")
            return APIResponse.error(f"Error al listar movimientos: {str(e)}")

    @animal_movements_ns.doc(
        "register_movement",
        description="Registrar una venta y/o traslado de animal bajo normativas del ICA",
        security=["Bearer"],
    )
    @animal_movements_ns.expect(movement_post_model)
    @jwt_required()
    def post(self):
        try:
            finca_id = get_current_finca_id()
            if not finca_id:
                return APIResponse.validation_error("Contexto de finca no establecido")

            data = flask.request.get_json() or {}

            # 1. Basic validation
            animal_id = data.get("animal_id")
            tipo_mov_str = data.get("tipo_movimiento")
            fecha_mov_str = data.get("fecha_movimiento")

            if not animal_id:
                return APIResponse.validation_error(
                    {"animal_id": "Se requiere el ID del animal"}
                )
            if not tipo_mov_str or tipo_mov_str not in [
                "Traslado_Interno",
                "Venta_Traslado_Externo",
                "Venta_En_Predio",
            ]:
                return APIResponse.validation_error(
                    {"tipo_movimiento": "Tipo de movimiento inválido"}
                )
            if not fecha_mov_str:
                return APIResponse.validation_error(
                    {"fecha_movimiento": "Se requiere la fecha del movimiento"}
                )

            # Parse fecha_movimiento
            try:
                fecha_movimiento = datetime.strptime(fecha_mov_str, "%Y-%m-%d").date()
            except ValueError:
                return APIResponse.validation_error(
                    {"fecha_movimiento": "Formato de fecha inválido. Usar YYYY-MM-DD"}
                )

            # Parse movement_status and bono_venta_fecha
            movement_status, status_err = _parse_movement_status(
                data.get("movement_status"), default_status=MovementStatus.RADICADO
            )
            if status_err:
                return APIResponse.validation_error(status_err)

            bono_venta_fecha, bono_date_err = _parse_optional_date(
                data.get("bono_venta_fecha"), "bono_venta_fecha"
            )
            if bono_date_err:
                return APIResponse.validation_error(bono_date_err)

            ref_errors = _validate_regulatory_refs(finca_id, data)
            if ref_errors:
                return APIResponse.validation_error(ref_errors)

            is_draft = movement_status == MovementStatus.BORRADOR

            # 2. Get animal and check ownership
            animal = Animals.query.get(animal_id)
            if not animal or animal.is_deleted:
                return APIResponse.error("Animal no encontrado", status_code=404)
            if animal.finca_id != finca_id:
                return APIResponse.error(
                    "El animal no pertenece a la finca activa", status_code=403
                )

            # 3. Check animal status (must be Vivo)
            if animal.status != AnimalStatus.Vivo:
                return APIResponse.validation_error(
                    f"El animal no se puede mover/vender porque su estado actual es {animal.status.value}"
                )

            tipo_movimiento = MovementType(tipo_mov_str)

            # 4. Movement specific validations
            finca_destino_id = data.get("finca_destino_id")
            finca_destino_externa = data.get("finca_destino_externa")
            rpp_destino_externo = data.get("rpp_destino_externo")
            guia_movilizacion = data.get("guia_movilizacion")
            arete_sinigan = data.get("arete_sinigan")

            if arete_sinigan:
                from app.services.sinigan_service import SiniganService
                is_valid, norm_code, _, err_msg = SiniganService.validate_sinigan_code(arete_sinigan)
                if not is_valid:
                    return APIResponse.validation_error(
                        {"arete_sinigan": err_msg}
                    )
                arete_sinigan = norm_code
                data["arete_sinigan"] = norm_code

            if rpp_destino_externo:
                rpp_err = _validate_rpp_code(rpp_destino_externo)
                if rpp_err:
                    return APIResponse.validation_error(rpp_err)

            if is_draft:
                if tipo_movimiento == MovementType.Traslado_Interno and finca_destino_id:
                    if finca_destino_id == finca_id:
                        return APIResponse.validation_error(
                            {
                                "finca_destino_id": "La finca de destino no puede ser la misma finca de origen"
                            }
                        )
                    finca_destino = Finca.query.get(finca_destino_id)
                    if not finca_destino or not finca_destino.is_active:
                        return APIResponse.error(
                            "La finca de destino no existe o está inactiva",
                            status_code=400,
                        )
            else:
                req_err = _validate_active_movement_requirements(
                    finca_id=finca_id,
                    tipo_movimiento=tipo_movimiento,
                    finca_destino_id=finca_destino_id,
                    finca_destino_externa=finca_destino_externa,
                    guia_movilizacion=guia_movilizacion,
                    rpp_destino_externo=rpp_destino_externo,
                )
                if req_err:
                    return req_err

                # 4.1 Compuerta sanitaria y regulatoria ICA (solo para movimientos no borrador)
                from app.services.sanitary_movement_gate import SanitaryMovementGate

                traslado_emergencia = bool(
                    data.get("traslado_sanitario_emergencia", False)
                )
                justificacion_sanitaria = data.get("justificacion_sanitaria")

                sanitary_check = SanitaryMovementGate.check_movement_eligibility(
                    animal=animal,
                    fecha_movimiento=fecha_movimiento,
                    tipo_movimiento=tipo_movimiento,
                    traslado_sanitario_emergencia=traslado_emergencia,
                    justificacion_sanitaria=justificacion_sanitaria,
                    finca_id=finca_id,
                )
                if not sanitary_check.allowed:
                    return APIResponse.error(
                        message=sanitary_check.message,
                        status_code=422,
                        error_code="SANITARY_LOCK",
                        details=sanitary_check.metadata,
                    )

            traslado_emergencia = bool(data.get("traslado_sanitario_emergencia", False))
            justificacion_sanitaria = data.get("justificacion_sanitaria")

            # 5. DB execution inside transaction context
            try:
                precio_venta = data.get("precio_venta")
                comprador = data.get("comprador")
                comprador_nit = data.get("comprador_nit")

                if not is_draft:
                    _apply_movement_effects(
                        animal=animal,
                        finca_id=finca_id,
                        tipo_movimiento=tipo_movimiento,
                        fecha_movimiento=fecha_movimiento,
                        finca_destino_id=finca_destino_id,
                        guia_movilizacion=guia_movilizacion,
                        arete_sinigan=arete_sinigan,
                        precio_venta=precio_venta,
                        comprador=comprador,
                        notes=data.get("notes"),
                    )

                movement = AnimalMovement.create(
                    commit=False,
                    animal_id=animal.id,
                    finca_origen_id=finca_id,
                    finca_destino_id=finca_destino_id
                    if tipo_movimiento == MovementType.Traslado_Interno
                    else None,
                    finca_destino_externa=finca_destino_externa
                    if tipo_movimiento == MovementType.Venta_Traslado_Externo
                    else None,
                    rpp_destino_externo=rpp_destino_externo
                    if tipo_movimiento == MovementType.Venta_Traslado_Externo
                    else None,
                    tipo_movimiento=tipo_movimiento,
                    movement_status=movement_status,
                    fecha_movimiento=fecha_movimiento,
                    precio_venta=precio_venta,
                    comprador=comprador,
                    comprador_nit=comprador_nit,
                    arete_sinigan=arete_sinigan,
                    guia_movilizacion=guia_movilizacion,
                    ruv_vacunacion=data.get("ruv_vacunacion"),
                    bono_venta_numero=data.get("bono_venta_numero"),
                    bono_venta_fecha=bono_venta_fecha,
                    ruv_cycle_id=data.get("ruv_cycle_id"),
                    gsmi_document_id=data.get("gsmi_document_id"),
                    bono_document_id=data.get("bono_document_id"),
                    placa_vehiculo=data.get("placa_vehiculo"),
                    nombre_conductor=data.get("nombre_conductor"),
                    cedula_conductor=data.get("cedula_conductor"),
                    precinto_seguridad=data.get("precinto_seguridad"),
                    notes=(
                        f"[TRASLADO SANITARIO DE EMERGENCIA: {justificacion_sanitaria.strip()}] {data.get('notes') or ''}".strip()
                        if not is_draft and traslado_emergencia and justificacion_sanitaria
                        else data.get("notes")
                    ),
                )

                db.session.commit()
                _clear_movement_caches()

                if not is_draft:
                    try:
                        from app.models.activity_log import ActivityLog

                        ActivityLog.create(
                            action="transfer"
                            if tipo_movimiento == MovementType.Traslado_Interno
                            else "sale",
                            entity="Animals",
                            title=f"Traslado/Venta de {animal.record}",
                            description=f"Movimiento {tipo_movimiento.value} registrado. GSMI: {guia_movilizacion or 'N/A'}",
                            animal_id=animal.id,
                            finca_id=finca_id,
                        )
                        db.session.commit()
                    except Exception as log_err:
                        logger.warning(
                            f"Failed to write movement to ActivityLog: {log_err}"
                        )

                msg = (
                    f"Borrador de movimiento guardado para el animal {animal.record}"
                    if is_draft
                    else f"Movimiento registrado exitosamente para el animal {animal.record}"
                )
                return APIResponse.success(
                    data=movement.to_namespace_dict(),
                    message=msg,
                )

            except Exception as tx_err:
                db.session.rollback()
                logger.error(f"Transaction failed: {str(tx_err)}")
                raise tx_err

        except Exception as e:
            logger.error(f"Error registering movement: {str(e)}")
            return APIResponse.error(f"Error al registrar movimiento: {str(e)}")


@animal_movements_ns.route("/<int:movement_id>")
class AnimalMovementDetailResource(Resource):
    """Actualización y radicación de borradores de movimiento aislada por finca origen."""

    @animal_movements_ns.doc(
        "update_movement",
        description="Actualizar o radicar un borrador de movimiento perteneciente a la finca activa",
        security=["Bearer"],
    )
    @animal_movements_ns.expect(movement_patch_model)
    @jwt_required()
    def patch(self, movement_id):
        try:
            finca_id = get_current_finca_id()
            if not finca_id:
                return APIResponse.validation_error("Contexto de finca no establecido")

            movement = AnimalMovement.query.filter_by(
                id=movement_id, finca_origen_id=finca_id, is_deleted=False
            ).first()
            if not movement:
                return APIResponse.error("Movimiento no encontrado", status_code=404)

            data = flask.request.get_json() or {}
            current_status = movement.movement_status or MovementStatus.RADICADO
            new_status = current_status
            if "movement_status" in data:
                new_status, status_err = _parse_movement_status(data.get("movement_status"))
                if status_err:
                    return APIResponse.validation_error(status_err)

            if (
                current_status != MovementStatus.BORRADOR
                and new_status == MovementStatus.BORRADOR
            ):
                return APIResponse.validation_error(
                    {
                        "movement_status": "No se puede revertir a BORRADOR un movimiento ya radicado"
                    }
                )

            ref_errors = _validate_regulatory_refs(finca_id, data)
            if ref_errors:
                return APIResponse.validation_error(ref_errors)

            if "rpp_destino_externo" in data and data.get("rpp_destino_externo"):
                rpp_err = _validate_rpp_code(data.get("rpp_destino_externo"))
                if rpp_err:
                    return APIResponse.validation_error(rpp_err)

            bono_fecha_parsed = movement.bono_venta_fecha
            if "bono_venta_fecha" in data:
                bono_fecha_parsed, bono_err = _parse_optional_date(
                    data.get("bono_venta_fecha"), "bono_venta_fecha"
                )
                if bono_err:
                    return APIResponse.validation_error(bono_err)

            arete_sinigan = (
                data.get("arete_sinigan")
                if "arete_sinigan" in data
                else movement.arete_sinigan
            )
            if arete_sinigan:
                from app.services.sinigan_service import SiniganService

                is_valid, norm_code, _, err_msg = SiniganService.validate_sinigan_code(
                    arete_sinigan
                )
                if not is_valid:
                    return APIResponse.validation_error({"arete_sinigan": err_msg})
                arete_sinigan = norm_code

            updatable_fields = (
                "guia_movilizacion",
                "bono_venta_numero",
                "ruv_cycle_id",
                "ruv_vacunacion",
                "gsmi_document_id",
                "bono_document_id",
                "finca_destino_id",
                "finca_destino_externa",
                "rpp_destino_externo",
                "precio_venta",
                "comprador",
                "comprador_nit",
                "placa_vehiculo",
                "nombre_conductor",
                "cedula_conductor",
                "precinto_seguridad",
                "notes",
            )
            merged_values = {f: getattr(movement, f) for f in updatable_fields}
            for f in updatable_fields:
                if f in data:
                    merged_values[f] = data.get(f)

            finalizing_draft = (
                current_status == MovementStatus.BORRADOR
                and new_status in _ACTIVE_MOVEMENT_STATUSES
            )

            if finalizing_draft:
                animal = Animals.query.get(movement.animal_id)
                if not animal or animal.is_deleted:
                    return APIResponse.error("Animal no encontrado", status_code=404)
                if animal.finca_id != finca_id:
                    return APIResponse.error(
                        "El animal no pertenece a la finca activa", status_code=403
                    )
                if animal.status != AnimalStatus.Vivo:
                    return APIResponse.validation_error(
                        f"El animal no se puede radicar porque su estado actual es {animal.status.value}"
                    )

                req_err = _validate_active_movement_requirements(
                    finca_id=finca_id,
                    tipo_movimiento=movement.tipo_movimiento,
                    finca_destino_id=merged_values["finca_destino_id"],
                    finca_destino_externa=merged_values["finca_destino_externa"],
                    guia_movilizacion=merged_values["guia_movilizacion"],
                    rpp_destino_externo=merged_values["rpp_destino_externo"],
                )
                if req_err:
                    return req_err

                from app.services.sanitary_movement_gate import SanitaryMovementGate

                traslado_emergencia = bool(
                    data.get("traslado_sanitario_emergencia", False)
                )
                justificacion_sanitaria = data.get("justificacion_sanitaria")
                sanitary_check = SanitaryMovementGate.check_movement_eligibility(
                    animal=animal,
                    fecha_movimiento=movement.fecha_movimiento,
                    tipo_movimiento=movement.tipo_movimiento,
                    traslado_sanitario_emergencia=traslado_emergencia,
                    justificacion_sanitaria=justificacion_sanitaria,
                    finca_id=finca_id,
                )
                if not sanitary_check.allowed:
                    return APIResponse.error(
                        message=sanitary_check.message,
                        status_code=422,
                        error_code="SANITARY_LOCK",
                        details=sanitary_check.metadata,
                    )

                _apply_movement_effects(
                    animal=animal,
                    finca_id=finca_id,
                    tipo_movimiento=movement.tipo_movimiento,
                    fecha_movimiento=movement.fecha_movimiento,
                    finca_destino_id=merged_values["finca_destino_id"],
                    guia_movilizacion=merged_values["guia_movilizacion"],
                    arete_sinigan=arete_sinigan,
                    precio_venta=merged_values["precio_venta"],
                    comprador=merged_values["comprador"],
                    notes=merged_values["notes"],
                )

            update_kwargs = dict(merged_values)
            update_kwargs["arete_sinigan"] = arete_sinigan
            update_kwargs["bono_venta_fecha"] = bono_fecha_parsed
            update_kwargs["movement_status"] = new_status
            movement.update(commit=False, **update_kwargs)

            db.session.commit()
            _clear_movement_caches()

            message = (
                f"Movimiento {movement.id} radicado exitosamente"
                if finalizing_draft
                else f"Movimiento {movement.id} actualizado exitosamente"
            )
            return APIResponse.success(
                data=movement.to_namespace_dict(),
                message=message,
            )
        except Exception as e:
            db.session.rollback()
            logger.error(f"Error updating movement {movement_id}: {str(e)}")
            return APIResponse.error(f"Error al actualizar movimiento: {str(e)}")


@animal_movements_ns.route("/animal/<int:animal_id>")
class AnimalMovementsByAnimalResource(Resource):
    """Resource to query movements for a specific animal"""

    @animal_movements_ns.doc(
        "list_animal_movements",
        description="Listar el historial de movimientos de un animal específico",
        security=["Bearer"],
    )
    @jwt_required()
    def get(self, animal_id):
        try:
            finca_id = get_current_finca_id()
            if not finca_id:
                return APIResponse.validation_error("Contexto de finca no establecido")

            # Verify ownership
            animal = Animals.query.get(animal_id)
            if not animal or animal.is_deleted:
                return APIResponse.error("Animal no encontrado", status_code=404)

            # The animal must currently be in the finca or have a movement history associated with this finca
            query = (
                AnimalMovement.query.filter_by(animal_id=animal_id)
                .filter(
                    (AnimalMovement.finca_origen_id == finca_id)
                    | (AnimalMovement.finca_destino_id == finca_id)
                )
                .order_by(
                    AnimalMovement.fecha_movimiento.desc(),
                    AnimalMovement.created_at.desc(),
                )
            )

            movements = query.all()
            return APIResponse.success(
                data=[m.to_namespace_dict() for m in movements],
                message="Historial de movimientos del animal obtenido exitosamente",
            )
        except Exception as e:
            logger.error(f"Error getting movements for animal {animal_id}: {str(e)}")
            return APIResponse.error(
                f"Error al obtener movimientos del animal: {str(e)}"
            )
