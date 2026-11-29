"""Funciones puras de cálculo genealógico y ranuras Ahnentafel.

Este módulo no depende de Flask ni de SQLAlchemy: opera únicamente sobre
estructuras de datos en memoria para garantizar determinismo y pruebas
unitarias exhaustivas (Política 5.0 Tier 1).
"""

from __future__ import annotations

from collections import Counter, deque
from collections.abc import Mapping
from dataclasses import dataclass

from app.utils.pedigree_inbreeding import compute_wright_inbreeding


@dataclass(frozen=True)
class PedigreeLinks:
    """Referencias genealógicas directas y de respaldo por ejemplar."""

    father_id: int | None = None
    mother_id: int | None = None
    father_father_id: int | None = None
    father_mother_id: int | None = None
    mother_father_id: int | None = None
    mother_mother_id: int | None = None


def _side_branch(slot: int, current_branch: str, side: str) -> str:
    if slot == 1:
        return "paternal" if side == "father" else "maternal"
    return current_branch


def _resolve_gp_pair(link: PedigreeLinks, side: str) -> tuple[int | None, int | None]:
    if side == "father":
        return link.father_father_id, link.father_mother_id
    return link.mother_father_id, link.mother_mother_id


def build_ancestor_slots(
    root_id: int,
    links_by_id: Mapping[int, PedigreeLinks],
    max_depth: int,
) -> tuple[dict[int, dict], list[dict], int, bool]:
    """Construye ranuras Ahnentafel, aristas deduplicadas y detección de ciclos.

    Ranuras Ahnentafel:
    - 1 = raíz (generación 0)
    - 2 * k = padre de la ranura k
    - 2 * k + 1 = madre de la ranura k
    Preserva ancestros repetidos por consanguinidad en ranuras distintas sin
    colapsarlos y corta ciclos reales usando la ruta de linaje activa.
    """
    clamped_depth = max(0, int(max_depth))
    if root_id not in links_by_id:
        return {}, [], 0, False

    slots: dict[int, dict] = {}
    edges: list[dict] = []
    edges_seen: set[tuple[int, int, str]] = set()
    cycle_detected = False
    max_gen = 0

    def _add_edge(src: int, dst: int, relation: str) -> None:
        key = (src, dst, relation)
        if key not in edges_seen:
            edges_seen.add(key)
            edges.append({"from": src, "to": dst, "relation": relation})

    queue: deque[
        tuple[int, int, int, str, str, frozenset[int], tuple[int | None, int | None] | None]
    ] = deque([(1, root_id, 0, "root", "root", frozenset({root_id}), None)])

    while queue:
        slot, cid, gen, branch, relation, path, fallback_parents = queue.popleft()
        slots[slot] = {
            "slot": slot,
            "animal_id": cid,
            "generation": gen,
            "branch": branch,
            "relation": relation,
            "repeated": False,
        }
        if gen > max_gen:
            max_gen = gen

        if gen >= clamped_depth:
            continue

        link = links_by_id[cid]
        eff_father = (
            link.father_id
            if link.father_id is not None
            else (fallback_parents[0] if fallback_parents else None)
        )
        eff_mother = (
            link.mother_id
            if link.mother_id is not None
            else (fallback_parents[1] if fallback_parents else None)
        )

        sides = (
            ("father", 2 * slot, eff_father, _resolve_gp_pair(link, "father")),
            ("mother", 2 * slot + 1, eff_mother, _resolve_gp_pair(link, "mother")),
        )

        for side_rel, child_slot, parent_id, gp_pair in sides:
            side_branch = _side_branch(slot, branch, side_rel)
            if parent_id is not None and parent_id in links_by_id:
                if parent_id in path:
                    cycle_detected = True
                    continue
                _add_edge(parent_id, cid, side_rel)
                queue.append(
                    (
                        child_slot,
                        parent_id,
                        gen + 1,
                        side_branch,
                        side_rel,
                        path | {parent_id},
                        gp_pair,
                    )
                )
            elif gen + 2 <= clamped_depth:
                gp_f, gp_m = gp_pair
                for gp_rel, gp_slot, gp_id in (
                    ("father", 2 * child_slot, gp_f),
                    ("mother", 2 * child_slot + 1, gp_m),
                ):
                    if gp_id is None or gp_id not in links_by_id:
                        continue
                    if gp_id in path:
                        cycle_detected = True
                        continue
                    queue.append(
                        (
                            gp_slot,
                            gp_id,
                            gen + 2,
                            side_branch,
                            gp_rel,
                            path | {gp_id},
                            None,
                        )
                    )

    counts = Counter(s["animal_id"] for k, s in slots.items() if k >= 2)
    repeated_set = {aid for aid, cnt in counts.items() if cnt > 1}
    if repeated_set:
        for slot_entry in slots.values():
            if slot_entry["slot"] >= 2 and slot_entry["animal_id"] in repeated_set:
                slot_entry["repeated"] = True

    return slots, edges, max_gen, cycle_detected


def compute_ancestor_metrics(
    slots: Mapping[int, dict],
    max_depth: int,
    inbreeding_coefficient: float,
    cycle_detected: bool,
) -> dict:
    """Genera métricas deterministas del árbol de ancestros."""
    clamped_depth = max(0, int(max_depth))
    ancestor_slots = [s for k, s in slots.items() if k >= 2]
    total_slots_filled = len(ancestor_slots)
    total_slots_expected = ((1 << (clamped_depth + 1)) - 2) if clamped_depth > 0 else 0
    completeness_pct = (
        round((total_slots_filled / total_slots_expected) * 100.0, 2)
        if total_slots_expected > 0
        else 0.0
    )
    counts = Counter(s["animal_id"] for s in ancestor_slots)
    unique_count = len(counts)
    repeated_ids = sorted(aid for aid, cnt in counts.items() if cnt > 1)
    rounded_f = round(float(inbreeding_coefficient), 6)

    return {
        "completeness_pct": completeness_pct,
        "unique_count": unique_count,
        "total_slots_filled": total_slots_filled,
        "total_slots_expected": total_slots_expected,
        "inbreeding_coefficient": rounded_f,
        "repeated_ancestor_ids": repeated_ids,
        "has_consanguinity": bool(repeated_ids) or rounded_f > 0.0,
        "cycle_detected": bool(cycle_detected),
    }


def compute_descendant_metrics(unique_descendant_count: int, cycle_detected: bool) -> dict:
    """Genera métricas deterministas del árbol de descendientes."""
    return {
        "completeness_pct": None,
        "unique_count": max(0, int(unique_descendant_count)),
        "total_slots_filled": 0,
        "total_slots_expected": 0,
        "inbreeding_coefficient": 0.0,
        "repeated_ancestor_ids": [],
        "has_consanguinity": False,
        "cycle_detected": bool(cycle_detected),
    }


def build_descendant_graph(
    root_id: int,
    children_by_parent: Mapping[int, list[tuple[int, int | None, int | None]]],
    max_depth: int,
) -> tuple[set[int], list[dict], int, bool]:
    """Construye conjunto de nodos alcanzables y aristas deduplicadas sin ciclos."""
    clamped_depth = max(0, int(max_depth))
    included_ids: set[int] = {root_id}
    edges: list[dict] = []
    edges_seen: set[tuple[int, int, str]] = set()
    ancestors_of: dict[int, set[int]] = {root_id: {root_id}}
    expanded: set[int] = set()
    current_ids: list[int] = [root_id]
    depth = 0
    cycle_detected = False

    while current_ids and depth < clamped_depth:
        next_level: list[int] = []
        next_seen: set[int] = set()

        for pid in current_ids:
            expanded.add(pid)
            parent_ancestors = ancestors_of[pid]

            for child_id, father_id, mother_id in children_by_parent.get(pid, []):
                if child_id in parent_ancestors:
                    cycle_detected = True
                    continue

                included_ids.add(child_id)
                ancestors_of.setdefault(child_id, {child_id}).update(parent_ancestors)

                for rel, parent_ref in (("father", father_id), ("mother", mother_id)):
                    if parent_ref == pid:
                        edge_key = (pid, child_id, rel)
                        if edge_key not in edges_seen:
                            edges_seen.add(edge_key)
                            edges.append({"from": pid, "to": child_id, "relation": rel})

                if child_id not in expanded and child_id not in next_seen:
                    next_seen.add(child_id)
                    next_level.append(child_id)

        if not next_level:
            break
        current_ids = next_level
        depth += 1

    return included_ids, edges, depth, cycle_detected


__all__ = [
    "PedigreeLinks",
    "build_ancestor_slots",
    "build_descendant_graph",
    "compute_ancestor_metrics",
    "compute_descendant_metrics",
    "compute_wright_inbreeding",
]
