import { z } from 'zod';
import { HttpError } from '../middlewares/error.middleware.js';

// Mensajes de validación de zod en español.
z.config(z.locales.es());

// Valida datos contra un esquema. Si no cumplen, responde 400 con el detalle.
export function validar<T extends z.ZodType>(esquema: T, datos: unknown): z.infer<T> {
  const resultado = esquema.safeParse(datos);

  if (!resultado.success) {
    const detalle = resultado.error.issues
      .map((issue) => `${issue.path.join('.') || 'dato'}: ${issue.message}`)
      .join('; ');
    throw new HttpError(400, `Datos inválidos. ${detalle}`);
  }

  return resultado.data;
}