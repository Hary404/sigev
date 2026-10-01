import { SignJWT, jwtVerify } from 'jose';
import { env } from '../config/env.js';
import type { Rol } from '../generated/prisma/client.js';

const clave = new TextEncoder().encode(env.JWT_SECRET);

export interface DatosToken {
  id: string;
  rol: Rol;
}

// Crea un token firmado con el id del usuario y su rol.
export async function firmarToken(datos: DatosToken): Promise<string> {
  return new SignJWT({ rol: datos.rol })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(datos.id)
    .setIssuedAt()
    .setExpirationTime(env.JWT_EXPIRES_IN)
    .sign(clave);
}

// Verifica la firma y la vigencia del token. Lanza un error si no es válido.
export async function verificarToken(token: string): Promise<DatosToken> {
  const { payload } = await jwtVerify(token, clave, { algorithms: ['HS256'] });

  if (typeof payload.sub !== 'string' || typeof payload.rol !== 'string') {
    throw new Error('Token con formato inválido');
  }

  return { id: payload.sub, rol: payload.rol as Rol };
}