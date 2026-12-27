"""Modelos Swagger (flask-restx) del namespace multi-finca."""

from flask_restx import fields


def register_multi_finca_models(multi_finca_ns) -> dict:
    """Registra y retorna los modelos Swagger en ``multi_finca_ns``."""
    finca_summary_model = multi_finca_ns.model(
        "FincaSummary",
        {
            "id": fields.Integer(description="ID de la relación user_finca"),
            "finca_id": fields.Integer(description="ID de la finca"),
            "finca_name": fields.String(description="Nombre de la finca"),
            "finca_type": fields.String(description="Tipo: Educativa o Tradicional"),
            "role": fields.String(description="Rol del usuario en la finca"),
            "is_active": fields.Boolean(description="Si la relación está activa"),
            "is_primary": fields.Boolean(description="Si es la finca activa/primary"),
        },
    )

    switch_finca_model = multi_finca_ns.model(
        "SwitchFincaRequest",
        {
            "finca_id": fields.Integer(
                required=True, description="ID de la finca a activar"
            ),
        },
    )

    current_finca_model = multi_finca_ns.model(
        "CurrentFincaResponse",
        {
            "finca_id": fields.Integer(description="ID de la finca activa"),
            "finca_name": fields.String(description="Nombre de la finca"),
            "finca_type": fields.String(description="Tipo de finca"),
            "role": fields.String(description="Rol actual en la finca"),
        },
    )

    switch_response_model = multi_finca_ns.model(
        "SwitchFincaResponse",
        {
            "message": fields.String(description="Mensaje de éxito"),
            "finca": fields.Nested(
                finca_summary_model, description="Datos de la finca activada"
            ),
            "access_token": fields.String(description="Nuevo token JWT"),
        },
    )

    create_finca_model = multi_finca_ns.model(
        "CreateFincaRequest",
        {
            "name": fields.String(
                required=True,
                description="Nombre de la finca",
                example="Mi Nueva Finca",
            ),
            "type": fields.String(
                required=True,
                description="Tipo: Educativa o Tradicional",
                example="Tradicional",
            ),
            "nit": fields.String(
                required=False, description="NIT de la finca", example="123456789-0"
            ),
            "department": fields.String(
                required=False, description="Departamento", example="Santander"
            ),
            "municipality": fields.String(
                required=False, description="Municipio", example="Bucaramanga"
            ),
            "address": fields.String(
                required=False, description="Dirección", example="Vereda El Carmen"
            ),
        },
    )

    create_finca_response = multi_finca_ns.model(
        "CreateFincaResponse",
        {
            "finca_id": fields.Integer(description="ID de la nueva finca"),
            "finca_name": fields.String(description="Nombre de la finca"),
            "finca_type": fields.String(description="Tipo de finca"),
            "role": fields.String(description="Rol asignado al usuario creador"),
            "message": fields.String(description="Mensaje informativo"),
        },
    )

    invite_model = multi_finca_ns.model(
        "InviteUserRequest",
        {
            "user_id": fields.Integer(
                required=False, description="ID del usuario a invitar"
            ),
            "email": fields.String(
                required=False, description="Email del usuario a invitar"
            ),
            "finca_id": fields.Integer(required=True, description="ID de la finca"),
            "role": fields.String(
                required=True, description="Rol a asignar en la finca"
            ),
        },
    )

    return {
        "finca_summary_model": finca_summary_model,
        "switch_finca_model": switch_finca_model,
        "current_finca_model": current_finca_model,
        "switch_response_model": switch_response_model,
        "create_finca_model": create_finca_model,
        "create_finca_response": create_finca_response,
        "invite_model": invite_model,
    }
