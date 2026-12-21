import { useId, useMemo, useState } from 'react';
import { catalogo } from '../../catalog';
import { CONTROLES_DATOS_PERSONALES, type Control, type NodoDiseno, type Tratamiento, type Zona } from '../../domain';
import { demandaFuente } from '../../simulation';
import { estadoEnlace } from '../../validation';
import { escenarioDe, motivoEnlace, nombre, RETO, usarJuego } from './estado';
import { OPERACIONES, operacionDeFactor, tipoDeConexion, type Operacion } from './modelo';
import { formatoDuracion, formatoEuros, formatoNumero, NOMBRE_CAPA } from './textos';

const NOMBRE_OPERACION: Record<Operacion, string> = {
  transformar: 'Transformar (sale todo)',
  limpiar: 'Limpiar (descarta el 2 %)',
  agregar: 'Agregar (sale el 10 %)',
  detectar: 'Detectar (sale el 1 %)',
  vectorizar: 'Vectorizar (sale el 1 % del volumen)',
};
const VENTANAS = [0, 10, 60, 600, 3600, 86_400];
const NOMBRE_CONTROL: Record<Control, string> = {
  cifrado: 'Cifrado',
  acceso_roles: 'Acceso por roles',
  finalidad: 'Finalidad declarada',
  retencion: 'Retención limitada',
  auditoria: 'Auditoría',
};
const NOMBRE_TRATAMIENTO: Record<Tratamiento, string> = {
  validacion_esquema: 'Validación de esquema',
  deduplicacion: 'Deduplicación',
  normalizacion: 'Normalización de horas e identificadores',
  anonimizacion: 'Anonimización',
};
const NOMBRE_ESTRUCTURA = { estructurado: 'Estructurada', semiestructurado: 'Semiestructurada', no_estructurado: 'No estructurada' } as const;

const etiqueta = 'flex flex-col gap-0.5 text-sm';
const campo = 'rounded border border-slate-400 bg-white px-2 py-1 text-sm';

function Casilla({ texto, marcada, alCambiar }: { texto: string; marcada: boolean; alCambiar: (v: boolean) => void }) {
  return (
    <label className="flex items-center gap-2 text-sm">
      <input type="checkbox" checked={marcada} onChange={(e) => alCambiar(e.target.checked)} className="h-4 w-4" />
      {texto}
    </label>
  );
}

function Conexiones({ id }: { id: string }) {
  const diseno = usarJuego((s) => s.diseno);
  const { conectar, desconectar } = usarJuego.getState();
  const idSelector = useId();
  const [destino, setDestino] = useState('');
  const candidatos = useMemo(
    () =>
      diseno.nodos
        .filter((n) => n.id !== id && !diseno.aristas.some((a) => a.de === id && a.a === n.id))
        .map((n) => {
          const r = estadoEnlace(catalogo, escenarioDe(diseno), diseno, { de: id, a: n.id, tipo: tipoDeConexion(diseno, id, n.id) });
          return { id: n.id, r, texto: `${nombre(diseno, n.id)}${r.estado === 'error' ? ' (no válida)' : r.estado === 'aviso' ? ' (con aviso)' : ''}` };
        }),
    [diseno, id],
  );
  const elegido = candidatos.find((c) => c.id === destino);
  const entradas = diseno.aristas.filter((a) => a.a === id);
  const salidas = diseno.aristas.filter((a) => a.de === id);

  return (
    <section aria-labelledby={`${idSelector}-t`} className="flex flex-col gap-2">
      <h3 id={`${idSelector}-t`} className="text-sm font-bold">
        Conexiones
      </h3>
      {[...entradas.map((a) => ({ a, texto: `Recibe de ${nombre(diseno, a.de)}` })), ...salidas.map((a) => ({ a, texto: `Envía a ${nombre(diseno, a.a)}` }))].map(({ a, texto }) => (
        <div key={`${a.de}>${a.a}`} className="flex items-center justify-between gap-2 text-sm">
          <span>
            {texto}
            {a.tipo === 'contexto' && ' (contexto)'}
          </span>
          <button type="button" className="rounded border border-slate-400 px-2 text-xs" onClick={() => desconectar(a.de, a.a)}>
            Quitar
          </button>
        </div>
      ))}
      {candidatos.length > 0 && (
        <div className="flex flex-col gap-1">
          <label htmlFor={idSelector} className="text-sm">
            Conectar con
          </label>
          <select id={idSelector} className={campo} value={destino} onChange={(e) => setDestino(e.target.value)}>
            <option value="">Elige un destino</option>
            {candidatos.map((c) => (
              <option key={c.id} value={c.id}>
                {c.texto}
              </option>
            ))}
          </select>
          {elegido && elegido.r.estado !== 'ok' && (
            <p className={`text-xs ${elegido.r.estado === 'error' ? 'text-red-800' : 'text-amber-800'}`}>{motivoEnlace(diseno, id, elegido.id, elegido.r)}</p>
          )}
          <button
            type="button"
            disabled={!elegido || elegido.r.estado === 'error'}
            onClick={() => {
              if (elegido) conectar(id, elegido.id);
              setDestino('');
            }}
            className="rounded bg-slate-900 px-3 py-1 text-sm font-semibold text-white disabled:bg-slate-300 disabled:text-slate-600"
          >
            Confirmar conexión
          </button>
        </div>
      )}
    </section>
  );
}

function FichaNodo({ nodo }: { nodo: NodoDiseno }) {
  const diseno = usarJuego((s) => s.diseno);
  const { actualizar, quitar } = usarJuego.getState();
  const c = catalogo.componentes.get(nodo.componente);
  const id = useId();
  if (!c) return null;
  const cambiar = (cambios: Partial<NodoDiseno>) => actualizar(nodo.id, cambios);
  const lista = <T extends string>(actual: readonly T[] | undefined, valor: T, marcada: boolean): T[] =>
    marcada ? [...new Set([...(actual ?? []), valor])] : (actual ?? []).filter((x) => x !== valor);
  const operacion = operacionDeFactor(nodo.factor_salida) ?? 'transformar';

  return (
    <div className="flex flex-col gap-3">
      <header>
        <h2 className="text-base font-bold">{nombre(diseno, nodo.id)}</h2>
        <p className="text-xs text-slate-700">
          {NOMBRE_CAPA[c.capa]} · por unidad: {formatoNumero(c.cap_mb_s)} MB/s, {formatoNumero(c.cap_ev_s)} eventos/s, {formatoDuracion(c.latencia_s)} de latencia,{' '}
          {formatoEuros(c.coste_ud_mes)}/mes{c.coste_tb_mes !== undefined && `, ${formatoEuros(c.coste_tb_mes)} por TB y mes`}. Valores didácticos.
        </p>
      </header>

      <label className={etiqueta}>
        Unidades (mínimo {c.min_unidades})
        <input type="number" min={c.min_unidades} max={20} value={nodo.unidades} className={campo} onChange={(e) => cambiar({ unidades: Math.max(c.min_unidades, Math.round(Number(e.target.value) || c.min_unidades)) })} />
      </label>

      {(c.capa === 'ingesta' || c.capa === 'procesamiento') && (
        <label className={etiqueta}>
          Ventana de acumulación
          <select className={campo} value={nodo.ventana_s} onChange={(e) => cambiar({ ventana_s: Number(e.target.value) })}>
            {VENTANAS.map((v) => (
              <option key={v} value={v}>
                {v === 0 ? 'Sin ventana (continuo)' : v === 86_400 ? 'Un día' : formatoDuracion(v)}
              </option>
            ))}
          </select>
        </label>
      )}

      {c.capa === 'procesamiento' && nodo.componente !== 'entrenamiento_ml' && (
        <label className={etiqueta}>
          Operación
          <select className={campo} value={operacion} onChange={(e) => cambiar({ factor_salida: OPERACIONES[e.target.value as Operacion] })}>
            {(Object.keys(OPERACIONES) as Operacion[]).map((o) => (
              <option key={o} value={o}>
                {NOMBRE_OPERACION[o]}
              </option>
            ))}
          </select>
        </label>
      )}

      {nodo.componente === 'calidad' && (
        <fieldset className="flex flex-col gap-1">
          <legend className="text-sm font-semibold">Tratamientos</legend>
          {(Object.keys(NOMBRE_TRATAMIENTO) as Tratamiento[]).map((t) => (
            <Casilla key={t} texto={NOMBRE_TRATAMIENTO[t]} marcada={nodo.tratamientos?.includes(t) ?? false} alCambiar={(v) => cambiar({ tratamientos: lista(nodo.tratamientos, t, v) })} />
          ))}
        </fieldset>
      )}

      {c.capa === 'ingesta' && <Casilla texto="Reintentar si falla la conexión" marcada={nodo.reintentos ?? false} alCambiar={(v) => cambiar({ reintentos: v })} />}

      {c.capa === 'almacenamiento' && (
        <>
          <label className={etiqueta}>
            Retención (días)
            <input type="number" min={1} max={3650} value={nodo.retencion_dias} className={campo} onChange={(e) => cambiar({ retencion_dias: Math.max(1, Math.round(Number(e.target.value) || 1)) })} />
          </label>
          <label className={etiqueta}>
            Compresión
            <select className={campo} value={nodo.compresion} onChange={(e) => cambiar({ compresion: Number(e.target.value) })}>
              <option value={1}>Sin compresión (×1)</option>
              <option value={2}>×2</option>
              <option value={4}>Por columnas (×4)</option>
            </select>
          </label>
          <label className={etiqueta}>
            Réplicas
            <input type="number" min={1} max={5} value={nodo.replicas} className={campo} onChange={(e) => cambiar({ replicas: Math.max(1, Math.round(Number(e.target.value) || 1)) })} />
          </label>
          <label className={etiqueta}>
            Zona
            <select className={campo} value={nodo.zona ?? ''} onChange={(e) => cambiar({ zona: (e.target.value || undefined) as Zona | undefined })}>
              <option value="">Sin zona</option>
              <option value="raw">Raw</option>
              <option value="processed">Processed</option>
              <option value="curated">Curated</option>
            </select>
          </label>
          <fieldset className="flex flex-col gap-1">
            <legend className="text-sm font-semibold">Controles</legend>
            {[...CONTROLES_DATOS_PERSONALES, 'auditoria' as const].map((ctl) => (
              <Casilla key={ctl} texto={NOMBRE_CONTROL[ctl]} marcada={nodo.controles?.includes(ctl) ?? false} alCambiar={(v) => cambiar({ controles: lista(nodo.controles, ctl, v) })} />
            ))}
          </fieldset>
          <Casilla texto="Copia de seguridad programada" marcada={nodo.copia_programada ?? false} alCambiar={(v) => cambiar({ copia_programada: v })} />
          <Casilla texto="También atiende la operación diaria" marcada={nodo.uso_transaccional ?? false} alCambiar={(v) => cambiar({ uso_transaccional: v })} />
        </>
      )}

      {c.capa === 'consumo' && <Casilla texto="Decide sobre personas" marcada={nodo.afecta_personas ?? false} alCambiar={(v) => cambiar({ afecta_personas: v })} />}

      <Conexiones id={nodo.id} />

      <button type="button" aria-describedby={id} onClick={() => quitar(nodo.id)} className="self-start rounded border-2 border-red-800 px-3 py-1 text-sm font-semibold text-red-900">
        Quitar del lienzo
      </button>
      <span id={id} className="sr-only">
        Quita también sus conexiones
      </span>
    </div>
  );
}

function FichaFuente({ id }: { id: string }) {
  const diseno = usarJuego((s) => s.diseno);
  const f = RETO.escenario.fuentes.find((x) => x.id === id);
  if (!f) return null;
  const d = demandaFuente(f);
  return (
    <div className="flex flex-col gap-3">
      <header>
        <h2 className="text-base font-bold">{nombre(diseno, id)}</h2>
        <p className="text-xs text-slate-700">Fuente</p>
      </header>
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
        <dt className="font-semibold">Estructura</dt>
        <dd>{NOMBRE_ESTRUCTURA[f.estructura]}</dd>
        <dt className="font-semibold">Origen</dt>
        <dd>{f.origen === 'interno' ? 'Interno' : 'Remoto (llega por red)'}</dd>
        <dt className="font-semibold">Volumen</dt>
        <dd>
          {formatoNumero(f.registros_dia)} registros al día de {formatoNumero(f.kb_registro)} KB ({formatoNumero(d.volumenDiaMb / 1000)} GB/día)
        </dd>
        <dt className="font-semibold">Pico</dt>
        <dd>{formatoNumero(d.ev)} eventos/s</dd>
        <dt className="font-semibold">Datos personales</dt>
        <dd>{f.datos_personales === 'no' ? 'No' : 'Sí'}</dd>
      </dl>
      <Conexiones id={id} />
    </div>
  );
}

export function Ficha() {
  const seleccion = usarJuego((s) => s.seleccion);
  const nodo = usarJuego((s) => s.diseno.nodos.find((n) => n.id === seleccion?.id));
  if (!seleccion) return <p className="text-sm text-slate-700">Selecciona un elemento del lienzo o de la vista de tabla para ver y cambiar su configuración.</p>;
  if (seleccion.tipo === 'fuente') return <FichaFuente id={seleccion.id} />;
  return nodo ? <FichaNodo nodo={nodo} /> : null;
}
