# SIGEV · Sistema de Gestión de Visitas Técnicas

Prototipo de **aplicación web progresiva (PWA)** para programar, registrar y hacer seguimiento a las visitas técnicas a proyectos de energía en las **Zonas No Interconectadas (ZNI)** de Colombia.

**Demo:** [sigev-zni.netlify.app](https://sigev-zni.netlify.app)

> Proyecto académico de práctica profesional (Ingeniería de Sistemas, 2026). **Todos los datos son simulados.**

---

## El problema

Las visitas de supervisión a proyectos en las ZNI se hacen en lugares apartados, donde casi nunca hay internet. El registro de lo que se encuentra en campo suele quedar en papel o en archivos sueltos. Por eso:

- la información llega tarde a quien la tiene que revisar;
- es difícil hacer seguimiento a los hallazgos y compromisos de una visita a la siguiente;
- armar el informe de comisión toma tiempo y se repite trabajo.

## La solución

SIGEV reúne todo el ciclo de una visita en un solo lugar:

```
Programar  →  Preparar para campo  →  Registrar (con o sin internet)  →  Sincronizar  →  Revisar  →  Hacer seguimiento
Coordinador           Técnico                    Técnico                     Automático       Coordinador      Coordinador
```

## Roles

| Rol | Qué hace |
|---|---|
| **Administrador** | Gestiona las cuentas de usuario, revisa la bitácora de auditoría y exporta reportes. |
| **Coordinador** | Registra proyectos, programa y asigna visitas, revisa lo registrado en campo y hace seguimiento a observaciones y compromisos. |
| **Técnico** | Consulta sus visitas, las prepara para trabajar sin conexión y registra en campo lo que encuentra: observaciones, compromisos, fotografías y ubicación. |

## Funcionalidades principales

**Trabajo en campo, sin conexión**
- Instalable en el celular como una app (PWA).
- "Preparar para campo": descarga las visitas antes de salir.
- Registro completo sin internet, guardado en el dispositivo (IndexedDB).
- Cola de sincronización con reintentos e identificadores únicos (UUID), para que ningún registro se pierda ni se duplique.
- Fotografías comprimidas en el dispositivo antes de enviarse.

**Gestión y seguimiento**
- Panel del coordinador con indicadores, visitas atrasadas y observaciones prioritarias.
- Calendario de visitas para el coordinador y para cada técnico.
- Mapa de proyectos por región.
- Historial por proyecto, con lo que quedó pendiente de visitas anteriores.
- Seguimiento de observaciones y compromisos, con alerta de vencimiento.
- Informe de comisión generado a partir de la visita registrada.
- Reportes en Excel (visitas, proyectos, usuarios y auditoría).
- Ubicación oficial con la división político-administrativa del DANE (DIVIPOLA): departamento, municipio y centro poblado.

**Seguridad**
- Inicio de sesión con JWT y permisos por rol.
- Contraseñas cifradas con bcrypt y bloqueo tras varios intentos fallidos.
- Cambio de contraseña obligatorio en el primer ingreso.
- Confirmación con contraseña para acciones sensibles del administrador.
- Bitácora de auditoría de las acciones importantes.

## Tecnologías

| Capa | Herramientas |
|---|---|
| Cliente | React 19, TypeScript, Vite, Tailwind CSS v4, shadcn/ui, vite-plugin-pwa, IndexedDB |
| Servidor | Node.js, Express 5, TypeScript, Zod, JWT (jose), bcrypt |
| Base de datos | PostgreSQL 16, Prisma ORM |
| Entorno local | Docker Compose |
| Despliegue (demo) | Netlify (cliente) · Render (API) · Neon (PostgreSQL) |

## Arquitectura

```
┌──────────────────────────┐        HTTPS / JSON        ┌─────────────────────┐        ┌──────────────┐
│  Cliente PWA (React)     │  ───────────────────────►  │  API REST (Express)  │  ───►  │  PostgreSQL  │
│  · Service Worker        │                            │  · Autenticación JWT │        │  (Prisma)    │
│  · IndexedDB (caché y    │  ◄───────────────────────  │  · Reglas de negocio │        └──────────────┘
│    cola de sincronización)│                            │  · Auditoría         │
└──────────────────────────┘                            └─────────────────────┘
```

## Estructura del repositorio

```
sigev/
├── client/                 # Aplicación web (PWA)
│   └── src/
│       ├── pages/          # Pantallas por rol (panel, visitas, proyectos, usuarios…)
│       ├── components/     # Componentes de interfaz
│       ├── context/        # Sesión del usuario
│       └── lib/            # API, almacenamiento local, cola de sincronización, Excel
├── server/                 # API REST
│   ├── prisma/             # Modelo de datos, migraciones y datos simulados (seed)
│   └── src/
│       ├── routes/         # Endpoints (auth, usuarios, proyectos, visitas, registro…)
│       ├── middlewares/    # Autenticación, permisos y manejo de errores
│       └── utils/          # Validación y auditoría
├── docker-compose.yml      # PostgreSQL local
├── render.yaml             # Configuración del despliegue de la API
└── DESPLIEGUE.md           # Guía de despliegue
```

## Cómo ejecutarlo en local

**Requisitos:** Node.js 22 o superior y Docker Desktop.

1. **Base de datos.** En la raíz, copia `.env.example` como `.env`, completa usuario, contraseña y nombre de la base, y luego:
   ```bash
   docker compose up -d
   ```
2. **Servidor.** Copia `server/.env.example` como `server/.env` y completa los datos de conexión y la clave JWT. Después:
   ```bash
   cd server
   npm install
   npx prisma migrate dev
   npx prisma db seed      # datos simulados
   npm run divipola        # departamentos, municipios y centros poblados del DANE
   npm run dev             # http://localhost:3000
   ```
3. **Cliente.** En otra terminal:
   ```bash
   cd client
   npm install
   npm run dev             # http://localhost:5173
   ```

> Los archivos `.env` nunca se suben al repositorio.

## Cuentas de prueba

Todas las cuentas son de datos simulados y usan la contraseña `Sigev2026*`.

| Rol | Correo |
|---|---|
| Administrador | `admin@sigev.test` |
| Coordinador | `coordinador@sigev.test` |
| Técnico | `jrojas@sigev.test` |

En el mismo navegador se usa una sola cuenta a la vez. Para probar dos roles al mismo tiempo, abre el segundo en una ventana de incógnito o en otro navegador.

## Despliegue

La versión de demostración usa los planes gratuitos de Netlify, Render y Neon. Los pasos están en [DESPLIEGUE.md](DESPLIEGUE.md). La API de Render se suspende sin uso, así que la primera carga puede tardar alrededor de un minuto.

## Autora

**Hary Daniela Sierra Tapias** · Ingeniería de Sistemas · Práctica profesional, 2026
