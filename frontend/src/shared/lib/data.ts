// src/data.ts

import landingimg1 from "@/shared/assets/landingimg1.jpg";
import landingimg2 from "@/shared/assets/landingimg2.jpg";
import landingimg3 from "@/shared/assets/landingimg3.jpg";
import landingimg4 from "@/shared/assets/landingimg4.jpg";
import landingimg5 from "@/shared/assets/landingimg5.webp";
import landingimg6 from "@/shared/assets/landingimg6.webp";
import {
  FileSignature,
  UserCog,
  LandPlot,
  HeartPulse,
  Calendar,
  Newspaper,
} from "lucide-react";

// Datos de características (features)
export const features = [
  {
    title: "Control de Animales",
    icon: FileSignature,
    description: "Registro de animales enfermos, mejoras genéticas y gestión de razas y especies",
  },
  {
    title: "Administración de Usuarios",
    icon: UserCog,
    description: "Gestión de todos los usuarios del sistema con roles específicos",
  },
  {
    title: "Administración de Terrenos",
    icon: LandPlot,
    description: "Control y gestión de los terrenos, manejo de pastoreo de animales y módulo para siembras",
  },
  {
    title: "Módulo de Sanidad",
    icon: HeartPulse,
    description: "Control de las enfermedades, registro de medicamentos, vacunas y tratamientos",
  },
  {
    title: "Vacunación Programada",
    icon: Calendar,
    description: "Planificación y gestión de las vacunaciones del ganado",
  },
  {
    title: "Analisis de producción",
    icon: Newspaper,
    description: "Control y visualizacion de de las estadisticas de toda la base de datos",
  },
];

// Imágenes para la galería
export const images = [
  landingimg1,
  landingimg2,
  landingimg3,
  landingimg4,
  landingimg5,
  landingimg6,
];
