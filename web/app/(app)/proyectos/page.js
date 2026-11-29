import { createClient } from '@/lib/supabase/server';
import { verificar } from '@/lib/consulta';
import ProyectosPanel from '@/components/proyectos/ProyectosPanel';

export const dynamic = 'force-dynamic';

// Mis proyectos: renombrar, crear y archivar los frentes. Lee `frentes` y `propietario` (solo la persona propietaria puede cambiarlos);
// los cambios los hace el panel con la sesión del usuario y la base los valida.
export default async function Page() {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const [fr, pr] = await Promise.all([
    supabase.from('frentes').select('slug,nombre,grupo,orden,archivado').order('orden'),
    supabase.from('propietario').select('user_id'),
  ]);
  verificar({ frentes: fr, propietario: pr });
  const esPropietario = !!user && (pr.data ?? []).some(p => p.user_id === user.id);
  return <ProyectosPanel frentes={fr.data ?? []} esPropietario={esPropietario} />;
}
