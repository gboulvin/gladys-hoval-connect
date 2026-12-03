# Hoval Connect

Supervise y controle calderas y bombas de calor Hoval con la nube Hoval Connect.

## Instalación

1. En Gladys, abra **Integraciones** y luego la tienda de integraciones externas.
2. Busque **Hoval Connect** y haga clic en **Instalar**.
3. Espere a que arranque el contenedor: la integración aparece en la lista.

## Configuración

Abra la pestaña **Configuración** e introduzca el **correo** y la **contraseña** de su cuenta Hoval Connect (la de la aplicación móvil). **Probar la conexión** las comprueba. El intervalo de actualización es de 15 minutos por defecto y no puede ser menor: Hoval lo pide.

La integración solo usa la nube de Hoval (sin conexión local). Habla con el mismo servicio que la aplicación móvil, que no es una API pública oficial: Hoval puede cambiarlo.

## Uso

Lance una búsqueda en la pestaña Descubrimiento: cada circuito de sus instalaciones se convierte en un dispositivo.

- **Circuito de calefacción (HK)**: temperaturas de la estancia y de impulsión (medidas y consignas).
- **Agua caliente (WW)**: temperatura y consigna.
- **Caldera / bomba de calor (BL)**: temperaturas de caldera, de consigna y de retorno.
- **Depósito de inercia (PS)**: temperatura.
- **Ventilación HomeVent (HV)**: temperatura exterior y de extracción, humedad.

Los circuitos de calefacción, agua caliente y ventilación tienen además un interruptor **Funcionamiento**: activado = marcha (programa horario `week1`), desactivado = espera.

## Escenas y paneles

**Disparadores**

- _Fallo de Hoval notificado_: aparece un nuevo fallo en una instalación (variables: instalación, descripción, código, tipo).
- _Programa de un circuito cambiado_: un circuito cambió de programa (variables: circuito, programa nuevo y anterior).

**Acciones**

- _Poner un circuito en marcha o en espera_, _Fijar una temperatura temporal_ (°C, de 0,5 a 24 horas o hasta el fin de la fase), _Cancelar la temperatura temporal_, _Actualizar los datos de Hoval_.

**Widget** _Instalación Hoval_: temperaturas en vivo, conexión a la nube, fallos activos y botón de actualización.

## Ayuda

¿Una pregunta o un problema? Pregunte en el [foro de la comunidad Gladys](https://community.gladysassistant.com) o abra una incidencia en el [repositorio de GitHub](https://github.com/gboulvin/gladys-hoval-connect/issues).
