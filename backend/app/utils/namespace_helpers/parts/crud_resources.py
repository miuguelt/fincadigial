"""Fachada compacta de registro CRUD que delega en ``list_handlers`` y ``detail_handlers``."""

from typing import Any

from flask_restx import Resource

from app.utils.namespace_helpers.parts.detail_handlers import (
    _handle_detail_delete,
    _handle_detail_get,
    _handle_detail_write,
)
from app.utils.namespace_helpers.parts.list_handlers import (
    _handle_list_get,
    _handle_list_post,
)
from app.utils.rbac import require_permission

__all__ = [
    "_handle_list_get",
    "_handle_list_post",
    "_handle_detail_get",
    "_handle_detail_write",
    "_handle_detail_delete",
    "register_list_and_detail_resources",
]


def register_list_and_detail_resources(ns, ctx) -> None:
    """Registra recursos de listado y detalle con sus métodos HTTP estándar."""
    name = ctx.name
    entity = ctx.entity
    maybe_rate_limit = ctx.maybe_rate_limit

    create_doc_kwargs: dict[str, Any] = {
        "id": "create_" + name,
        "description": "Crear nuevo registro",
    }
    if ctx.is_public_create:
        create_doc_kwargs["security"] = []
        create_doc_kwargs["responses"] = {
            "201": "Recurso creado",
            "400": "Datos inválidos",
            "409": "Conflicto de unicidad",
            "500": "Error interno del servidor",
        }

    class ModelListResource(Resource):
        @ns.doc(
            "list_" + name,
            description="Listar registros con filtros y paginación (caché ligera / export / selección de campos)",
        )
        @require_permission(entity, "read")
        @maybe_rate_limit
        def get(self):
            return _handle_list_get(ctx)

        @maybe_rate_limit
        @ns.doc(
            "head_list_" + name,
            description="HEAD listado: devuelve solo headers (ETag, status) sin cuerpo",
        )
        def head(self):
            resp = self.get()
            if isinstance(resp, tuple):
                return ("", resp[1], resp[2]) if len(resp) == 3 else ("", resp[1])
            return "", 200

        @ns.doc(**create_doc_kwargs)
        @ns.expect(ctx.input_model, validate=False)
        @require_permission(entity, "create")
        @maybe_rate_limit
        def post(self):
            return _handle_list_post(ctx)

    class ModelDetailResource(Resource):
        @ns.doc(
            "get_" + name,
            description="Obtener detalle por ID (soporta include_relations)",
        )
        @require_permission(entity, "read")
        @maybe_rate_limit
        def get(self, record_id: int):
            return _handle_detail_get(ctx, record_id)

        @ns.doc("update_" + name, description="Actualizar registro (reemplazo completo)")
        @ns.expect(ctx.input_model, validate=False)
        @require_permission(entity, "update")
        @maybe_rate_limit
        def put(self, record_id: int):
            return _handle_detail_write(ctx, record_id, is_patch=False)

        if ctx.enable_patch:

            @ns.doc("patch_" + name, description="Actualizar parcialmente registro")
            @ns.expect(ctx.input_model, validate=False)
            @require_permission(entity, "update")
            @maybe_rate_limit
            def patch(self, record_id: int):
                return _handle_detail_write(ctx, record_id, is_patch=True)

        @ns.doc("delete_" + name, description="Eliminar registro")
        @require_permission(entity, "delete")
        @maybe_rate_limit
        def delete(self, record_id: int):
            return _handle_detail_delete(ctx, record_id)

        @maybe_rate_limit
        @ns.doc("head_" + name, description="HEAD detalle: solo headers y estado")
        def head(self, record_id: int):
            resp = self.get(record_id)
            if isinstance(resp, tuple) and len(resp) >= 2:
                return ("", resp[1], resp[2]) if len(resp) == 3 else ("", resp[1])
            return "", 200

    ns.add_resource(ModelListResource, "/", "")
    ns.add_resource(ModelDetailResource, "/<int:record_id>")
    ns._model_list_resource = ModelListResource
    ns._model_detail_resource = ModelDetailResource
