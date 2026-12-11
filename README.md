# La-Phantom-Vascular-

Para este modelo de Phantom Vascular se tomo en cuenta las variables de: 

-Geometria Vascular:
Permite conocer el espacio disponible para el desplazamiento del catéter y analizar cómo cambia el flujo cuando llega a una bifurcación.

-Velocidad del fluido:
Influye en el arrastre hidrodinámico y en la resistencia que debe vencer el torque magnético durante el giro.

-Viscosidad dinámica:
Permite estimar las fuerzas de resistencia viscosa que actúan sobre el catéter mientras se desplaza y gira.

-Densidad del fluido:
Permite evaluar los efectos inerciales del agua y estimar las fuerzas hidrodinámicas, especialmente cuando el flujo no es laminar.

-Fricción con la pared:
Permite evaluar si el contacto con las paredes dificulta el desplazamiento o el giro del catéter, especialmente en las bifurcaciones.

-Temperatura:
Permite seleccionar valores adecuados de las propiedades del agua para realizar los cálculos hidrodinámicos y mantener condiciones experimentales comparables.

Para el campo magnetico de las bobinas de Helmholtz fórmula se obtiene a partir de la ley de Biot-Savart, que permite calcular el campo magnético producido por una corriente eléctrica. En nuestro proyecto, las bobinas externas tienen la función de generar un campo magnético que interactúe con el momento magnético de la microbobina ubicada en el extremo del catéter.


