# Hoja de ruta de BertuAi

BertuAi abre una URL, ejecuta los pasos que define el operador y conserva la captura de pantalla como evidencia. `api` y `ui` son las aplicaciones. Las reglas compartidas viven en `packages/domain`.

Las ejecuciones locales usan memoria. Supabase se usa solo cuando están definidas `SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY`. Railway y Vercel todavía no se despliegan desde este repositorio.

## Camino rápido

1. Copiar `.env.example` a `.env` y definir `AUTH_USERNAME`, `AUTH_PASSWORD` y `JWT_SECRET` (32 caracteres o más)
2. `pnpm install`
3. `pnpm --filter @bertuai/api exec playwright install chromium`
4. `pnpm dev:api`
5. `pnpm dev:ui`
6. Abrir `http://localhost:5173` e iniciar sesión

`pnpm test` y `pnpm typecheck` cubren el dominio, los casos de uso, el borde HTTP y el fixture de Playwright.

## Decisiones

| Tema | Decisión |
| --- | --- |
| Runtime | Node 26 o posterior |
| Forma | Monorepo de pnpm: `api`, `ui`, `packages/domain` |
| API | REST con NestJS. `POST /auth/login` entrega un JWT. `POST /runs` crea una ejecución y puede incluir pasos `click` y `fill`. `GET /runs/:id` la lee. `GET /health` comprueba el proceso |
| UI | React 19 sobre Vite. Sin token, la pantalla es el login. Con token, el operador agrega pasos `click` y `fill`. El servidor de desarrollo proxea `/auth` y `/runs` hacia el API |
| Navegador | Playwright, un contexto de navegador por ejecución, dentro de `api`. Los pasos y la captura comparten esa página |
| Planificador | `DeterministicPlanner` es el predeterminado: navega a la URL, ejecuta los pasos del operador y después captura. `ModelPlanner` usa el mismo puerto e interpreta acciones JSON de una función de completado. No hay un proveedor de modelo vinculado |
| Datos | Tabla de Postgres en Supabase, `public.runs`. El PNG es una columna en base64 para que una lectura devuelva el artefacto. Sin credenciales, el API guarda las ejecuciones en memoria |
| Hosts | `railway.toml` construye el API e instala Chromium. `ui/vercel.json` marca la UI como Vite. El directorio raíz de Vercel debe ser `ui` |
| Cola | pg-boss sobre Postgres, cuando una ejecución deba sobrevivir al reinicio del proceso |
| Autenticación | Un operador definido por entorno. `POST /auth/login` devuelve un JWT HS256. `POST /runs` y `GET /runs/:id` exigen `Authorization: Bearer`. `GET /health` queda abierto. La contraseña no viaja dentro del token |

## Entorno

| Variable | Dónde | Efecto |
| --- | --- | --- |
| `PORT` | API | Valor por defecto: `3000` |
| `CORS_ORIGIN` | API | Orígenes del navegador separados por comas. Si no está definida, refleja el origen de la petición |
| `SUPABASE_URL` | API | Cambia la persistencia a Supabase |
| `SUPABASE_SERVICE_ROLE_KEY` | API | Clave de servidor. El navegador nunca la recibe |
| `AUTH_USERNAME` | API | Usuario del operador. Obligatorio. El API no arranca si falta |
| `AUTH_PASSWORD` | API | Contraseña del operador. Obligatoria. El navegador solo la envía a `POST /auth/login` |
| `JWT_SECRET` | API | Secreto HS256, 32 caracteres o más. Obligatorio |
| `JWT_EXPIRES_IN` | API | Vida del token. Si no está definida, `8h` |
| `VITE_API_URL` | UI | Origen de Railway en producción. Vacía en desarrollo, donde Vite proxea `/auth` y `/runs` |

Aplicar `supabase/migrations/20261125120000_create_runs.sql` en el proyecto de Supabase antes de apuntar el API hacia él. La seguridad a nivel de fila está activa y no hay política para el rol anónimo. El rol de servicio la omite.

## Disposición

| Ruta | Qué contiene |
| --- | --- |
| `packages/domain` | `Run`, reglas de la captura y restauración para la persistencia |
| `api` | `Login`, `CaptureRun`, HTTP de Nest, Playwright, planificadores y adaptador de Supabase |
| `ui` | Login y pantalla de React que envía una URL, los pasos y muestra la captura |
| `docs/roadmap.md` | Esta hoja de ruta |

Una captura se adjunta solo mientras la ejecución está en `running`, una sola vez, y solo si los bytes son un PNG. `CaptureRun` abre la URL, corre los pasos `click` y `fill` en esa misma página, guarda el PNG y termina en `succeeded`. Un paso sin selector responde 400 y no guarda la ejecución. Un fallo de captura o de plan se guarda como `failed`. Sin pasos, el flujo sigue siendo abrir la URL y capturar.

## Primer flujo

- [x] Una ejecución se puede encolar desde una URL absoluta `http(s)`
- [x] Una URL inválida se rechaza y no se guarda nada
- [x] Playwright abre una página en su propio contexto de navegador y devuelve una captura PNG
- [x] Esa captura se guarda como artefacto de la ejecución
- [x] La ejecución se puede volver a leer con su estado y la captura
- [x] `POST /runs` crea la ejecución y `GET /runs/:id` la devuelve
- [x] La UI muestra la ejecución y la captura
- [x] Un planificador determinista le indica al navegador que abra la URL y capture
- [x] Sin un JWT de operador, `POST /runs` y `GET /runs/:id` responden 401. La UI pide login antes de ejecutar
- [x] El operador puede agregar pasos `click` y `fill`. El agente los ejecuta en la misma página, después de abrir la URL y antes de la captura

## Incrementos

1. **Hecho.** Máquina de estados del dominio.
2. **Hecho.** `QueueRun` guarda a través de un puerto de repositorio.
3. **Hecho.** Puerto `Browser` y `PlaywrightBrowser`, probados contra `api/test/fixtures/page.html`.
4. **Hecho.** `CaptureRun` guarda el PNG. Un fallo de captura se guarda como `failed`.
5. **Hecho.** HTTP de Nest: crear una ejecución y volver a leerla.
6. **Hecho.** Pantalla de React 19 para ese flujo.
7. **Hecho en código, sin desplegar.** Adaptador de Supabase, migración SQL, `railway.toml` y `ui/vercel.json`. El despliegue necesita el proyecto de Supabase, el servicio de Railway y el proyecto de Vercel.
8. **Hecho.** `DeterministicPlanner` está conectado. `ModelPlanner` convierte un completado en las mismas acciones. El API en ejecución usa el planificador determinista.
9. **Hecho.** Login de un operador y JWT HS256 antes de ejecutar. El token vive en `sessionStorage`.
10. **Hecho.** El operador define pasos `click` y `fill` en la UI. `POST /runs` los recibe. Playwright los ejecuta en la misma página, después de abrir la URL y antes de la captura.

## Pendiente

Supabase para el manejo de usuarios y para guardar tareas y agentes. Hoy no está implementado.

- Usuarios: reemplazar el operador de `AUTH_USERNAME` y `AUTH_PASSWORD` por cuentas en Supabase. El JWT se mantiene.
- Tareas: persistir los pasos de una ejecución. Hoy viajan solo en el cuerpo de `POST /runs` y se pierden con el proceso.
- Agentes: persistir el agente y las tareas que tiene asignadas. Hoy no hay un agregado `Agent`.

La tabla `public.runs` ya tiene adaptador y migración, sin un proyecto de Supabase aplicado. Usuarios, tareas y agentes no tienen tabla ni adaptador.

## Fuera de alcance

Facturación, un proveedor de modelo y dividir `api` en más servicios desplegables. pg-boss espera hasta que una ejecución tenga que sobrevivir a un reinicio. Supabase Storage puede reemplazar la columna en base64 cuando las capturas superen el tamaño de la fila.

## Siguiente paso

Implementar en Supabase el manejo de usuarios y el guardado de tareas y agentes.
