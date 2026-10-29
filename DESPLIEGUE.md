# Despliegue de SIGEV (gratis)

| Pieza | Servicio | Link |
|---|---|---|
| App (PWA) | Vercel | `https://sigev.vercel.app` (o el que asigne Vercel) |
| Servidor (API) | Render | `https://sigev-api.onrender.com` |
| Base de datos | Neon (PostgreSQL) | — |

Vercel reenvía todo lo que empieza por `/api` al servidor de Render (`client/vercel.json`),
así la app y la API comparten el mismo link y no hay que cambiar código.

## Límites del plan gratuito

- **Render** se duerme tras 15 min sin uso; la siguiente visita tarda ~1 min en despertar.
  Para evitarlo, programar en cron-job.org una consulta a `https://sigev-api.onrender.com/api/health/ping`
  cada 10 minutos (esa ruta no usa la base de datos).
- **Neon**: 1 GB de almacenamiento y 100 horas de cómputo al mes; se duerme a los 5 min sin uso.
- Las **fotos de evidencia** se guardan en la base de datos (el disco de Render se borra al reiniciar).

## Cargar datos en Neon (desde el computador)

En PowerShell, dentro de `server`:

```powershell
$env:DATABASE_URL="postgresql://…neon.tech/neondb?sslmode=require"
npx prisma migrate deploy
npx prisma db seed
npm run divipola -- prisma/datos/divipola.csv
Remove-Item Env:DATABASE_URL   # vuelve a usar la base local
```

## Actualizar

Cada `git push` a `main` actualiza solos Vercel y Render. Si hay migraciones nuevas, Render las aplica al construir.
