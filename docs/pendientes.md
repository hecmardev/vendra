# Pendientes abiertos

Lo que salió de la validación de QA (septiembre 2026) y de preparar la propuesta
para dealers. Nada de esto bloquea el ambiente de pruebas; casi todo sí importa
antes de tener un dealer real pagando.

Ordenado por lo que costaría dejarlo pasar, no por esfuerzo.

---

## 0. Prioridad alta: justo después de la liberación

Se trabajan juntos, en cuanto Pablo esté en público.

### Google Analytics (GA4)

Hoy el ID se captura, pero no se carga en ningún lado. Alcance en
[legal/README.md § 6](legal/README.md).

- [ ] Cargar el GA4 de cada dealer en su sitio, con su propia propiedad y solo si acepta cookies.
- [ ] Mostrar de nuevo el campo en Ajustes y en el admin, si se oculta para el lanzamiento.
- [ ] Descomentar `_ga` en `legal/aviso-privacidad-dealer.md` § 6 y ajustar sus § 2, § 3 y § 4.
- [ ] Volver a anunciar GA4 en la página de Vendra (`views/platform/index.tsx`).
- [ ] GA4 propio de `vendra.com.mx`, con su propio aviso de cookies y actualizando su aviso de privacidad.

### Indexación en Google

Tres interruptores, todos apagados por default (`lib/seo.ts`). Un sitio solo se
indexa con el suyo y el general encendidos; `*.vercel.app` nunca:

| Interruptor | Qué abre | Dónde |
|---|---|---|
| `ALLOW_INDEXING` | El general del ambiente (solo producción) | Variable en `vendra-prod` |
| `ALLOW_PLATFORM_INDEXING` | `vendra.com.mx` | Variable en `vendra-prod` |
| `dealers.allow_indexing` (0021) | Cada dealer | Casilla "Google" en el admin |

- [x] `sitemap.xml` por dominio y `robots.txt` apuntando a él.
- [ ] Revisar el contenido real de cada dealer (`contenido-dealer.md`) antes de marcarlo.
- [ ] Agregar `ALLOW_INDEXING=true` en `vendra-prod` y hacer redeploy.
- [ ] Marcar "Permitir que Google indexe este sitio" en el dealer que esté listo.
- [ ] Antes de `ALLOW_PLATFORM_INDEXING`: quitar de la página de Vendra los precios de
      ejemplo, las funciones que no existen y el botón a `hola@vendra.com.mx`.
- [ ] Dar de alta cada dominio en Google Search Console y mandar su sitemap.
- [x] Revisar títulos y descripciones de inicio, catálogo y fichas: la ficha dice
      "en venta" y resume precio, km, transmisión y ubicación en 160 caracteres;
      la descripción de respaldo ya es la del dealer, no la interna de Vendra.
- [x] Datos estructurados schema.org (`lib/structuredData.ts`): concesionario
      (`AutoDealer`) en la portada, auto con su oferta (`Car` + `Offer`) y ruta
      (`BreadcrumbList`) en cada ficha, y `Organization` en la página de Vendra.
- [x] Un auto que ya no está (vendido, borrado) responde `404`, no `200`.
- [ ] Al abrir a Pablo: pasar una ficha por la [prueba de resultados enriquecidos](https://search.google.com/test/rich-results)
      y revisar el informe "Mejoras" de Search Console.
- [ ] Horario en schema.org: hoy es texto libre ("Lun a Vie 9 a 7") y no se publica.
      Para publicarlo hace falta capturarlo con días y horas fijos.
- [x] El storefront suspendido responde `503` y el dominio sin dealer `404` (§ 1, 0022).

### Antes de liberar al segundo dealer: aceptación e historial de datos legales

**Bloquea el alta del segundo dealer.** Pablo confirma por correo, y esa es la evidencia
mientras sea el único. Con más dealers, el correo deja de escalar y hace falta evidencia
dentro del sistema.

**Aceptación de términos en el panel**

- [ ] Agregar al panel la casilla "Confirmo mis datos y acepto los términos del servicio".
- [ ] Guardar fecha, usuario y versión de los términos.
- [ ] Publicar los términos en `vendra.com.mx`, para que esa versión se pueda consultar.

**Historial de los datos legales del dealer**

Decisión (24/nov/2026): el dealer sigue pudiendo editar sus datos del aviso de privacidad
(es el responsable y debe mantenerlos al día, términos § 5), pero cada cambio queda
registrado y Vendra se entera.

- [ ] Migración con una tabla de historial y un trigger, como `lead_status_history`: quién
      cambió, cuándo, qué decía antes y qué dice ahora (`legal_name`, `legal_address`,
      `privacy_email`, `privacy_phone`).
- [ ] Avisar por correo al admin de Vendra cuando un dealer cambie esos datos.
- [ ] Mostrar el historial en el admin, en la edición del dealer.

---

## 1. Le afectan al dealer o a su cliente

### ~~El storefront suspendido responde 200~~ (resuelto en la 0022)

Un dealer suspendido servía una página que **decía** 404 pero respondía **HTTP 200**,
y Google la tomaba como válida: si un dealer indexado dejaba de pagar, sus fichas se
reemplazaban por "Sitio no disponible" y perdía su posicionamiento.

Ahora el middleware distingue los dos casos con la función `dealer_site_status`
(0022), que solo dice si un dominio es de un dealer suspendido:

- **Dominio no registrado** → `404`.
- **Dealer suspendido** → `503` con `Retry-After`: Google conserva lo indexado.

### Las fotos de un dealer eliminado siguen siendo públicas

La baja lógica marca `car_images` como eliminada, pero **el archivo se queda en
Storage y cualquiera con la URL lo descarga**. Verificado: HTTP 200 sobre la foto
de un dealer dado de baja.

Pasa porque el borrado lógico vive en la base, donde la RLS esconde las filas,
mientras que el bucket es público y no consulta la base: sirve el archivo a quien
lo pida.

Dos consecuencias: un dealer que se va deja sus fotos accesibles para siempre, y
los archivos se acumulan contra la cuota (1 GB en el plan gratuito).

No es obvio que haya que borrarlas de inmediato: si la baja lógica existe para
poder recuperar un dealer, borrar sus fotos lo impediría. Lo razonable es
moverlas a un bucket privado al eliminar y purgarlas tras un periodo de gracia.

### Cualquiera puede listar todos los dealers

Con la `anon key` —que es pública, va en el navegador de cada visitante— se puede
traer la tabla `dealers` completa: todos los clientes, sus dominios, sus
WhatsApp, sus IDs de Pixel y GA4, y desde cuándo son clientes.

No es información secreta en sí; el problema es la **enumeración**. Un competidor
puede bajar la lista de clientes de Vendra y ver cuántos son y a qué ritmo crecen.

Existe por una razón legítima: el middleware consulta esa tabla con la anon key
para resolver el tenant en cada request.

- **Lo mínimo:** quitarle a `anon` las columnas que no necesita
  (`meta_pixel_id`, `ga4_measurement_id`, `created_at`, `record_status`) con
  `GRANT` por columna. Reduce la fuga, no frena la enumeración.
- **Lo correcto:** cerrar la tabla y exponer una función `resolve_dealer(domain)`
  que solo devuelva el id del dominio que se le pregunte. Implica cambiar cómo el
  storefront lee su propio dealer.

---

## 2. Promesas que la landing ya hace y el producto no cumple

La página de precios lista estas características del plan. Si se le venden a un
dealer que paga, quedan a deber.

### El branding por dealer no se aplica

`app/layout.tsx` tiene el `TODO`: leer el tenant e inyectar un `<style>` con las
variables CSS de `dealers.branding`. Hoy todos los storefronts se ven igual.

Es el más delicado porque **"tu marca, tu sitio" es literalmente lo que vende la
propuesta**. El nombre del dealer ya sale en el encabezado y el pie; faltan
colores y logo.

### GA4 se guarda pero no se inyecta

El Pixel de Meta ya funciona (0018). GA4 sigue sin cargarse y la landing lo anuncia:
ver § 0.

### Dos de los tres módulos no existen

`seccion_personalizada` e `ia_whatsapp` son interruptores que no gatean nada,
porque la función no está construida. Solo `financiamiento` gatea de verdad
(migración `0006`).

---

## 3. Decisiones de producto pendientes

Salieron de preparar la propuesta. No son errores: son cosas que nadie ha
decidido y que conviene resolver antes de onboardear.

### Reseñas de clientes

Hoy un cliente **no tiene forma de dejar una reseña**. La sección de testimonios
mostraba textos que escribe el dealer, y por default los de la plantilla, que son
inventados. Se apagó para todos (`TESTIMONIALS_ENABLED` en `lib/siteFeatures.ts`):
no sale en el sitio ni en el editor de Contenido.

Para volver a encenderla hace falta que las reseñas sean reales. Opciones:

- **Reseña después de la venta:** al marcar un lead como vendido, mandarle al
  cliente un enlace para calificar; el dealer aprueba antes de publicarla.
- **Traer las de Google:** mostrar las reseñas de su perfil de Google Business.
- **Captura manual con respaldo:** el dealer las escribe, pero solo de clientes
  reales y con su permiso. Es la más fácil de abusar.

### ¿Un auto apartado debe seguir en el catálogo?

Hoy **no aparece**: la política pública de RLS solo expone los `disponible`.

Vale la pena reconsiderarlo. Un apartado visible, marcado como tal, genera
interesados para cuando el apartado se caiga —cosa que pasa seguido— y hace ver
el lote con más movimiento. El riesgo es frustrar a quien pregunta por algo que
no puede comprar.

Lo mismo aplica a `vendido`: mostrarlo como vendido es prueba social.

### Marcas y tipos de carrocería son texto libre

`cars.brand` y `cars.body_type` son columnas de texto sin catálogo. Dos capturas
pueden escribir "VW" y "Volkswagen", o "Pick up" y "Pickup", y los filtros del
catálogo los tratan como valores distintos.

Con seis autos no se nota. Con doscientos, los filtros dejan de servir.

### ~~Falta distinguir nuevo de seminuevo~~ (resuelto en la 0009)

`cars.condition` con `nuevo`, `seminuevo` y `demo`. Se captura en el formulario
del auto, se muestra en la tarjeta y la ficha, y el catálogo filtra por ella
cuando el lote tiene más de una (`?condicion=` en la URL).

Queda abierto: **"certificado"** como marca aparte del seminuevo (no como
condición, para que el filtro de seminuevos no deje fuera a los certificados).

### La calculadora usa valores fijos

`FinancingCalc` calcula con plazos y tasa quemados en el componente. Falta
decidir si el enganche, los plazos y la tasa se configuran **por dealer** (lo más
probable, cada uno negocia distinto con su financiera) o **por auto**.

Mientras tanto, la mensualidad que se muestra es una estimación genérica que
puede no parecerse a lo que el dealer realmente ofrece.

### Importar inventario

Un lote que ya vende tiene sus autos en algún lado: un sistema, una hoja de
cálculo, un portal. Capturar cien unidades a mano es la barrera más grande para
que alguien arranque.

Es pregunta de descubrimiento con cada dealer, pero si la respuesta se repite,
conviene una importación desde hoja de cálculo.

### Equipamiento por unidad y preguntas frecuentes

Ambos se quitaron de la ficha porque venían de `constants/carDetailMock.ts` y
pintaban lo mismo para todos los autos de todos los dealers: afirmaban cosas
falsas sobre la mercancía.

Para que vuelvan: el equipamiento necesita ser un campo de `cars` con casillas en
el formulario de autos; la FAQ, un texto editable por dealer. El catálogo de
opciones quedó en ese mismo archivo como referencia.

---

### El correo de acceso de un dealer no se puede cambiar desde el panel

`updateDealerAsAdmin` solo acepta nombre, dominio, WhatsApp, Pixel y GA4. El
campo *Correo* del formulario existe únicamente en el alta, porque es el usuario
de Supabase Auth.

Cambiarlo después obliga a entrar al dashboard de Supabase → Authentication →
Users. Es un campo, pero rompe la promesa de que el admin se opera desde el
panel — y se necesita cada vez que un dealer arranca con un correo provisional
o cambia el suyo.

Agregarlo al formulario de edición implica tocar `auth.admin.updateUserById`
además del `update` de la tabla.

### El middleware no tolera el `www` de un dealer

`ResolveDealerMiddleware` busca el hostname **exacto** en `dealers.domain`. Si un
dealer se registra con `sudominio.com` y un visitante llega a
`www.sudominio.com`, no hay coincidencia y se sirve `/not-available`.

Con el dominio de plataforma no pasa: `isPlatformHost` acepta el base y su
`www`. Para dealers no hay equivalente.

Hoy se compensa configurando en Vercel que el `www` redirija a la raíz, pero eso
depende de que quien dé de alta al dealer se acuerde — y el default de Vercel es
justo el contrario: redirige la raíz al `www`.

Desde la atribución de campañas (0015) esto pesa más: aunque el middleware
aceptara las dos versiones, cada una tendría sus propias cookies y un lead que
cambie de una a otra perdería la campaña. Por eso la redirección quedó como paso
obligatorio en `onboarding-vendedores.md` § Conectar el dominio del dealer, y el
arreglo de abajo es una red de seguridad, no un sustituto.

El arreglo natural es intentar la búsqueda quitando el `www.` cuando la primera
falla. Así el dealer queda protegido aunque el DNS esté configurado al revés.

## 4. Operación

- **El dealer no puede administrar su propia cuenta.** Su panel no tiene sección
  de cuenta: no puede cambiar su correo de acceso ni su contraseña. El campo
  *Correo* de Ajustes es el de contacto del negocio, otra cosa.

  Consecuencia: un dealer que olvide su contraseña **tiene que llamar**. Y el
  "olvidé mi contraseña" tampoco sirve, porque el correo de acceso puede no ser
  un buzón real — al primer dealer se le dio uno `@vendra.com.mx`.

  Con tres dealers se resuelve por WhatsApp. Con quince es soporte que se come
  el margen.
- **`sitemap.xml`** por dealer. `robots.txt` ya existe y depende de
  `ALLOW_INDEXING`; el sitemap no.
- **Optimización de imágenes**: `next/image` no se usa en ningún archivo del
  proyecto, así que las fotos se sirven a tamaño completo por `<img>`.
- **Supabase y Vercel de paga** antes del primer dealer real: el plan gratuito de
  Supabase pausa el proyecto tras una semana sin actividad, y cuando eso pasa
  **todos los storefronts caen a `/not-available`**.
