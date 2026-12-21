import type { CodigoRegla } from '../domain';

export interface TextoHallazgo {
  readonly que: string;
  readonly porque: string;
  readonly como: string;
}

/** Hallazgos que no salen de una regla de validación, sino de la nota */
export type CodigoNota = 'REQUISITO_3' | 'COSTE' | 'GOBIERNO';

/**
 * Textos aprobados por Elío el 20 de diciembre de 2026. Son generales: valen para cualquier supuesto.
 * Las marcas {nodo}, {fuente}, {objetivo}, {formato}, {coste}, {presupuesto} y {requisito} se sustituyen por nombres visibles.
 */
export const TEXTOS_HALLAZGOS: Readonly<Record<CodigoRegla | CodigoNota, TextoHallazgo>> = {
  FUENTE_NECESARIA: { que: '{objetivo} no recibe datos de {fuente}', porque: 'Sin esa fuente, el resultado está incompleto', como: 'Conecta {fuente} hasta {objetivo}' },
  ANALITICA_SIN_MODELO: { que: '{objetivo} pide una previsión, pero ningún modelo la calcula', porque: 'Una analítica predictiva necesita un modelo entrenado', como: 'Añade entrenamiento e inferencia antes de {objetivo}' },
  FUENTE_A_CONSUMO: { que: '{fuente} va directa a {nodo}', porque: 'Falta ingesta y una consulta o transformación intermedia', como: 'Pon una ingesta y un almacén o proceso entre ambos' },
  CICLO: { que: 'Los datos vuelven a un nodo por el que ya pasaron', porque: 'Un flujo circular no termina nunca', como: 'Quita la conexión que cierra el círculo' },
  NODO_SUELTO: { que: '{nodo} no está conectado', porque: 'No recibe ni entrega datos', como: 'Conéctalo o quítalo' },
  NODO_SIN_APORTE: { que: '{nodo} no lleva datos a ningún objetivo', porque: 'Cuesta dinero y no aporta nada', como: 'Conéctalo a un objetivo o quítalo' },
  REFERENCIA_INEXISTENTE: { que: 'Una conexión apunta a un elemento que no existe', porque: 'El diseño está incompleto', como: 'Quita la conexión o vuelve a crear el elemento' },
  A01: { que: 'La ventana de {nodo} es mayor que el plazo de {objetivo}', porque: 'El dato espera más de lo que el negocio puede esperar', como: 'Reduce la ventana o usa un proceso continuo' },
  A02: { que: '{nodo} tiene una sola unidad en un camino crítico', porque: 'Si falla, se para todo el objetivo', como: 'Usa al menos dos unidades' },
  A03: { que: '{nodo} recibe más de lo que puede procesar y no tiene buffer', porque: 'Lo que no cabe se pierde', como: 'Añade unidades o una cola con buffer delante' },
  A04: { que: '{fuente} trae registros duplicados y nadie los elimina', porque: 'Se cuentan dos veces', como: 'Activa la deduplicación en un nodo de calidad' },
  A05: { que: '{nodo} atiende la operación diaria y también el análisis', porque: 'Las consultas pesadas frenan la operación', como: 'Copia los datos a un almacén analítico' },
  A06: { que: '{nodo} guarda datos sin límite en un almacén caro', porque: 'El coste crece cada mes', como: 'Limita la retención o mueve lo antiguo a un nivel barato' },
  A07: { que: '{nodo} guarda datos personales sin los cuatro controles', porque: 'Es una exposición indebida', como: 'Activa cifrado, acceso por roles, finalidad y retención, o seudonimiza antes' },
  A08: { que: '{fuente} es remota y su ingesta no reintenta', porque: 'Un corte de red pierde datos', como: 'Activa los reintentos en la ingesta' },
  A09: { que: '{fuente} trae horas o identificadores inconsistentes', porque: 'Los cruces y las ventanas salen mal', como: 'Normaliza en un nodo de calidad' },
  A10: { que: '{nodo} no tiene réplica ni copia programada', porque: 'Un fallo borra los datos', como: 'Añade réplicas o una copia programada' },
  A11: { que: '{nodo} ejecuta un algoritmo cuadrático con varias unidades', porque: 'Añadir unidades apenas ayuda', como: 'Reduce el problema antes o cambia de algoritmo' },
  A12: { que: '{nodo} usa menos del 5 % de su capacidad con unidades de sobra', porque: 'Pagas capacidad que no usas', como: 'Quita unidades hasta el mínimo necesario' },
  A13: { que: 'La zona raw de {nodo} no tiene controles', porque: 'Nadie sabe qué hay ni quién lo usa', como: 'Activa controles y documenta los datos' },
  A14: { que: '{nodo} decide sobre personas sin supervisión humana', porque: 'Hace falta una salvaguarda', como: 'Conecta una supervisión humana' },
  ENLACE_FORMATO: { que: '{nodo} no admite {formato}', porque: 'El componente no sabe leer ese formato', como: 'Transforma el dato antes (por ejemplo, vectoriza el audio)' },
  ENLACE_MODO: { que: '{nodo} solo trabaja por lotes y le llega un flujo continuo', porque: 'Necesita un almacén donde acumular', como: 'Guarda los datos antes de procesarlos' },
  ENLACE_FORMATO_DESACONSEJADO: { que: '{nodo} admite {formato} con dificultad', porque: 'Exige una transformación previa', como: 'Transforma el dato antes de cargarlo' },
  ENLACE_CONTINUO_DESACONSEJADO: { que: 'Un flujo continuo escribe en {nodo}', porque: 'Limita la escala y compite con la operación', como: 'Usa una cola y un almacén analítico' },
  REQUISITO_3: { que: '{objetivo} llega tarde o pierde datos', porque: 'Supera el doble del plazo o pierde más del 1 %', como: 'Revisa la ventana y la capacidad del camino' },
  COSTE: { que: 'El diseño cuesta {coste} y el presupuesto es {presupuesto}', porque: 'Cada componente y cada TB suman', como: 'Quita lo que no aporta o elige piezas más baratas' },
  GOBIERNO: { que: 'Falta {requisito}', porque: 'Es un requisito del encargo', como: 'Configúralo en la ficha o márcalo como declaración' },
};

/** Sustituye las marcas por los valores dados. Una marca sin valor queda a la vista para detectarla en las pruebas. */
export function rellenar(texto: string, valores: Readonly<Record<string, string>>): string {
  return texto.replace(/\{(\w+)\}/g, (marca, clave: string) => valores[clave] ?? marca);
}
