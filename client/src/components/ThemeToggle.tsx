import { useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { aplicarTema, type Tema } from '@/lib/tema';

export function ThemeToggle() {
  const [tema, setTema] = useState<Tema>(() =>
    document.documentElement.classList.contains('dark') ? 'dark' : 'light',
  );

  function alternar() {
    const nuevo: Tema = tema === 'dark' ? 'light' : 'dark';
    aplicarTema(nuevo, true);
    setTema(nuevo);
  }

  return (
    <Button variant="ghost" size="icon" onClick={alternar} aria-label={tema === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}>
      {tema === 'dark' ? <Sun /> : <Moon />}
    </Button>
  );
}