from datetime import datetime
from io import BytesIO
import logging
import re
from sqlalchemy import func, or_
from sqlalchemy.exc import SQLAlchemyError

from app import db
from app.models import (
    Animal,
    Animals,
    Finca,
    User,
    UserFinca,
    Treatments,
    Control,
    AnimalFields,
)
from app.models.breeds import Breeds
from app.models.species import Species
from app.models.vaccines import Vaccines
from app.models.route_administration import RouteAdministration
from app.models.vaccinations import Vaccinations as VacTable
from app.services import pdf_report_service

logger = logging.getLogger(__name__)

SINIGAN_V6_INVENTORY_HEADERS = [
    "rspp_predio",
    "marca_hierro_registro",
    "ruv_vigente",
    "id_animal_local",
    "numero_arete_interno",
    "arete_sinigan_din",
    "tipo_codigo",
    "estado_verificacion_local",
    "codigo_rfid_lf",
    "especie",
    "raza",
    "sexo",
    "fecha_nacimiento",
    "edad_meses",
    "peso_kg",
    "estado_animal",
    "potrero_ubicacion",
    "fecha_ingreso",
    "alerta_retiro_sanitario",
]

SINIGAN_V6_MOVEMENTS_HEADERS = [
    "rspp_origen",
    "rspp_destino",
    "predio_destino",
    "fecha_movimiento",
    "tipo_movimiento",
    "estado_movimiento",
    "arete_sinigan_din",
    "numero_arete_interno",
    "numero_gsmi",
    "numero_bono_venta",
    "fecha_bono_venta",
    "ruv_vigente",
    "comprador_nombre",
    "comprador_documento",
    "placa_vehiculo",
    "conductor_nombre",
    "conductor_documento",
    "precinto_seguridad",
    "observaciones",
]

_RE_DIN_ISO = re.compile(r"^170\d{12}$")


def classify_official_code_type(official_code, identity_status=None):
    """Clasifica el tipo de código oficial según el estándar SINIGAN V6."""
    clean = (official_code or "").strip().upper().replace("-", "")
    status_str = (
        identity_status.value
        if hasattr(identity_status, "value")
        else str(identity_status or "")
    ).upper()
    if not clean or status_str == "PROVISIONAL":
        return "PROVISIONAL"
    if _RE_DIN_ISO.match(clean):
        return "DIN_ISO_11784"
    return "VISUAL_COL"


def build_xlsx_bytes(rows, headers, sheet_name="Reporte"):
    """Genera un archivo XLSX en memoria usando openpyxl.

    Retorna (bytes_content, None) si tiene éxito o (None, error_message)
    si openpyxl no está instalado en el entorno.
    """
    try:
        import openpyxl
        from openpyxl.styles import Font
    except ImportError:
        return (
            None,
            "La exportación en formato XLSX requiere la librería 'openpyxl', que no está disponible en el entorno.",
        )

    workbook = openpyxl.Workbook()
    worksheet = workbook.active
    worksheet.title = sheet_name[:31]

    worksheet.append(list(headers))
    bold_font = Font(bold=True)
    for col_idx in range(1, len(headers) + 1):
        worksheet.cell(row=1, column=col_idx).font = bold_font

    for row in rows or []:
        worksheet.append([row.get(header, "") for header in headers])

    buffer = BytesIO()
    workbook.save(buffer)
    return buffer.getvalue(), None


def _enum_or_str(value):
    if value is None:
        return ""
    return str(value.value) if hasattr(value, "value") else str(value)


def _format_withdrawal_alert(withdrawal_end_date):
    if not withdrawal_end_date:
        return "NO"
    return f"Retiro activo hasta {withdrawal_end_date.isoformat()}"


class RegulatoryReportsService:
    """Servicio encargado de abstraer la lógica pesada de los reportes regulatorios."""

    @staticmethod
    def _parse_date(value):
        if not value:
            return None
        try:
            return datetime.strptime(value, "%Y-%m-%d")
        except (TypeError, ValueError):
            return None

    @staticmethod
    def _load_farm_regulatory_context(finca_id):
        """Carga de forma defensiva el perfil RSPP, marca de hierro y RUV vigente."""
        finca = Finca.query.get(finca_id)
        context = {
            "rspp_predio": (finca.ica_registration or "") if finca else "",
            "marca_hierro_registro": "",
            "ruv_vigente": "",
        }
        try:
            from app.models.regulatory import (
                FarmRegulatoryProfile,
                FarmBrand,
                RuvCycle,
            )
        except (ImportError, AttributeError):
            return context

        try:
            profile = FarmRegulatoryProfile.query.filter_by(finca_id=finca_id).first()
            if profile and getattr(profile, "rspp_code", None):
                context["rspp_predio"] = profile.rspp_code
        except SQLAlchemyError as exc:
            logger.debug("No se pudo consultar FarmRegulatoryProfile: %s", exc)
            db.session.rollback()

        try:
            brand = (
                FarmBrand.query.filter_by(finca_id=finca_id, is_active=True)
                .order_by(FarmBrand.id.desc())
                .first()
            )
            if brand:
                context["marca_hierro_registro"] = (
                    getattr(brand, "registration_number", None)
                    or getattr(brand, "brand_name", None)
                    or ""
                )
        except SQLAlchemyError as exc:
            logger.debug("No se pudo consultar FarmBrand: %s", exc)
            db.session.rollback()

        try:
            ruv = (
                RuvCycle.query.filter_by(finca_id=finca_id)
                .order_by(RuvCycle.vaccinated_at.desc(), RuvCycle.id.desc())
                .first()
            )
            if ruv and getattr(ruv, "ruv_number", None):
                context["ruv_vigente"] = ruv.ruv_number
        except SQLAlchemyError as exc:
            logger.debug("No se pudo consultar RuvCycle: %s", exc)
            db.session.rollback()

        return context

    @staticmethod
    def _load_active_withdrawals(finca_id, as_of_date):
        """Obtiene la fecha máxima de retiro activo por animal sin N+1."""
        rows = (
            db.session.query(
                Treatments.animal_id,
                func.max(Treatments.withdrawal_end_date).label("max_end"),
            )
            .filter(
                Treatments.finca_id == finca_id,
                Treatments.withdrawal_end_date.isnot(None),
                Treatments.withdrawal_end_date >= as_of_date,
            )
            .group_by(Treatments.animal_id)
            .all()
        )
        return {row.animal_id: row.max_end for row in rows}

    @staticmethod
    def _export_tabular_response(format_type, rows, headers, filename, sheet_name):
        """Construye respuesta tabular CSV o XLSX con manejo explícito de errores."""
        if format_type == "xlsx":
            content, err = build_xlsx_bytes(rows, headers, sheet_name=sheet_name)
            if err:
                return {"type": "error", "status_code": 400, "message": err}
            return {
                "type": "xlsx",
                "content": content,
                "filename": filename,
            }
        return {
            "type": "csv",
            "headers": headers,
            "data": rows,
            "filename": filename,
        }

    @classmethod
    def get_inventory_report(
        cls,
        finca_id,
        date_from_str,
        date_to_str,
        format_type,
        species_filter,
        schema="standard",
    ):
        from app.models.fields import Fields
        from app.models.sinigan_registrations import SiniganRegistrations
        from app.models.animal_transfers import AnimalIdentity

        use_sinigan_v6 = (schema or "standard").lower() == "sinigan_v6"

        query = (
            db.session.query(
                Animal.id,
                Animal.record,
                Animal.sex,
                Animal.birth_date,
                Animal.weight,
                Animal.status,
                Animal.entry_date,
                Animal.purchase_date,
                Animal.sale_date,
                Animal.exit_date,
                Animal.exit_reason,
                Animal.lf_tag_code,
                Breeds.name.label("breed_name"),
                Species.name.label("species_name"),
                Fields.name.label("field_name"),
                SiniganRegistrations.arete_sinigan.label("arete_sinigan"),
                AnimalIdentity.official_code.label("identity_official_code"),
                AnimalIdentity.status.label("identity_status"),
            )
            .outerjoin(Breeds, Animal.breeds_id == Breeds.id)
            .outerjoin(Species, Breeds.species_id == Species.id)
            .outerjoin(AnimalFields, (AnimalFields.animal_id == Animal.id) & (AnimalFields.removal_date.is_(None)))
            .outerjoin(Fields, AnimalFields.field_id == Fields.id)
            .outerjoin(SiniganRegistrations, SiniganRegistrations.animal_id == Animal.id)
            .outerjoin(AnimalIdentity, AnimalIdentity.animal_id == Animal.id)
            .filter(Animal.finca_id == finca_id, Animal.status.in_(["Vivo", "Vendido"]))
        )

        date_from = cls._parse_date(date_from_str)
        date_to = cls._parse_date(date_to_str)

        if date_from:
            query = query.filter(Animal.entry_date >= date_from)
        if date_to:
            query = query.filter(Animal.entry_date <= date_to)
        if species_filter:
            query = query.filter(Species.name.ilike(f"%{species_filter}%"))

        now_date = datetime.now().date()
        farm_ctx = cls._load_farm_regulatory_context(finca_id) if use_sinigan_v6 else None
        withdrawals = cls._load_active_withdrawals(finca_id, now_date) if use_sinigan_v6 else {}

        animals = query.yield_per(1000)
        inventory_data = []

        for animal in animals:
            age_months = None
            if animal.birth_date:
                age_days = (now_date - animal.birth_date).days
                age_months = int(age_days / 30.44)

            location = animal.field_name or "Sin asignar"
            sex_str = _enum_or_str(animal.sex)
            status_str = _enum_or_str(animal.status)
            official_code = animal.identity_official_code or animal.arete_sinigan or ""
            weight_str = f"{animal.weight:.1f}" if animal.weight is not None else ""

            if use_sinigan_v6:
                raw_id_status = _enum_or_str(animal.identity_status)
                verif_status = raw_id_status or ("UNVERIFIED" if official_code else "PROVISIONAL")
                inventory_data.append(
                    {
                        "rspp_predio": farm_ctx["rspp_predio"],
                        "marca_hierro_registro": farm_ctx["marca_hierro_registro"],
                        "ruv_vigente": farm_ctx["ruv_vigente"],
                        "id_animal_local": animal.id,
                        "numero_arete_interno": animal.record or "SIN_ARETE",
                        "arete_sinigan_din": official_code,
                        "tipo_codigo": classify_official_code_type(official_code, verif_status),
                        "estado_verificacion_local": verif_status,
                        "codigo_rfid_lf": animal.lf_tag_code or "",
                        "especie": animal.species_name or "Bovino",
                        "raza": animal.breed_name or "Por definir",
                        "sexo": sex_str,
                        "fecha_nacimiento": animal.birth_date.isoformat()
                        if animal.birth_date
                        else "",
                        "edad_meses": age_months if age_months is not None else "",
                        "peso_kg": weight_str,
                        "estado_animal": status_str,
                        "potrero_ubicacion": location,
                        "fecha_ingreso": animal.entry_date.isoformat()
                        if animal.entry_date
                        else "",
                        "alerta_retiro_sanitario": _format_withdrawal_alert(
                            withdrawals.get(animal.id)
                        ),
                    }
                )
            else:
                inventory_data.append(
                    {
                        "id_animal": animal.id,
                        "numero_arete": animal.record or "SIN_ARETE",
                        "arete_sinigan": official_code,
                        "especie": animal.species_name or "Bovino",
                        "raza": animal.breed_name or "Por definir",
                        "sexo": sex_str,
                        "fecha_nacimiento": animal.birth_date.isoformat()
                        if animal.birth_date
                        else "",
                        "edad_meses": age_months or "",
                        "peso_kg": weight_str,
                        "ubicacion": location,
                        "estado": status_str,
                        "fecha_ingreso": animal.entry_date.isoformat()
                        if animal.entry_date
                        else "",
                        "fecha_compra": animal.purchase_date.isoformat()
                        if animal.purchase_date
                        else "",
                        "observaciones": "",
                    }
                )

        if format_type in ("csv", "xlsx"):
            headers = (
                SINIGAN_V6_INVENTORY_HEADERS
                if use_sinigan_v6
                else [
                    "id_animal",
                    "numero_arete",
                    "arete_sinigan",
                    "especie",
                    "raza",
                    "sexo",
                    "fecha_nacimiento",
                    "edad_meses",
                    "peso_kg",
                    "ubicacion",
                    "estado",
                    "fecha_ingreso",
                    "fecha_compra",
                    "observaciones",
                ]
            )
            suffix = "_sinigan_v6" if use_sinigan_v6 else ""
            filename = (
                f"inventario_ganado{suffix}_{finca_id}_{datetime.now().strftime('%Y%m%d')}"
            )
            return cls._export_tabular_response(
                format_type, inventory_data, headers, filename, "Inventario"
            )

        if format_type == "pdf":
            finca = Finca.query.get(finca_id)
            owner_membership = UserFinca.query.filter_by(
                finca_id=finca_id, role="Propietario"
            ).first()
            if not owner_membership:
                owner_membership = UserFinca.query.filter_by(
                    finca_id=finca_id, role="Administrador"
                ).first()

            finca_info = {
                "name": finca.name,
                "ubication": f"{finca.municipality}, {finca.department}"
                if finca.municipality
                else "N/A",
                "owner": owner_membership.user.fullname if owner_membership else "N/A",
            }
            pdf_content = pdf_report_service.generate_inventory_pdf(
                finca.name, finca_info, inventory_data, finca_type=str(finca.type.value)
            )
            filename = f"inventario_{finca_id}.pdf"
            return {"type": "pdf", "content": pdf_content, "filename": filename}

        summary = {
            "machos": len([a for a in inventory_data if a["sexo"] == "Macho"]),
            "hembras": len([a for a in inventory_data if a["sexo"] == "Hembra"]),
            "total_vivos": len(inventory_data),
        }

        payload = {
            "report_type": "inventory",
            "schema": "sinigan_v6" if use_sinigan_v6 else "standard",
            "finca_id": finca_id,
            "total_animals": len(inventory_data),
            "date_generated": datetime.now().isoformat(),
            "animals": inventory_data,
            "summary": summary,
        }
        return {"type": "json", "payload": payload}

    @staticmethod
    def _build_sinigan_v6_movement_row(
        origin_rspp,
        origin_ruv,
        *,
        rspp_destino="",
        predio_destino="",
        fecha_movimiento="",
        tipo_movimiento="",
        estado_movimiento="",
        arete_sinigan_din="",
        numero_arete_interno="",
        numero_gsmi="",
        numero_bono_venta="",
        fecha_bono_venta="",
        ruv_vigente=None,
        comprador_nombre="",
        comprador_documento="",
        placa_vehiculo="",
        conductor_nombre="",
        conductor_documento="",
        precinto_seguridad="",
        observaciones="",
    ):
        return {
            "rspp_origen": origin_rspp,
            "rspp_destino": rspp_destino,
            "predio_destino": predio_destino,
            "fecha_movimiento": fecha_movimiento,
            "tipo_movimiento": tipo_movimiento,
            "estado_movimiento": estado_movimiento,
            "arete_sinigan_din": arete_sinigan_din,
            "numero_arete_interno": numero_arete_interno,
            "numero_gsmi": numero_gsmi,
            "numero_bono_venta": numero_bono_venta,
            "fecha_bono_venta": fecha_bono_venta,
            "ruv_vigente": origin_ruv if ruv_vigente is None else ruv_vigente,
            "comprador_nombre": comprador_nombre,
            "comprador_documento": comprador_documento,
            "placa_vehiculo": placa_vehiculo,
            "conductor_nombre": conductor_nombre,
            "conductor_documento": conductor_documento,
            "precinto_seguridad": precinto_seguridad,
            "observaciones": observaciones,
        }

    @classmethod
    def get_movements_report(
        cls,
        finca_id,
        date_from_str,
        date_to_str,
        format_type,
        movement_type,
        schema="standard",
    ):
        use_sinigan_v6 = (schema or "standard").lower() == "sinigan_v6"
        date_from = cls._parse_date(date_from_str)
        date_to = cls._parse_date(date_to_str)
        farm_ctx = cls._load_farm_regulatory_context(finca_id) if use_sinigan_v6 else None
        origin_rspp = farm_ctx["rspp_predio"] if farm_ctx else ""
        origin_ruv = farm_ctx["ruv_vigente"] if farm_ctx else ""
        movements_data = []

        # NACIMIENTOS
        if movement_type in ["births", "all"]:
            births_query = db.session.query(
                Animal.birth_date,
                Animal.record,
                Animal.sex
            ).filter(
                Animal.finca_id == finca_id, Animal.birth_date.isnot(None)
            )
            if date_from:
                births_query = births_query.filter(
                    Animal.birth_date >= date_from.date()
                )
            if date_to:
                births_query = births_query.filter(Animal.birth_date <= date_to.date())
            for animal in births_query.yield_per(1000):
                fecha_iso = animal.birth_date.isoformat() if animal.birth_date else ""
                if use_sinigan_v6:
                    movements_data.append(
                        cls._build_sinigan_v6_movement_row(
                            origin_rspp,
                            origin_ruv,
                            rspp_destino=origin_rspp,
                            predio_destino="Nacimiento en finca",
                            fecha_movimiento=fecha_iso,
                            tipo_movimiento="NACIMIENTO",
                            estado_movimiento="CERRADO",
                            numero_arete_interno=animal.record or "SIN_ARETE",
                            observaciones="Nacimiento en finca",
                        )
                    )
                else:
                    movements_data.append(
                        {
                            "fecha": fecha_iso,
                            "tipo_movimiento": "NACIMIENTO",
                            "numero_arete": animal.record or "SIN_ARETE",
                            "sexo": _enum_or_str(animal.sex),
                            "especie": "Bovino",
                            "detalle": "Nacimiento en finca",
                            "destino_origen": "Nacimiento en finca",
                            "documento_soporte": "",
                        }
                    )

        # MUERTES
        if movement_type in ["deaths", "all"]:
            deaths_query = db.session.query(
                Animal.exit_date,
                Animal.record,
                Animal.sex,
                Animal.exit_reason
            ).filter(
                Animal.finca_id == finca_id,
                or_(
                    Animal.status == "Muerto",
                    Animal.exit_reason == "Muerte",
                    Animal.exit_reason == "Deceso",
                ),
            )
            if date_from:
                deaths_query = deaths_query.filter(Animal.exit_date >= date_from.date())
            if date_to:
                deaths_query = deaths_query.filter(Animal.exit_date <= date_to.date())
            for animal in deaths_query.yield_per(1000):
                fecha_iso = animal.exit_date.isoformat() if animal.exit_date else ""
                causa = f"Causa: {animal.exit_reason or 'No especificada'}"
                if use_sinigan_v6:
                    movements_data.append(
                        cls._build_sinigan_v6_movement_row(
                            origin_rspp,
                            origin_ruv,
                            rspp_destino=origin_rspp,
                            predio_destino="Finca",
                            fecha_movimiento=fecha_iso,
                            tipo_movimiento="MUERTE",
                            estado_movimiento="CERRADO",
                            numero_arete_interno=animal.record or "SIN_ARETE",
                            observaciones=causa,
                        )
                    )
                else:
                    movements_data.append(
                        {
                            "fecha": fecha_iso,
                            "tipo_movimiento": "MUERTE",
                            "numero_arete": animal.record or "SIN_ARETE",
                            "sexo": _enum_or_str(animal.sex),
                            "especie": "Bovino",
                            "detalle": causa,
                            "destino_origen": "Finca",
                            "documento_soporte": "",
                        }
                    )

        handled_sales = set()
        dest_rspp_cache = {}

        # MOVIMIENTOS OFICIALES (AnimalMovement con Guía GSMI y SINIGAN)
        if movement_type in ["sales", "transfers", "all"]:
            from app.models.animal_movements import AnimalMovement, MovementType

            mov_filter = [
                (AnimalMovement.finca_origen_id == finca_id)
                | (AnimalMovement.finca_destino_id == finca_id)
            ]
            if movement_type == "sales":
                mov_filter.append(
                    AnimalMovement.tipo_movimiento.in_(
                        [
                            MovementType.Venta_Traslado_Externo,
                            MovementType.Venta_En_Predio,
                        ]
                    )
                )
            elif movement_type == "transfers":
                mov_filter.append(
                    AnimalMovement.tipo_movimiento == MovementType.Traslado_Interno
                )

            if date_from:
                mov_filter.append(AnimalMovement.fecha_movimiento >= date_from.date())
            if date_to:
                mov_filter.append(AnimalMovement.fecha_movimiento <= date_to.date())

            movements = (
                AnimalMovement.query.filter(*mov_filter)
                .order_by(AnimalMovement.fecha_movimiento.desc())
                .all()
            )

            for mov in movements:
                mov_status = _enum_or_str(getattr(mov, "movement_status", None)) or "RADICADO"
                tipo_str = "TRASLADO"
                if mov.tipo_movimiento == MovementType.Venta_Traslado_Externo:
                    tipo_str = "VENTA EXTERNA"
                    if mov_status not in ("BORRADOR", "ANULADO"):
                        handled_sales.add((mov.animal_id, mov.fecha_movimiento))
                elif mov.tipo_movimiento == MovementType.Venta_En_Predio:
                    tipo_str = "VENTA EN PREDIO"
                    if mov_status not in ("BORRADOR", "ANULADO"):
                        handled_sales.add((mov.animal_id, mov.fecha_movimiento))
                elif mov.tipo_movimiento == MovementType.Traslado_Interno:
                    tipo_str = "TRASLADO INTERNO"

                animal = mov.animal
                dest = mov.finca_destino_externa or (
                    mov.finca_destino.name if mov.finca_destino else "Predio"
                )
                fecha_iso = mov.fecha_movimiento.isoformat() if mov.fecha_movimiento else ""

                if use_sinigan_v6:
                    rspp_dest = mov.rpp_destino_externo or ""
                    if not rspp_dest and mov.finca_destino_id:
                        if mov.finca_destino_id not in dest_rspp_cache:
                            dest_rspp_cache[mov.finca_destino_id] = (
                                cls._load_farm_regulatory_context(mov.finca_destino_id)["rspp_predio"]
                            )
                        rspp_dest = dest_rspp_cache[mov.finca_destino_id]

                    bono_fecha = getattr(mov, "bono_venta_fecha", None)
                    movements_data.append(
                        cls._build_sinigan_v6_movement_row(
                            origin_rspp,
                            origin_ruv,
                            rspp_destino=rspp_dest,
                            predio_destino=dest,
                            fecha_movimiento=fecha_iso,
                            tipo_movimiento=tipo_str,
                            estado_movimiento=mov_status,
                            arete_sinigan_din=mov.arete_sinigan or "",
                            numero_arete_interno=animal.record if animal else "SIN_ARETE",
                            numero_gsmi=mov.guia_movilizacion or "",
                            numero_bono_venta=getattr(mov, "bono_venta_numero", None) or "",
                            fecha_bono_venta=bono_fecha.isoformat() if bono_fecha else "",
                            ruv_vigente=mov.ruv_vacunacion or origin_ruv,
                            comprador_nombre=mov.comprador or "",
                            comprador_documento=mov.comprador_nit or "",
                            placa_vehiculo=mov.placa_vehiculo or "",
                            conductor_nombre=mov.nombre_conductor or "",
                            conductor_documento=mov.cedula_conductor or "",
                            precinto_seguridad=mov.precinto_seguridad or "",
                            observaciones=mov.notes or "",
                        )
                    )
                else:
                    detalle_parts = [f"Destino: {dest}"]
                    if mov.comprador:
                        detalle_parts.append(f"Comprador: {mov.comprador}")
                    if mov.precio_venta:
                        detalle_parts.append(f"Monto: ${float(mov.precio_venta):,.0f}")

                    movements_data.append(
                        {
                            "fecha": fecha_iso,
                            "tipo_movimiento": tipo_str,
                            "numero_arete": (animal.record if animal else "SIN_ARETE"),
                            "arete_sinigan": mov.arete_sinigan or "",
                            "sexo": _enum_or_str(animal.sex) if animal else "",
                            "especie": "Bovino",
                            "detalle": " | ".join(detalle_parts),
                            "destino_origen": dest,
                            "documento_soporte": mov.guia_movilizacion or "",
                        }
                    )

        # VENTAS HISTÓRICAS LEGADAS (animales con sale_date no registrados en AnimalMovement)
        if movement_type in ["sales", "all"]:
            sales_query = db.session.query(
                Animal.id,
                Animal.sale_date,
                Animal.record,
                Animal.sex
            ).filter(
                Animal.finca_id == finca_id, Animal.sale_date.isnot(None)
            )
            if date_from:
                sales_query = sales_query.filter(Animal.sale_date >= date_from.date())
            if date_to:
                sales_query = sales_query.filter(Animal.sale_date <= date_to.date())
            for animal in sales_query.yield_per(1000):
                if (animal.id, animal.sale_date) not in handled_sales:
                    fecha_iso = animal.sale_date.isoformat() if animal.sale_date else ""
                    if use_sinigan_v6:
                        movements_data.append(
                            cls._build_sinigan_v6_movement_row(
                                origin_rspp,
                                origin_ruv,
                                predio_destino="Finca",
                                fecha_movimiento=fecha_iso,
                                tipo_movimiento="VENTA",
                                estado_movimiento="CERRADO",
                                numero_arete_interno=animal.record or "SIN_ARETE",
                                observaciones="Venta histórica de animal",
                            )
                        )
                    else:
                        movements_data.append(
                            {
                                "fecha": fecha_iso,
                                "tipo_movimiento": "VENTA",
                                "numero_arete": animal.record or "SIN_ARETE",
                                "arete_sinigan": "",
                                "sexo": _enum_or_str(animal.sex),
                                "especie": "Bovino",
                                "detalle": "Venta de animal",
                                "destino_origen": "Finca",
                                "documento_soporte": "",
                            }
                        )

        date_key = "fecha_movimiento" if use_sinigan_v6 else "fecha"
        movements_data.sort(
            key=lambda x: x[date_key] if x[date_key] else "", reverse=True
        )

        if format_type in ("csv", "xlsx"):
            headers = (
                SINIGAN_V6_MOVEMENTS_HEADERS
                if use_sinigan_v6
                else [
                    "fecha",
                    "tipo_movimiento",
                    "numero_arete",
                    "arete_sinigan",
                    "sexo",
                    "especie",
                    "detalle",
                    "destino_origen",
                    "documento_soporte",
                ]
            )
            suffix = "_sinigan_v6" if use_sinigan_v6 else ""
            filename = f"movimientos_ganado{suffix}_{finca_id}_{datetime.now().strftime('%Y%m%d')}"
            return cls._export_tabular_response(
                format_type, movements_data, headers, filename, "Movimientos"
            )

        if format_type == "pdf":
            finca = Finca.query.get(finca_id)
            owner_membership = (
                UserFinca.query.filter_by(finca_id=finca_id, role="Propietario").first()
                or UserFinca.query.filter_by(
                    finca_id=finca_id, role="Administrador"
                ).first()
            )
            finca_info = {
                "name": finca.name,
                "ubication": f"{finca.municipality}, {finca.department}"
                if finca.municipality
                else "N/A",
                "owner": owner_membership.user.fullname if owner_membership else "N/A",
            }
            pdf_content = pdf_report_service.generate_movements_pdf(
                finca.name, finca_info, movements_data, finca_type=str(finca.type.value)
            )
            return {
                "type": "pdf",
                "content": pdf_content,
                "filename": f"movimientos_{finca_id}.pdf",
            }

        summary = {
            "nacimientos": len(
                [m for m in movements_data if m["tipo_movimiento"] == "NACIMIENTO"]
            ),
            "muertes": len(
                [m for m in movements_data if m["tipo_movimiento"] == "MUERTE"]
            ),
            "ventas": len(
                [m for m in movements_data if "VENTA" in m["tipo_movimiento"]]
            ),
            "traslados": len(
                [m for m in movements_data if "TRASLADO" in m["tipo_movimiento"]]
            ),
        }

        return {
            "type": "json",
            "payload": {
                "report_type": "movements",
                "schema": "sinigan_v6" if use_sinigan_v6 else "standard",
                "finca_id": finca_id,
                "total_records": len(movements_data),
                "date_generated": datetime.now().isoformat(),
                "movements": movements_data,
                "summary": summary,
            },
        }

    @classmethod
    def get_health_report(
        cls, finca_id, date_from_str, date_to_str, format_type, health_type
    ):
        date_from = cls._parse_date(date_from_str)
        date_to = cls._parse_date(date_to_str)
        health_data = []

        # VACUNACIONES
        if health_type in ["vaccinations", "all"]:
            vacc_query = (
                db.session.query(
                    VacTable.id,
                    VacTable.vaccination_date,
                    VacTable.animal_id,
                    VacTable.dosis.label("actual_dosis"),
                    VacTable.batch_number,
                    VacTable.notes,
                    Vaccines.name.label("vaccine_name"),
                    Vaccines.dosis.label("vaccine_dosis"),
                    Vaccines.national_plan,
                    RouteAdministration.name.label("route_name"),
                    Animals.record.label("animal_record"),
                    User.fullname.label("performer_name"),
                )
                .join(Vaccines, VacTable.vaccine_id == Vaccines.id)
                .join(Animals, VacTable.animal_id == Animals.id)
                .outerjoin(
                    RouteAdministration,
                    Vaccines.route_administration_id == RouteAdministration.id,
                )
                .outerjoin(User, VacTable.performed_by == User.id)
                .filter(VacTable.finca_id == finca_id)
            )

            if date_from:
                vacc_query = vacc_query.filter(
                    VacTable.vaccination_date >= date_from.date()
                )
            if date_to:
                vacc_query = vacc_query.filter(
                    VacTable.vaccination_date <= date_to.date()
                )

            for vacc in vacc_query.all():
                health_data.append(
                    {
                        "fecha": vacc.vaccination_date.isoformat()
                        if vacc.vaccination_date
                        else "",
                        "tipo_registro": "VACUNACION",
                        "numero_arete": vacc.animal_record or "SIN_ARETE",
                        "producto": vacc.vaccine_name,
                        "dosis": vacc.actual_dosis or vacc.vaccine_dosis or "2ml",
                        "via_administracion": vacc.route_name or "Subcutánea",
                        "registro_ica": f"ICA-VAC-{vacc.id}",
                        "lote": vacc.batch_number or "N/A",
                        "veterinario": vacc.performer_name or "MVZ General",
                        "observaciones": (
                            f"Plan Sanitario Nacional: {vacc.national_plan}. "
                            if vacc.national_plan
                            else ""
                        )
                        + (vacc.notes or ""),
                    }
                )

        # TRATAMIENTOS
        if health_type in ["treatments", "all"]:
            treat_query = (
                db.session.query(
                    Treatments.treatment_date,
                    Treatments.description,
                    Treatments.dosis,
                    Treatments.observations,
                    Treatments.withdrawal_days,
                    Treatments.cost,
                    Animal.record.label("animal_record"),
                    User.fullname.label("performer_name"),
                )
                .outerjoin(Animal, Treatments.animal_id == Animal.id)
                .outerjoin(User, Treatments.performed_by == User.id)
                .filter(Treatments.finca_id == finca_id)
            )
            if date_from:
                treat_query = treat_query.filter(
                    Treatments.treatment_date >= date_from.date()
                )
            if date_to:
                treat_query = treat_query.filter(
                    Treatments.treatment_date <= date_to.date()
                )

            for treat in treat_query.yield_per(1000):
                animal_record = treat.animal_record or "SIN_ARETE"
                obs_parts = []
                if treat.observations:
                    obs_parts.append(treat.observations)
                if treat.withdrawal_days and treat.withdrawal_days > 0:
                    obs_parts.append(f"Tiempo de retiro: {treat.withdrawal_days} días")
                if treat.cost:
                    obs_parts.append(f"Costo: ${treat.cost:,.2f} COP")
                veterinario = treat.performer_name or "MVZ General"

                health_data.append(
                    {
                        "fecha": treat.treatment_date.isoformat()
                        if treat.treatment_date
                        else "",
                        "tipo_registro": "TRATAMIENTO",
                        "numero_arete": animal_record,
                        "producto": treat.description or "",
                        "dosis": treat.dosis or "",
                        "via_administracion": "N/A",
                        "registro_ica": "N/A",
                        "lote": "N/A",
                        "veterinario": veterinario,
                        "observaciones": " - ".join(obs_parts),
                    }
                )

        # CONTROLES SANITARIOS
        if health_type in ["controls", "all"]:
            control_query = (
                db.session.query(
                    Control.checkup_date,
                    Control.health_status,
                    Control.description,
                    Animal.record.label("animal_record"),
                )
                .outerjoin(Animal, Control.animal_id == Animal.id)
                .filter(Control.finca_id == finca_id)
            )
            if date_from:
                control_query = control_query.filter(
                    Control.checkup_date >= date_from.date()
                )
            if date_to:
                control_query = control_query.filter(
                    Control.checkup_date <= date_to.date()
                )

            for ctrl in control_query.yield_per(1000):
                animal_record = ctrl.animal_record or "SIN_ARETE"
                status_str = str(ctrl.health_status.value) if hasattr(ctrl.health_status, 'value') else str(ctrl.health_status)
                health_data.append(
                    {
                        "fecha": ctrl.checkup_date.isoformat()
                        if ctrl.checkup_date
                        else "",
                        "tipo_registro": "CONTROL_SANITARIO",
                        "numero_arete": animal_record,
                        "producto": f"Control Físico - Estado: {status_str}",
                        "dosis": "N/A",
                        "via_administracion": "N/A",
                        "registro_ica": "N/A",
                        "lote": "N/A",
                        "veterinario": "MVZ General",
                        "observaciones": ctrl.description or "Chequeo de rutina",
                    }
                )

        health_data.sort(key=lambda x: x["fecha"] if x["fecha"] else "", reverse=True)

        if format_type in ("csv", "xlsx"):
            headers = [
                "fecha",
                "tipo_registro",
                "numero_arete",
                "producto",
                "dosis",
                "via_administracion",
                "registro_ica",
                "lote",
                "veterinario",
                "observaciones",
            ]
            filename = f"sanidad_ganado_{finca_id}_{datetime.now().strftime('%Y%m%d')}"
            return cls._export_tabular_response(
                format_type, health_data, headers, filename, "Sanidad"
            )

        if format_type == "pdf":
            finca = Finca.query.get(finca_id)
            owner_membership = (
                UserFinca.query.filter_by(finca_id=finca_id, role="Propietario").first()
                or UserFinca.query.filter_by(
                    finca_id=finca_id, role="Administrador"
                ).first()
            )
            finca_info = {
                "name": finca.name,
                "ubication": f"{finca.municipality}, {finca.department}"
                if finca.municipality
                else "N/A",
                "owner": owner_membership.user.fullname if owner_membership else "N/A",
            }
            pdf_content = pdf_report_service.generate_health_pdf(
                finca.name, finca_info, health_data, finca_type=str(finca.type.value)
            )
            return {
                "type": "pdf",
                "content": pdf_content,
                "filename": f"sanidad_{finca_id}.pdf",
            }

        summary = {
            "vacunaciones": len(
                [h for h in health_data if h["tipo_registro"] == "VACUNACION"]
            ),
            "tratamientos": len(
                [h for h in health_data if h["tipo_registro"] == "TRATAMIENTO"]
            ),
            "controles": len(
                [h for h in health_data if h["tipo_registro"] == "CONTROL_SANITARIO"]
            ),
        }

        return {
            "type": "json",
            "payload": {
                "report_type": "health",
                "finca_id": finca_id,
                "total_records": len(health_data),
                "date_generated": datetime.now().isoformat(),
                "health_records": health_data,
                "summary": summary,
            },
        }
