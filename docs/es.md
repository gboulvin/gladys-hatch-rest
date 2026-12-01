# Hatch Rest

Controle sus luces nocturnas y máquinas de ruido blanco Hatch Rest desde Gladys: luz, color, sonidos, volumen y batería.

## Dispositivos compatibles

Rest de 2.ª generación y Rest+ de 2.ª generación. Otros productos Hatch (Rest Mini, Rest+ de 1.ª generación, Restore, Rest Baby) aún no son compatibles. La batería solo existe en el Rest+.

## Instalación

1. En Gladys, abra **Integraciones** y luego la tienda de integraciones externas.
2. Busque **Hatch Rest** y haga clic en **Instalar**.
3. Espere a que arranque el contenedor: la integración aparece en la lista.

## Configuración

Abra la pestaña **Configuración** e introduzca el **correo** y la **contraseña** de su cuenta Hatch (la de la app Hatch Baby). Guarde: la integración inicia sesión, encuentra todos los Rest compatibles de la cuenta y muestra su estado. El botón **Reconectar y actualizar dispositivos** vuelve a iniciar sesión (por ejemplo, tras añadir un Rest en la app de Hatch).

Los Rest se controlan a través de la **nube de Hatch**: no hay control local, y tanto Gladys como el Rest necesitan Internet. Una contraseña incorrecta o un límite de solicitudes de Hatch se muestran en el estado de la integración, que reintenta sola con esperas crecientes.

## Uso

Vaya a la pestaña **Descubrimiento** y añada sus Rest. Cada uno ofrece:

- **Luz**, **Brillo** y **Color**: la luz nocturna;
- **Sonido** (reproducir o detener) y **Volumen**: la máquina de ruido;
- **Batería** y **Carga** (solo Rest+).

Los cambios hechos con la app de Hatch o en el propio Rest aparecen en Gladys en pocos segundos.

## Escenas y paneles

Disparadores de escena:

- **Batería baja**: un Rest+ bajó al 20 % o menos (variables: nombre del dispositivo, nivel de batería);
- **Conexión modificada**: un Rest se conectó o se desconectó (variables: nombre del dispositivo, nuevo estado).

Acciones de escena:

- **Reproducir un sonido**: elija el sonido (ruido blanco, océano, lluvia, nanas...) y un volumen opcional;
- **Ajustar la luz**: un color en hexadecimal (por ejemplo `#FF8800`) y un brillo, 0 apaga la luz;
- **Apagar sonido y luz**.

Widget del panel **Hatch Rest**: la conexión y el sonido actual de cada Rest, su volumen y batería, y un botón para apagarlo.

## Ayuda

¿Una pregunta o un problema? Pregunte en el [foro de la comunidad Gladys](https://community.gladysassistant.com) o abra una incidencia en el [repositorio de GitHub](https://github.com/gboulvin/gladys-hatch-rest/issues). Esta integración usa el protocolo no oficial de Hatch documentado por el proyecto [ha_hatch](https://github.com/dahlb/ha_hatch) y no está afiliada a Hatch.
