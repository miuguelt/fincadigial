import { Button } from "@/shared/ui/button";
import landingBackground from "@/shared/assets/landing-background-1280.webp";
import landingBackgroundLarge from "@/shared/assets/landing-background-1920.webp";
import { ChevronRight } from "lucide-react";
import { useNavigate } from "react-router-dom";


const IndexSection = () => {
    const navigate = useNavigate();
  return (
    <section
      id="inicio"
      className="relative h-[620px] flex items-center justify-center text-white"
    >
      <div className="absolute inset-0 bg-black opacity-70 z-10"></div>
      <img
        src={landingBackground}
        srcSet={`${landingBackground} 1280w, ${landingBackgroundLarge} 1920w`}
        sizes="100vw"
        width="1920"
        height="1280"
        alt=""
        aria-hidden="true"
        decoding="async"
        className="absolute inset-0 h-full w-full object-cover object-center"
      />
      <div className="relative z-10 text-center px-4">
        <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold mb-4 text-white tracking-tight">
          Sistema de Gestión Finca Villa Luz
        </h1>
        <p className="text-lg sm:text-xl mb-8 text-zinc-100">
          Gestión integral del ganado, potreros y controles sanitarios en tiempo real
        </p>
        <Button className="min-h-[48px] px-6 bg-success-700 text-white text-lg hover:bg-success-800" onClick={() => navigate("/login")}>
          Ingresar al Sistema <ChevronRight className="ml-2" />
        </Button>
      </div>
    </section>
  );
};

export default IndexSection;
