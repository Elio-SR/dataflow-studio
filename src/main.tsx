import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@xyflow/react/dist/style.css';
import './index.css';
import { Juego } from './ui/juego/Juego';
import { PruebaLienzo } from './ui/pruebaLienzo/PruebaLienzo';

const raiz = document.getElementById('raiz');
if (!raiz) throw new Error('Falta el elemento #raiz en index.html.');

// La prueba de rendimiento del hito 1 sigue disponible para volver a medir.
const pruebaLienzo = new URLSearchParams(window.location.search).has('prueba-lienzo');

createRoot(raiz).render(<StrictMode>{pruebaLienzo ? <PruebaLienzo /> : <Juego />}</StrictMode>);
