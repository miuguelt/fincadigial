const AboutSection = () => (
  <section id="informacion" className="py-16 flex h-auto bg-background">
    <div className="container m-auto">
      <h2 className="text-foreground text-3xl font-bold text-center mb-12">
        Sobre la Finca Villa Luz
      </h2>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-16 p-6 lg:px-24 items-center justify-center">
        <div className="text-start leading-relaxed text-muted-foreground space-y-4">
          <p>
            La Finca Villa Luz es una unidad productiva del Centro de Gestión
            Agroempresarial del Oriente (CGAO — Subsede Vélez), Regional
            Santander, perteneciente al Servicio Nacional de Aprendizaje (SENA).
            Su propósito es ofrecer un entorno de formación práctica para
            aprendices e instructores y servir como referente de manejo
            agropecuario eficiente en la región.
          </p>
          <p>
            A través de esta plataforma se centraliza el control del inventario
            ganadero, la rotación de potreros, los planes sanitarios y el
            seguimiento reproductivo, fortaleciendo la trazabilidad y la toma de
            decisiones en el campo.
          </p>
        </div>
        <div className="flex justify-center w-full">
          <iframe
            src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3968.2816693846635!2d-73.64989558982238!3d5.95587679400385!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x8e41e59b0bca46a1%3A0xaa1e3138e91a30a!2sFinca%20villa%20luz%20(Sena)!5e0!3m2!1ses!2sco!4v1725830335251!5m2!1ses!2sco"
            width="100%"
            height="250"
            title="Mapa de ubicación de la Finca Villa Luz"
            className="rounded-xl border-0"
            allowFullScreen={true}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
          ></iframe>
        </div>
      </div>
    </div>
  </section>
);

export default AboutSection;
