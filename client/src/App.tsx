import { Navigate, Route, Routes } from 'react-router';
import { useAuth } from './hooks/useAuth';
import { RUTA_INICIO } from './types';
import { RutaProtegida } from './components/RutaProtegida';
import { Layout } from './components/Layout';
import { LoginPage } from './pages/LoginPage';
import { UsuariosPage } from './pages/UsuariosPage';
import { ProyectosPage } from './pages/ProyectosPage';
import { VisitasPage } from './pages/VisitasPage';
import { MisVisitasPage } from './pages/MisVisitasPage';
import { VisitaDetallePage } from './pages/VisitaDetallePage';
import { ProyectoDetallePage } from './pages/ProyectoDetallePage';
import { PanelCoordinadorPage } from './pages/PanelCoordinadorPage';
import { SincronizacionPage } from './pages/SincronizacionPage';
import { InformeVisitaPage } from './pages/InformeVisitaPage';
import { CambiarPasswordPage } from './pages/CambiarPasswordPage';
import { AuditoriaPage } from './pages/AuditoriaPage';

// Envía a cada usuario a la página inicial de su rol.
function RedireccionInicio() {
  const { usuario } = useAuth();
  return usuario ? <Navigate to={RUTA_INICIO[usuario.rol]} replace /> : <Navigate to="/login" replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />

      {/* Todo lo de aquí adentro exige sesión iniciada */}
      <Route element={<RutaProtegida />}>
        {/* Cambio de contraseña: obligatorio con contraseña temporal, o desde el menú del usuario */}
        <Route path="cambiar-password" element={<CambiarPasswordPage />} />
        {/* Informe de comisión: página aparte (sin menú) para imprimir o guardar como PDF */}
        <Route element={<RutaProtegida roles={['COORDINADOR', 'TECNICO']} />}>
          <Route path="visitas/:id/informe" element={<InformeVisitaPage />} />
        </Route>

        <Route element={<Layout />}>
          <Route index element={<RedireccionInicio />} />

          <Route element={<RutaProtegida roles={['ADMINISTRADOR']} />}>
            <Route path="admin" element={<UsuariosPage />} />
            <Route path="auditoria" element={<AuditoriaPage />} />
          </Route>

          <Route element={<RutaProtegida roles={['COORDINADOR']} />}>
            <Route path="coordinador" element={<PanelCoordinadorPage />} />
            <Route path="visitas" element={<VisitasPage />} />
          </Route>

          <Route element={<RutaProtegida roles={['COORDINADOR', 'ADMINISTRADOR']} />}>
            <Route path="proyectos" element={<ProyectosPage />} />
            <Route path="proyectos/:id" element={<ProyectoDetallePage />} />
          </Route>

          {/* Detalle de una visita: el técnico ve solo las suyas (lo controla la API) */}
          <Route element={<RutaProtegida roles={['COORDINADOR', 'TECNICO']} />}>
            <Route path="visitas/:id" element={<VisitaDetallePage />} />
          </Route>

          <Route element={<RutaProtegida roles={['TECNICO']} />}>
            <Route path="tecnico" element={<MisVisitasPage />} />
            <Route path="sincronizacion" element={<SincronizacionPage />} />
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}