"""Filtros inteligentes y búsqueda multi-token para consultas de ``Animals``."""

from datetime import date, timedelta

from sqlalchemy import String, case, cast, func, select

from app import db

_SMART_FILTER_KEYS = ("is_pregnant", "is_lactating", "destetar", "bajo_peso")


class AnimalQueryMixin:
    """Agrupa filtros inteligentes de inventario y búsqueda multi-tabla."""

    @classmethod
    def _apply_smart_filters(cls, query, custom_filters):
        """Aplica filtros inteligentes del inventario (`is_pregnant`, `destetar`, `bajo_peso`)."""
        if "is_pregnant" in custom_filters:
            val = custom_filters["is_pregnant"]
            if str(val).lower() in ("true", "1", "yes"):
                query = query.filter(cls.is_pregnant == True)  # noqa: E712
            elif str(val).lower() in ("false", "0", "no"):
                query = query.filter(cls.is_pregnant == False)  # noqa: E712

        if "is_lactating" in custom_filters:
            val = custom_filters["is_lactating"]
            if str(val).lower() in ("true", "1", "yes"):
                query = query.filter(cls.is_lactating == True)  # noqa: E712
            elif str(val).lower() in ("false", "0", "no"):
                query = query.filter(cls.is_lactating == False)  # noqa: E712

        if "destetar" in custom_filters and str(custom_filters["destetar"]).lower() in (
            "true",
            "1",
            "yes",
        ):
            # Ventana de destete: 200-250 días de edad (7-8 meses, KB MAN-001).
            today = date.today()
            query = query.filter(
                cls.birth_date >= today - timedelta(days=250),
                cls.birth_date <= today - timedelta(days=200),
            )

        if "bajo_peso" in custom_filters:
            from app.models.breed_growth_standards import BreedGrowthStandard

            bind = db.session.get_bind()
            if bind.dialect.name == "postgresql":
                age_days = func.current_date() - cls.birth_date
            else:
                age_days = func.julianday(func.current_date()) - func.julianday(
                    cls.birth_date
                )
            age_months = age_days / 30.44
            sex_str = cast(cls.sex, String)

            bgs = BreedGrowthStandard.__table__
            lo = (
                select(bgs.c.min_weight_kg, bgs.c.age_months)
                .where(
                    bgs.c.breed_id == cls.breeds_id,
                    bgs.c.sex == sex_str,
                    bgs.c.age_months <= age_months,
                )
                .order_by(bgs.c.age_months.desc())
                .limit(1)
            )
            hole = (
                select(bgs.c.min_weight_kg, bgs.c.age_months)
                .where(
                    bgs.c.breed_id == cls.breeds_id,
                    bgs.c.sex == sex_str,
                    bgs.c.age_months >= age_months,
                )
                .order_by(bgs.c.age_months.asc())
                .limit(1)
            )
            min_w = case(
                (lo.c.age_months == hole.c.age_months, lo.c.min_weight_kg),
                else_=lo.c.min_weight_kg
                + (hole.c.min_weight_kg - lo.c.min_weight_kg)
                * (
                    (age_months - lo.c.age_months)
                    / func.nullif(hole.c.age_months - lo.c.age_months, 0)
                ),
            )
            query = query.filter(cls.weight > 0, cls.weight < min_w)

        return query

    @classmethod
    def get_namespace_query(
        cls,
        filters=None,
        search=None,
        search_type="auto",
        sort_by=None,
        sort_order="asc",
        page=None,
        per_page=None,
        include_relations=False,
    ):
        custom_filters = {}
        if filters:
            for k in _SMART_FILTER_KEYS:
                if k in filters:
                    custom_filters[k] = filters.pop(k)

        search_str = str(search).strip() if search else ""

        query = super().get_namespace_query(
            filters,
            None,  # Búsqueda multi-tabla y multi-token manejada abajo
            search_type,
            sort_by,
            sort_order,
            None,
            None,
            include_relations,
        )

        query = cls._apply_smart_filters(query, custom_filters)

        if search_str:
            from sqlalchemy import String as sa_String, and_, cast as sa_cast, or_

            from app.models.breeds import Breeds
            from app.models.species import Species

            query = query.outerjoin(Breeds, cls.breeds_id == Breeds.id).outerjoin(
                Species, Breeds.species_id == Species.id
            )

            tokens = [t.strip() for t in search_str.split() if t.strip()]
            token_conditions = []

            for token in tokens:
                per_token_or = [
                    cls.record.ilike(f"%{token}%"),
                    sa_cast(cls.sex, sa_String).ilike(f"%{token}%"),
                    sa_cast(cls.status, sa_String).ilike(f"%{token}%"),
                    sa_cast(cls.birth_date, sa_String).ilike(f"%{token}%"),
                    Breeds.name.ilike(f"%{token}%"),
                    Species.name.ilike(f"%{token}%"),
                ]
                for attr_name in ("qr_code", "nfc_uid", "lf_tag_code", "exit_reason"):
                    col = getattr(cls, attr_name, None)
                    if col is not None:
                        per_token_or.append(col.ilike(f"%{token}%"))

                clean_num = token.lstrip("#").strip()
                if clean_num.isdigit():
                    try:
                        per_token_or.append(cls.id == int(clean_num))
                    except Exception:
                        pass
                token_conditions.append(or_(*per_token_or))

            if token_conditions:
                query = query.filter(and_(*token_conditions))

        if page and per_page:
            query = query.paginate(page=page, per_page=per_page, error_out=False)

        return query
