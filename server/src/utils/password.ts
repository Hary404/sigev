import { z } from 'zod';

// Política de contraseñas propias: mínimo 10 caracteres, con letras y números.
// (bcrypt solo usa los primeros 72 bytes.)
export const passwordSeguraSchema = z
  .string()
  .min(10, 'La contraseña debe tener al menos 10 caracteres')
  .max(72)
  .regex(/[A-Za-zÁÉÍÓÚÑáéíóúñ]/, 'La contraseña debe tener al menos una letra')
  .regex(/\d/, 'La contraseña debe tener al menos un número');

// Bloqueo por intentos fallidos
export const MAX_INTENTOS = 5;
export const MINUTOS_BLOQUEO = 15;
