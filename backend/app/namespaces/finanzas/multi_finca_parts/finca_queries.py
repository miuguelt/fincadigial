"""Handlers de consulta multi-finca (`/my-fincas`, `/current`, `/check-access`, `/compare-kpis`)."""

import logging

from flask_jwt_extended import get_jwt

from app.models import Finca, UserFinca
from app.namespaces.finanzas.multi_finca_parts.helpers import parse_jwt_user_id
from app.utils.response_handler import APIResponse

logger = logging.getLogger("app.namespaces.finanzas.multi_finca_namespace")


def handle_list_my_fincas():
    """Lista todas las fincas activas del usuario autenticado."""
    try:
        user_id, err = parse_jwt_user_id()
        if err:
            return err

        fincas = UserFinca.get_user_fincas(user_id, active_only=True)
        for item in fincas:
            finca = Finca.query.get(item["finca_id"])
            if finca:
                item["finca_logo"] = finca.logo_url
                item["department"] = finca.department
                item["municipality"] = finca.municipality

        return APIResponse.success(
            message="Fincas obtenidas exitosamente",
            data={
                "fincas": fincas,
                "count": len(fincas),
                "is_multi_finca": len(fincas) > 1,
            },
        )
    except Exception as exc:
        logger.error(f"Error al listar fincas: {exc}", exc_info=True)
        return APIResponse.error(
            "Error al obtener fincas", details={"error": str(exc)}, status_code=500
        )


def handle_get_current_finca():
    """Obtiene la finca activa/principal y compara consistencia con el JWT."""
    try:
        user_id, err = parse_jwt_user_id()
        if err:
            return err

        jwt_data = get_jwt()
        active_finca = UserFinca.get_active_finca(user_id)
        if not active_finca:
            return APIResponse.error("No tiene finca asignada", status_code=404)

        jwt_finca_id = jwt_data.get("finca_id")
        return APIResponse.success(
            message="Finca actual obtenida",
            data={
                **active_finca,
                "jwt_finca_id": jwt_finca_id,
                "consistent": jwt_finca_id == active_finca["finca_id"],
            },
        )
    except Exception as exc:
        logger.error(f"Error al obtener finca actual: {exc}", exc_info=True)
        return APIResponse.error(
            "Error al obtener finca actual",
            details={"error": str(exc)},
            status_code=500,
        )


def handle_check_access(finca_id: int):
    """Verifica si el usuario autenticado tiene acceso a ``finca_id``."""
    try:
        user_id, err = parse_jwt_user_id()
        if err:
            return err

        has_access = UserFinca.has_access(user_id, finca_id)
        role = UserFinca.get_role_in_finca(user_id, finca_id) if has_access else None
        active_finca = UserFinca.get_active_finca(user_id)
        is_active = active_finca and active_finca["finca_id"] == finca_id

        return APIResponse.success(
            message="Verificación completada",
            data={
                "finca_id": finca_id,
                "has_access": has_access,
                "role": role,
                "is_active_finca": is_active,
            },
        )
    except Exception as exc:
        logger.error(f"Error al verificar acceso: {exc}", exc_info=True)
        return APIResponse.error(
            "Error al verificar acceso", details={"error": str(exc)}, status_code=500
        )


def handle_compare_kpis():
    """Retorna el reporte comparativo de KPIs entre las fincas del usuario."""
    try:
        user_id, err = parse_jwt_user_id()
        if err:
            return err

        from app.services.finca_kpis import get_user_fincas_report

        return APIResponse.success(
            message="KPIs comparativos generados exitosamente",
            data=get_user_fincas_report(user_id),
        )
    except Exception as exc:
        logger.error(f"Error comparando KPIs: {exc}", exc_info=True)
        return APIResponse.error(
            "Error al comparar KPIs", details={"error": str(exc)}, status_code=500
        )
