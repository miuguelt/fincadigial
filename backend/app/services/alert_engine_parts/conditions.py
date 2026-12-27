"""Evaluación determinista de condiciones y lectura de parámetros de alertas."""

from datetime import date as py_date


def get_param(key: str) -> float | None:
    """Lee un parámetro numérico de alerta configurado en SystemContent."""
    from app.models.system_content import SystemContent

    entry = SystemContent.get_by_key(f"param.alert.{key}")
    if entry:
        try:
            return float(entry.content)
        except (ValueError, TypeError):
            pass
    return None


def get_param_int(engine, key: str) -> int | None:
    """Lee un parámetro entero de alerta respetando overrides en el motor."""
    value = engine._get_param(key)
    return int(value) if value is not None else None


def _compare(operator: str, left, right) -> bool:
    if operator == ">=":
        return left >= right
    if operator == "<=":
        return left <= right
    if operator == ">":
        return left > right
    if operator == "<":
        return left < right
    return left == right


def check_condition(current_val, condition_str: str) -> bool:
    """Evalúa una condición textual (fecha ISO, número o cadena exacta)."""
    if current_val is None:
        return False

    raw = condition_str.strip()
    target_val_str = raw
    operator = "=="

    for prefix, op in (
        (">=", ">="),
        ("<=", "<="),
        (">", ">"),
        ("<", "<"),
        ("=", "=="),
    ):
        if raw.startswith(prefix):
            operator = op
            target_val_str = raw[len(prefix) :]
            break

    target_val_str = target_val_str.strip()

    try:
        target_date = py_date.fromisoformat(target_val_str)
        cur_date = None
        if isinstance(current_val, py_date):
            cur_date = current_val
        elif isinstance(current_val, str):
            cur_date = py_date.fromisoformat(current_val)
        if cur_date:
            return _compare(operator, cur_date, target_date)
    except Exception:
        pass

    try:
        return _compare(operator, float(current_val), float(target_val_str))
    except (ValueError, TypeError):
        return str(current_val) == target_val_str
