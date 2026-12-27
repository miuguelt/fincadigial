"""Serialización JSON para namespaces y contexto semántico para IA."""

from datetime import date, datetime
import enum as _enum
import logging

logger = logging.getLogger(__name__)

SENSITIVE_FIELDS = frozenset(
    {
        "password_hash",
        "password",
        "token",
        "secret_key",
        "private_key",
        "apiKey",
    }
)


def build_ai_context(instance, include_relations: bool = True, depth: int = 1) -> str:
    """Genera una representación semántica compacta del modelo para prompts de IA."""
    entity_name = instance.__class__.__name__
    if entity_name.endswith("s") and not entity_name.endswith("ss"):
        entity_name = entity_name[:-1]

    identity = f"ID {instance.id}"
    if hasattr(instance, "record"):
        identity = f"registro '{instance.record}'"
    elif hasattr(instance, "name"):
        identity = f"'{instance.name}'"

    context_parts = [f"{entity_name} {identity}"]
    fields_to_include = (
        instance._namespace_fields
        if instance._namespace_fields
        else [col.name for col in instance.__table__.columns]
    )
    ignored_fields = {"id", "created_at", "updated_at", "password_hash"}

    field_descriptions = []
    for field_raw in fields_to_include:
        field = str(field_raw)
        if field in ignored_fields or field.endswith("_id"):
            continue
        value = getattr(instance, field, None)
        if value is None:
            continue
        if isinstance(value, (date, datetime)):
            val_str = value.isoformat()
        elif isinstance(value, _enum.Enum):
            val_str = value.value
        else:
            val_str = str(value)
        field_descriptions.append(f"{field.replace('_', ' ')}: {val_str}")

    if field_descriptions:
        context_parts.append(
            f"con las siguientes características: {', '.join(field_descriptions)}."
        )

    if include_relations and depth > 0 and hasattr(instance, "_namespace_relations"):
        rel_summaries = []
        namespace_rels = getattr(instance, "_namespace_relations", {})
        for rel_name_raw in namespace_rels.keys():
            rel_name = str(rel_name_raw)
            if not hasattr(instance, rel_name):
                continue
            rel_obj = getattr(instance, rel_name)
            if rel_obj is None:
                continue
            try:
                if hasattr(rel_obj, "all"):
                    count = rel_obj.count()
                    if count > 0:
                        rel_summaries.append(f"tiene {count} {rel_name}")
                elif isinstance(rel_obj, list):
                    if len(rel_obj) > 0:
                        rel_summaries.append(f"tiene {len(rel_obj)} {rel_name}")
                else:
                    rel_identity = f"id {rel_obj.id}"
                    if hasattr(rel_obj, "name"):
                        rel_identity = rel_obj.name
                    elif hasattr(rel_obj, "record"):
                        rel_identity = rel_obj.record
                    rel_summaries.append(
                        f"está relacionado con {rel_name} '{rel_identity}'"
                    )
            except Exception:
                continue
        if rel_summaries:
            context_parts.append(f"Actualmente {' y '.join(rel_summaries)}.")

    return " ".join(context_parts)


def to_namespace_dict(
    instance, include_relations: bool = False, depth: int = 1, fields=None
) -> dict:
    """Serializa el modelo a diccionario JSON incluyendo ``version_id`` en salida completa."""
    from app.utils.json_utils import JSONEncoder

    if fields is None:
        if hasattr(instance, "_namespace_fields") and instance._namespace_fields:
            target_fields = [
                f for f in instance._namespace_fields if f not in SENSITIVE_FIELDS
            ]
        else:
            target_fields = [
                col.name
                for col in instance.__table__.columns
                if col.name not in SENSITIVE_FIELDS
            ]
    else:
        target_fields = [f for f in fields if f not in SENSITIVE_FIELDS]

    if (
        fields is None
        and "version_id" not in target_fields
        and "version_id" in instance.__table__.columns
    ):
        target_fields = [*target_fields, "version_id"]

    data = {
        field: JSONEncoder.serialize(getattr(instance, field, None))
        for field in target_fields
    }

    if include_relations and depth > 0:
        for rel_name, cfg in instance._namespace_relations.items():
            if not hasattr(instance, rel_name):
                continue
            rel_obj = getattr(instance, rel_name)
            rel_fields = cfg.get("fields")
            try:
                if rel_obj is None:
                    data[rel_name] = None
                elif hasattr(rel_obj, "all"):
                    data[rel_name] = [
                        item.to_namespace_dict(
                            include_relations=False,
                            depth=depth - 1,
                            fields=rel_fields,
                        )
                        for item in rel_obj.limit(50)
                    ]
                elif isinstance(rel_obj, list):
                    data[rel_name] = [
                        item.to_namespace_dict(
                            include_relations=False,
                            depth=depth - 1,
                            fields=rel_fields,
                        )
                        for item in rel_obj
                    ]
                else:
                    data[rel_name] = rel_obj.to_namespace_dict(
                        include_relations=False,
                        depth=depth - 1,
                        fields=rel_fields,
                    )
            except Exception as exc:
                logger.debug(
                    "Error serializando relación %s en %s: %s",
                    rel_name,
                    instance.__class__.__name__,
                    exc,
                )
                data[rel_name] = None
    return data
