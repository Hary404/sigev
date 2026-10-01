import type { Request, Response, NextFunction } from 'express';

// Error con código HTTP. Se lanza desde los controladores,
// por ejemplo: throw new HttpError(404, 'Visita no encontrada')
export class HttpError extends Error {
    status: number;

    constructor(status: number, message: string) {
    super(message);
    this.status = status;
    }
}

// Responde cuando ninguna ruta coincide con la petición.
export function notFound(req: Request, res: Response) {
    res.status(404).json({ error: `Ruta no encontrada: ${req.method} ${req.originalUrl}` });
}

// Captura cualquier error de la aplicación y responde en un formato uniforme.
export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
    if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.message });
    return;
    }

    console.error(err);
    res.status(500).json({ error: 'Error interno del servidor' });
}