# Crenvo

> Escribe el brief, revisa el texto y los hashtags, y agenda la publicación por horario. Crenvo publica en Instagram y en la Página de Facebook mediante la Graph API de Meta.

[English](README.md) · [Português](README.pt-BR.md) · **Español**

Crenvo es un generador y programador de publicaciones con IA para pequeños negocios y freelancers de redes sociales. Un brief corto genera texto y hashtags editables; cada marca tiene su propia agenda por horario, foto/logo, canal de Meta conectado, historial de publicaciones, actividad y uso de IA.

## Pantallas

| Agenda | Nueva publicación | Publicados |
|---|---|---|
| ![Agenda](docs/assets/agenda.png) | ![Nueva publicación](docs/assets/brief.png) | ![Publicados](docs/assets/publicados.png) |

En el móvil: ![Agenda en el móvil](docs/assets/agenda-mobile.png)

## Qué hace

- **Interfaz en inglés (predeterminado), portugués de Brasil y español**, con selector en todas las pantallas, preferencia en cookie, fechas y números del idioma y correo de restablecimiento traducido.
- **Registro, inicio de sesión y recuperación de contraseña** propios (correo con enlace de un solo uso por SMTP).
- **Varios clientes por cuenta (hasta 20 marcas)**: cada marca tiene foto/logo opcional, agenda, historial de publicaciones, cuenta de Meta conectada, actividad y uso de IA aislados.
- **Brief → texto + hashtags** mediante IA, editables; "Generar otra versión" lo rehace a partir del brief y "Ajustar tono" reescribe el texto actual.
- **Agenda por horario** (07:00–20:30, pasos de 30 min, 1 h entre publicaciones), bloque colapsable de borradores, reprogramación de día/horario/canal, cancelación de la programación sin perder la publicación y búsqueda/filtro por estado.
- **Publicación real por reloj**: un cron cada minuto envía a Instagram (feed o stories) o a la Página de Facebook; un fallo muestra el motivo devuelto por Meta y permite reprogramar. Una publicación nunca se reenvía sola.
- **Foto del móvil** se convierte en JPEG reducido en el navegador, recortado a la proporción aceptada por Instagram; exportación CSV y JSON por cliente.
- **Límites claros**: 500 caracteres, 12 hashtags, 30 generaciones por día y cliente, estimación de coste mostrada (≈ US$ 0,00004 por generación). No hay cobro dentro de la aplicación.

## Ejecutar en local

```bash
npm ci
cp .dev.vars.example .dev.vars   # completa las claves (tabla siguiente)
npm run db:migrate:local
npm run dev                      # http://127.0.0.1:8790
```

El servidor local no dispara el cron por sí solo. Para publicar lo que ya venció, llama a `curl "http://127.0.0.1:8790/cdn-cgi/local/scheduled"`. La publicación en Instagram necesita una `APP_URL` pública en https, porque Meta descarga la imagen desde esa dirección.

## Configurar las claves

| Variable | Para qué sirve |
|---|---|
| `APP_URL` | Dirección pública de la aplicación (enlaces de correo e imágenes enviadas a Meta) |
| `CHANNEL_PROVIDER` | `meta` |
| `CHANNEL_SECRET` | Texto aleatorio de 32+ caracteres (`openssl rand -hex 32`); cifra los tokens conectados y firma los enlaces de imagen. Cambiar el valor exige reconectar las Páginas |
| `OPENROUTER_API_KEY` | Clave creada en openrouter.ai |
| `OPENROUTER_MODEL`, `OPENROUTER_FALLBACK_MODEL` | Modelo principal y de reserva (valores por defecto en `wrangler.toml`: gratuito primero, económico después) |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` | Envío del enlace de restablecimiento de contraseña |

Variables opcionales que lee el código, cuando hacen falta: `SMTP_TLS` (`starttls` por defecto, `implicit` o `none`; `wrangler.toml` define `starttls`), `OPENROUTER_URL` y `META_GRAPH_URL` (direcciones base de las API, que en las pruebas apuntan a dobles), `REGISTER_LIMIT_PER_HOUR` (registros por hora e IP, 10 por defecto) y `NOW_ISO` (reloj fijo para las pruebas automatizadas).

Sin la configuración de un servicio, la acción que depende de él falla con un mensaje claro en la pantalla. Ningún valor se guarda en el repositorio.

### Instagram y Facebook

1. Ten una Página de Facebook. Para Instagram, vincula a ella una cuenta **profesional** (comercial o creador).
2. En developers.facebook.com, crea una app y genera un token de acceso **de la Página** con `pages_manage_posts`, `pages_read_engagement`, `instagram_basic` e `instagram_content_publish`. Usa un token de larga duración. Para Páginas de terceros, Meta exige la revisión de la app.
3. En Crenvo, abre **Cuenta → Canal de publicación**, indica el ID de la Página y el token. Crenvo comprueba ambos en Meta antes de guardarlos.

Instagram exige imagen; Facebook publica con o sin ella. No hay webhook: Crenvo solo envía.

## Publicar en producción (Cloudflare)

```bash
npx wrangler login
npx wrangler d1 create crenvo-db        # copia el database_id en wrangler.toml
# en wrangler.toml, [vars]: sustituye APP_URL por la dirección https final
npx wrangler d1 migrations apply crenvo-db --remote
for name in CHANNEL_SECRET OPENROUTER_API_KEY SMTP_HOST SMTP_PORT SMTP_USER SMTP_PASS MAIL_FROM; do
  npx wrangler secret put "$name"
done
npx wrangler deploy
```

El cron de un minuto ya está en `wrangler.toml`. Después del despliegue: crea la cuenta, pide un restablecimiento de contraseña para comprobar el correo, conecta la Página y programa una publicación de prueba.

## Qué está validado

- Reglas de dominio (límites, agenda, intervalo, texto y hashtags) en pruebas unitarias.
- Registro, inicio de sesión, límites de intentos, recuperación de contraseña, propietario de cada recurso, foto de la marca, generación, programación, conexión de la Página, publicación, fallo y nuevo intento en pruebas de integración con D1 en memoria.
- Flujos completos en el navegador (Playwright): registro desde la pantalla, recuperación de contraseña, recorrido completo creado en el flujo (marca con foto → canal → brief → agenda → reprogramar → cancelar programación → publicar mediante doble → Publicados → volver a iniciar sesión), validación del editor, eliminación con confirmación, foto reducida en el navegador, exportación CSV/JSON y aislamiento entre cuentas.
- En 390, 768, 1024, 1280 y 1440 px: sin desplazamiento horizontal (en los tres idiomas), sin error de consola, sin petición externa, objetivos con tamaño mínimo y axe sin violación grave.

## Cómo probar

```bash
npm run check       # tipos + lint
npm test            # Vitest (unitario + integración)
npm run build       # dry-run del bundle del Worker
npm run test:e2e    # Playwright, con servidor local y dobles de prueba
npm run screenshots # regenera las capturas del producto (capturas/, docs/assets/, public/img/)
```

Es el mismo conjunto que ejecuta el CI (`.github/workflows/ci.yml`). Ninguna prueba usa red externa ni secretos.

## Decisiones

Resumen en [`docs/decisions.md`](docs/decisions.md): huso horario fijo y reloj inyectable, publicar solo mediante el cron, canal de Meta con token cifrado, IA por variable de entorno (gratuita primero), SMTP nativo, imágenes en D1 e interfaz en tres idiomas.

## Límites conocidos

- El texto generado por la IA sale en el idioma elegido en el formulario de nueva publicación (inglés, portugués de Brasil o español); la reescritura mantiene el idioma del texto.
- La publicación real se probó contra un doble de la Graph API; falta la comprobación con una app y una Página de Meta reales.
- La conexión es mediante un token pegado en la pantalla; no hay inicio de sesión "Entrar con Facebook" (OAuth).
- Quitar una publicación del historial de Publicados no la borra de la red social.
- Las imágenes de las publicaciones y los avatares de las marcas se guardan en D1 (hasta 600 KB cada uno, tras la reducción en el navegador).

## Stack

Cloudflare Workers + D1, Hono, Drizzle, Zod, TypeScript; frontend estático en HTML, CSS y JS puro (Bitter y Mulish autoalojadas, Boxicons); Vitest y Playwright.

## Licencia

[MIT](LICENSE)

## Ecosistema

Funciona completo por sí solo. Integración declarada, donde hay flujo real: un vídeo listo del producto de Shorts (Falvi) entra como medio de una publicación programada aquí, y un artículo publicado del producto editorial (Pautra) puede convertirse en publicación. No hay flujo de lead/cliente, así que no hay integración con el hub de conversación (Ostiva). Hoy el producto se puede conectar mediante la API HTTP; esos conectores aún no están implementados y ninguna pantalla depende de ellos.
