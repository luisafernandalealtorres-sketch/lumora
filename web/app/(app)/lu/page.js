import { createClient } from '@/lib/supabase/server';
import { verificar } from '@/lib/consulta';
import { frentesExcluidos } from '@/lib/asistente/privacidad';
import LuPanel from '@/components/lu/LuPanel';

export const dynamic = 'force-dynamic';

// Ajustes de Lu: lo que recuerda, cuánto ha gastado el mes, cómo se comporta el chat y qué frentes no ve.
// El tope y los frentes excluidos viven en el servidor (variables de entorno): aquí solo se muestran, no se cambian.
export default async function Page() {
  const supabase = createClient();
  const [mem, fr, uso] = await Promise.all([
    supabase.from('asistente_memoria').select('id,texto').order('creado_en', { ascending: true }),
    supabase.from('frentes').select('slug,nombre'),
    supabase.rpc('asistente_gasto_mes'),
  ]);
  verificar({ asistente_memoria: mem, frentes: fr });
  const nombres = new Map((fr.data ?? []).map(f => [f.slug, f.nombre]));
  const excluidos = frentesExcluidos(process.env.ASISTENTE_FRENTES_EXCLUIDOS).map(s => nombres.get(s) ?? s);
  return <LuPanel recuerdos={mem.data ?? []} gastadoUsd={uso.error ? null : uso.data} topeUsd={Number(process.env.ASISTENTE_TOPE_USD ?? 4)} excluidos={excluidos} />;
}
