"""Motor de construcción de árboles genealógicos con soporte Ahnentafel y métricas."""

from __future__ import annotations

import time
import sqlalchemy as sa

from app import db
from app.models.animals import Animals
from app.models.animal_images import AnimalImages
from app.models.breeds import Breeds
from app.utils.file_storage import get_public_url, refresh_public_file_url
from app.utils.pedigree_cache import (
    _cache_key,
    _cache_timeout,
    _safe_cache_delete,
    _safe_cache_get,
    _safe_cache_set,
    invalidate_all_animal_trees,
    invalidate_animal_tree_cache_for,
    invalidate_finca_tree_cache,
    register_pedigree_cache_listeners,
)
from app.utils.pedigree_metrics import (
    PedigreeLinks,
    build_ancestor_slots,
    build_descendant_graph,
    compute_ancestor_metrics,
    compute_descendant_metrics,
    compute_wright_inbreeding,
)
from app.utils.tenant_context import apply_tenant_filter, get_current_finca_id

register_pedigree_cache_listeners()

_MAX_TREE_DEPTH = 12

_ANIMAL_TREE_COLUMNS = (
    Animals.id,
    Animals.record,
    Animals.birth_date,
    Animals.sex,
    Animals.status,
    Animals.breeds_id,
    Animals.idFather,
    Animals.idMother,
    Animals.idFatherFather,
    Animals.idFatherMother,
    Animals.idMotherFather,
    Animals.idMotherMother,
)


def _clamp_depth(max_depth: int) -> int:
    try:
        return max(0, min(int(max_depth), _MAX_TREE_DEPTH))
    except (TypeError, ValueError):
        return 5


def _enum_text(val) -> str | None:
    if val is None:
        return None
    return str(getattr(val, "value", val))


def _resolve_image_url(path: str | None) -> str | None:
    if not path:
        return None
    if path.startswith(("http://", "https://")):
        return path
    try:
        return get_public_url(path)
    except Exception:
        return path


def _refresh_cached_tree(cached: dict) -> dict:
    """Re-firma URLs públicas de imágenes en hits de caché sin consultar la BD."""
    nodes = cached.get("nodes")
    if not isinstance(nodes, dict):
        return cached
    refreshed_nodes = {}
    for nid, node in nodes.items():
        if isinstance(node, dict) and node.get("primary_image_url"):
            copy_node = dict(node)
            try:
                copy_node["primary_image_url"] = refresh_public_file_url(
                    copy_node["primary_image_url"]
                )
            except Exception:
                pass
            refreshed_nodes[nid] = copy_node
        else:
            refreshed_nodes[nid] = node
    result = dict(cached)
    result["nodes"] = refreshed_nodes
    return result


def _serialize(
    animal: Animals,
    fields: list[str] | None = None,
    breeds_map: dict[int, dict] | None = None,
    images_map: dict[int, str] | None = None,
) -> dict:
    if not animal:
        return {}
    breed_obj = breeds_map.get(animal.breeds_id) if breeds_map and animal.breeds_id else None
    birth_val = getattr(animal, "birth_date", None)
    base = {
        "id": animal.id,
        "record": animal.record,
        "name": getattr(animal, "name", None),
        "birth_date": birth_val.isoformat() if birth_val else None,
        "sex": _enum_text(getattr(animal, "sex", None)),
        "status": _enum_text(getattr(animal, "status", None)),
        "breeds_id": animal.breeds_id,
        "breed": breed_obj,
        "idFather": animal.idFather,
        "idMother": animal.idMother,
        "idFatherFather": getattr(animal, "idFatherFather", None),
        "idFatherMother": getattr(animal, "idFatherMother", None),
        "idMotherFather": getattr(animal, "idMotherFather", None),
        "idMotherMother": getattr(animal, "idMotherMother", None),
        "primary_image_url": images_map.get(animal.id) if images_map else None,
    }
    if not fields:
        return base
    return {k: base.get(k) for k in fields if k in base}


def _load_breed_metadata(animals_map: dict[int, Animals]) -> tuple[dict[int, dict], dict[int, int]]:
    breed_ids = list({a.breeds_id for a in animals_map.values() if a.breeds_id is not None})
    breeds_map: dict[int, dict] = {}
    species_by_breed: dict[int, int] = {}
    if not breed_ids:
        return breeds_map, species_by_breed
    try:
        rows = (
            db.session.query(Breeds.id, Breeds.name, Breeds.species_id)
            .filter(Breeds.id.in_(breed_ids))
            .all()
        )
        for bid, bname, sid in rows:
            breeds_map[bid] = {"id": bid, "name": bname}
            species_by_breed[bid] = sid
    except Exception:
        pass
    return breeds_map, species_by_breed


def _load_primary_images(animal_ids: list[int], fields: list[str] | None) -> dict[int, str]:
    if not animal_ids or (fields is not None and "primary_image_url" not in fields):
        return {}
    images_map: dict[int, str] = {}
    try:
        rows = (
            db.session.query(
                AnimalImages.animal_id,
                AnimalImages.filepath,
                AnimalImages.thumbnail_path,
            )
            .filter(
                AnimalImages.animal_id.in_(animal_ids),
                AnimalImages.is_deleted.is_(False),
            )
            .order_by(
                AnimalImages.animal_id.asc(),
                AnimalImages.is_primary.desc(),
                AnimalImages.created_at.desc(),
                AnimalImages.id.desc(),
            )
            .all()
        )
        for aid, filepath, thumb_path in rows:
            if aid not in images_map:
                url = _resolve_image_url(thumb_path or filepath)
                if url:
                    images_map[aid] = url
    except Exception:
        pass
    return images_map


def _build_summary_and_examples(
    label: str,
    root_id: int,
    animals_map: dict[int, Animals],
    edges: list[dict],
    species_by_breed: dict[int, int],
) -> tuple[dict, dict]:
    sex_counts: dict[str, int] = {"Macho": 0, "Hembra": 0, "Unknown": 0}
    species_counts: dict[str, int] = {}
    for animal in animals_map.values():
        sex = _enum_text(getattr(animal, "sex", None))
        sex_counts[sex if sex in ("Macho", "Hembra") else "Unknown"] += 1
        sid = species_by_breed.get(animal.breeds_id)
        sp_key = str(sid) if sid is not None else "Unknown"
        species_counts[sp_key] = species_counts.get(sp_key, 0) + 1

    edge_examples_by_sex: dict[str, list[dict]] = {"Macho": [], "Hembra": [], "Unknown": []}
    edge_examples_by_species: dict[str, list[dict]] = {}
    for edge in edges:
        src = animals_map.get(edge.get("from"))
        if not src:
            continue
        raw_sex = _enum_text(getattr(src, "sex", None))
        src_sex = raw_sex if raw_sex in ("Macho", "Hembra") else "Unknown"
        item = {"from": edge.get("from"), "to": edge.get("to"), "relation": edge.get("relation")}
        if len(edge_examples_by_sex[src_sex]) < 5:
            edge_examples_by_sex[src_sex].append(item)
        sid = species_by_breed.get(src.breeds_id)
        sp_key = str(sid) if sid is not None else "Unknown"
        examples = edge_examples_by_species.setdefault(sp_key, [])
        if len(examples) < 5:
            examples.append(item)

    species_desc = ", ".join(f"{k}:{v}" for k, v in species_counts.items())
    summary_text = (
        f"Árbol de {label} (root={root_id}): nodos={len(animals_map)}, edges={len(edges)}; "
        f"sexo: Macho={sex_counts['Macho']}, Hembra={sex_counts['Hembra']}, Unknown={sex_counts['Unknown']}; "
        f"especies={species_desc}"
    )
    summary = {
        "text": summary_text,
        "sex": sex_counts,
        "species": species_counts,
        "relations": {
            "father": sum(1 for e in edges if e.get("relation") == "father"),
            "mother": sum(1 for e in edges if e.get("relation") == "mother"),
        },
    }
    edge_examples = {"bySex": edge_examples_by_sex, "bySpecies": edge_examples_by_species}
    return summary, edge_examples


def _animal_links(animal: Animals) -> PedigreeLinks:
    return PedigreeLinks(
        father_id=animal.idFather,
        mother_id=animal.idMother,
        father_father_id=getattr(animal, "idFatherFather", None),
        father_mother_id=getattr(animal, "idFatherMother", None),
        mother_father_id=getattr(animal, "idMotherFather", None),
        mother_mother_id=getattr(animal, "idMotherMother", None),
    )


def build_ancestor_tree(
    root_id: int, max_depth: int = 5, fields: list[str] | None = None
) -> dict:
    """Construye árbol de ancestros con ranuras Ahnentafel, respaldo de abuelos y caché por finca."""
    clamped_depth = _clamp_depth(max_depth)
    finca_id = get_current_finca_id()
    key = _cache_key("ancestors", root_id, clamped_depth, fields, finca_id=finca_id)
    cached = _safe_cache_get(key)
    if cached:
        return _refresh_cached_tree(cached)

    root = (
        apply_tenant_filter(db.session.query(*_ANIMAL_TREE_COLUMNS), Animals)
        .filter(Animals.id == root_id, Animals.is_deleted.is_(False))
        .first()
    )
    if not root:
        return {
            "rootId": root_id,
            "nodes": {},
            "edges": [],
            "pedigree_slots": {},
            "depth": 0,
            "counts": {"nodes": 0, "edges": 0},
            "metrics": compute_ancestor_metrics({}, clamped_depth, 0.0, False),
        }

    animals_by_id: dict[int, Animals] = {root.id: root}
    min_gen_seen: dict[int, int] = {root.id: 0}
    frontier: dict[int, int] = {root.id: 0}

    while frontier:
        next_frontier: dict[int, int] = {}
        to_fetch: set[int] = set()

        for aid, gen in frontier.items():
            animal = animals_by_id.get(aid)
            if not animal or gen >= clamped_depth:
                continue
            direct_refs = (animal.idFather, animal.idMother)
            for pid in direct_refs:
                if pid and gen + 1 < min_gen_seen.get(pid, clamped_depth + 1):
                    min_gen_seen[pid] = gen + 1
                    next_frontier[pid] = gen + 1
                    if pid not in animals_by_id:
                        to_fetch.add(pid)
            if gen + 2 <= clamped_depth:
                gp_refs = (
                    getattr(animal, "idFatherFather", None),
                    getattr(animal, "idFatherMother", None),
                    getattr(animal, "idMotherFather", None),
                    getattr(animal, "idMotherMother", None),
                )
                for gpid in gp_refs:
                    if gpid and gen + 2 < min_gen_seen.get(gpid, clamped_depth + 1):
                        min_gen_seen[gpid] = gen + 2
                        next_frontier[gpid] = gen + 2
                        if gpid not in animals_by_id:
                            to_fetch.add(gpid)

        if to_fetch:
            fetched = (
                apply_tenant_filter(db.session.query(*_ANIMAL_TREE_COLUMNS), Animals)
                .filter(Animals.id.in_(list(to_fetch)), Animals.is_deleted.is_(False))
                .all()
            )
            for parent in fetched:
                animals_by_id[parent.id] = parent

        frontier = {pid: gen for pid, gen in next_frontier.items() if pid in animals_by_id}

    links_by_id = {aid: _animal_links(a) for aid, a in animals_by_id.items()}
    pedigree_slots, edges, reached_depth, cycle_detected = build_ancestor_slots(
        root.id, links_by_id, clamped_depth
    )
    inbreeding_f = compute_wright_inbreeding(root.id, links_by_id)
    metrics = compute_ancestor_metrics(
        pedigree_slots, clamped_depth, inbreeding_f, cycle_detected
    )

    used_ids = {s["animal_id"] for s in pedigree_slots.values()}
    used_animals = {aid: animals_by_id[aid] for aid in used_ids if aid in animals_by_id}
    breeds_map, species_by_breed = _load_breed_metadata(used_animals)
    images_map = _load_primary_images(list(used_animals.keys()), fields)

    nodes = {
        aid: _serialize(animal, fields, breeds_map=breeds_map, images_map=images_map)
        for aid, animal in used_animals.items()
    }
    summary, edge_examples = _build_summary_and_examples(
        "ancestros", root.id, used_animals, edges, species_by_breed
    )

    result = {
        "rootId": root.id,
        "nodes": nodes,
        "edges": edges,
        "pedigree_slots": pedigree_slots,
        "depth": reached_depth,
        "counts": {"nodes": len(nodes), "edges": len(edges)},
        "metrics": metrics,
        "summary": summary,
        "edge_examples": edge_examples,
        "generated_at": int(time.time()),
    }
    _safe_cache_set(key, result, timeout=_cache_timeout())
    return result


def build_descendant_tree(
    root_id: int, max_depth: int = 5, fields: list[str] | None = None
) -> dict:
    """Construye árbol de descendientes sin ciclos ni aristas duplicadas y con caché por finca."""
    clamped_depth = _clamp_depth(max_depth)
    finca_id = get_current_finca_id()
    key = _cache_key("descendants", root_id, clamped_depth, fields, finca_id=finca_id)
    cached = _safe_cache_get(key)
    if cached:
        return _refresh_cached_tree(cached)

    root = (
        apply_tenant_filter(db.session.query(*_ANIMAL_TREE_COLUMNS), Animals)
        .filter(Animals.id == root_id, Animals.is_deleted.is_(False))
        .first()
    )
    if not root:
        return {
            "rootId": root_id,
            "nodes": {},
            "edges": [],
            "depth": 0,
            "counts": {"nodes": 0, "edges": 0},
            "metrics": compute_descendant_metrics(0, False),
        }

    animals_by_id: dict[int, Animals] = {root.id: root}
    children_by_parent: dict[int, list[tuple[int, int | None, int | None]]] = {}
    expanded_queries: set[int] = set()
    current_ids: list[int] = [root.id]
    query_depth = 0

    while current_ids and query_depth < clamped_depth:
        to_query = [pid for pid in current_ids if pid not in expanded_queries]
        if not to_query:
            break
        expanded_queries.update(to_query)

        children = (
            apply_tenant_filter(db.session.query(*_ANIMAL_TREE_COLUMNS), Animals)
            .filter(
                sa.or_(Animals.idFather.in_(to_query), Animals.idMother.in_(to_query)),
                Animals.is_deleted.is_(False),
            )
            .all()
        )
        if not children:
            break

        next_ids: list[int] = []
        to_query_set = set(to_query)
        for child in children:
            animals_by_id[child.id] = child
            entry = (child.id, child.idFather, child.idMother)
            if child.idFather in to_query_set:
                children_by_parent.setdefault(child.idFather, []).append(entry)
            if child.idMother in to_query_set and child.idMother != child.idFather:
                children_by_parent.setdefault(child.idMother, []).append(entry)
            if child.id not in expanded_queries:
                next_ids.append(child.id)

        current_ids = list(dict.fromkeys(next_ids))
        query_depth += 1

    included_ids, edges, reached_depth, cycle_detected = build_descendant_graph(
        root.id, children_by_parent, clamped_depth
    )
    used_animals = {aid: animals_by_id[aid] for aid in included_ids if aid in animals_by_id}
    breeds_map, species_by_breed = _load_breed_metadata(used_animals)
    images_map = _load_primary_images(list(used_animals.keys()), fields)

    nodes = {
        aid: _serialize(animal, fields, breeds_map=breeds_map, images_map=images_map)
        for aid, animal in used_animals.items()
    }
    metrics = compute_descendant_metrics(max(0, len(nodes) - 1), cycle_detected)
    summary, edge_examples = _build_summary_and_examples(
        "descendientes", root.id, used_animals, edges, species_by_breed
    )

    result = {
        "rootId": root.id,
        "nodes": nodes,
        "edges": edges,
        "depth": reached_depth,
        "counts": {"nodes": len(nodes), "edges": len(edges)},
        "metrics": metrics,
        "summary": summary,
        "edge_examples": edge_examples,
        "generated_at": int(time.time()),
    }
    _safe_cache_set(key, result, timeout=_cache_timeout())
    return result
