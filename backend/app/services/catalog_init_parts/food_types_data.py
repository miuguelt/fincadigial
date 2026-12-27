"""Datos semilla de pastos, forrajes, suplementos y referencias nutricionales."""

from datetime import date

FOOD_TYPES_DATA: list[dict] = [
    {
        "food_type": "Pasto Brachiaria decumbens (Amargo)",
        "sowing_date": date(2024, 1, 15),
        "area": 10,
        "handlings": "Pastoreo rotacional continuo. Fertilización nitrogenada post-pastoreo. Tolera suelos ácidos de trópico bajo.",
        "gauges": "Aforo promedio: 1.2 kg/m2 (verde). Proteína bruta: 7-10%.",
    },
    {
        "food_type": "Pasto Brachiaria brizantha (Marandú / Toledo)",
        "sowing_date": date(2024, 2, 1),
        "area": 12,
        "handlings": "Pasto macollador de alto rendimiento. Requiere 30-35 días de descanso en lluvia. Sensible a encharcamiento.",
        "gauges": "Aforo promedio: 1.8 kg/m2 (verde). Proteína bruta: 9-12%.",
    },
    {
        "food_type": "Pasto Brachiaria humidicola (Pomerania)",
        "sowing_date": date(2024, 3, 10),
        "area": 8,
        "handlings": "Excelente para suelos húmedos, mal drenados o vegas. Tolera sobrepastoreo severo.",
        "gauges": "Aforo promedio: 1.0 kg/m2 (verde). Proteína bruta: 6-8%.",
    },
    {
        "food_type": "Pasto Kikuyo (Pennisetum clandestinum)",
        "sowing_date": date(2023, 11, 20),
        "area": 15,
        "handlings": "Dominante en trópico alto (2.000-3.000 msnm). Control estricto de colchón. Fertilización con urea y gallinaza.",
        "gauges": "Aforo promedio: 2.2 kg/m2 (verde). Proteína bruta: 14-18%.",
    },
    {
        "food_type": "Pasto Ryegrass Perenne (Lolium perenne)",
        "sowing_date": date(2024, 4, 5),
        "area": 5,
        "handlings": "Lechería especializada de trópico alto. Riego por aspersión y fertilización alta en nitrógeno/potasio.",
        "gauges": "Aforo promedio: 2.5 kg/m2 (verde). Proteína bruta: 18-22%.",
    },
    {
        "food_type": "Pasto Estrella (Cynodon nlemfuensis)",
        "sowing_date": date(2024, 1, 28),
        "area": 7,
        "handlings": "Pasto estolonífero de crecimiento rápido. Rotación corta (21-25 días). Responde muy bien a fertirriego.",
        "gauges": "Aforo promedio: 1.5 kg/m2 (verde). Proteína bruta: 11-14%.",
    },
    {
        "food_type": "Pasto Guinea Mombaza (Panicum maximum)",
        "sowing_date": date(2024, 5, 12),
        "area": 14,
        "handlings": "Pasto macollador alto para novillos de ceba. Exigente en fertilidad de suelo y buen drenaje.",
        "gauges": "Aforo promedio: 2.8 kg/m2 (verde). Proteína bruta: 11-15%.",
    },
    {
        "food_type": "Botón de Oro (Tithonia diversifolia)",
        "sowing_date": date(2024, 2, 20),
        "area": 2,
        "handlings": "Arbusto forrajero proteico para corte y acarreo o franjas silvopastoriles. Poda a 40 cm cada 50 días.",
        "gauges": "Aforo promedio: 3.5 kg/planta. Proteína bruta: 20-25%.",
    },
    {
        "food_type": "Matarratón (Gliricidia sepium)",
        "sowing_date": date(2024, 1, 10),
        "area": 2,
        "handlings": "Leguminosa arbórea fijadora de nitrógeno. Excelente banco proteico para suplementación en verano.",
        "gauges": "Proteína bruta: 22-26%. Alta digestibilidad ruminal.",
    },
    {
        "food_type": "Pasto Maralfalfa / Pincoya (Corte)",
        "sowing_date": date(2024, 3, 1),
        "area": 4,
        "handlings": "Pasto de corte de biomasa gigante. Riego continuo y abonado orgánico masivo post-corte (70 días).",
        "gauges": "Rendimiento: 8-12 kg/m2 por corte. Proteína bruta: 10-13%.",
    },
    {
        "food_type": "Ensilaje de Maíz (Zea mays)",
        "sowing_date": date(2024, 6, 1),
        "area": 6,
        "handlings": "Cosechado en estado de grano lechoso-pastoso (32-35% materia seca). Compactado y sellado hermético.",
        "gauges": "Energía neta de lactancia: 1.5 Mcal/kg MS. Proteína bruta: 7-8%.",
    },
    {
        "food_type": "Torta de Palmiste (Suplemento)",
        "sowing_date": date(2024, 1, 1),
        "area": 1,
        "handlings": "Subproducto de extracción de aceite de palma. Suministro en canoa 1-2 kg/animal/día.",
        "gauges": "Materia seca: 90%. Proteína bruta: 14-16%. Fibra alta.",
    },
    {
        "food_type": "Sal Mineralizada 8% Fósforo",
        "sowing_date": date(2024, 1, 1),
        "area": 1,
        "handlings": "Suministro a voluntad en saladeros cubiertos. Consumo esperado: 80-100 g/bovino adulto/día.",
        "gauges": "Fósforo: 8%, Calcio: 12%, Magnesio: 2%, Azufre: 4%, Microelementos.",
    },
    {
        "food_type": "Sal Mineralizada 12% Fósforo (Cría/Leche)",
        "sowing_date": date(2024, 1, 1),
        "area": 1,
        "handlings": "Para vacas en lactancia y hembras en reproducción en suelos bajos en fósforo.",
        "gauges": "Fósforo: 12%, Calcio: 14%, Selenio, Zinc, Cobre, Yodo, Cobalto.",
    },
]

# Valores nutricionales de referencia (MS %, TDN %) — FAO/NRC/FEDEGAN
NUTRITION_REFS: dict[str, tuple[int, int]] = {
    "Pasto Brachiaria decumbens (Amargo)": (25, 56),
    "Pasto Brachiaria brizantha (Marandú / Toledo)": (28, 58),
    "Pasto Brachiaria humidicola (Pomerania)": (26, 54),
    "Pasto Kikuyo (Pennisetum clandestinum)": (22, 64),
    "Pasto Ryegrass Perenne (Lolium perenne)": (20, 70),
    "Pasto Estrella (Cynodon nlemfuensis)": (24, 60),
    "Pasto Guinea Mombaza (Panicum maximum)": (25, 60),
    "Botón de Oro (Tithonia diversifolia)": (24, 64),
    "Matarratón (Gliricidia sepium)": (28, 62),
    "Pasto Maralfalfa / Pincoya (Corte)": (18, 58),
    "Ensilaje de Maíz (Zea mays)": (35, 68),
    "Torta de Palmiste (Suplemento)": (90, 74),
    "Sal Mineralizada 8% Fósforo": (100, 0),
    "Sal Mineralizada 12% Fósforo (Cría/Leche)": (100, 0),
}
