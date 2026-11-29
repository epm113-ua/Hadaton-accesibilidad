// Lo que la app de iPhone inyecta en cada página antes que la propia página (dist/puente-ios.js, sin módulos).
import { instalarPuenteIos } from './puenteIos';

instalarPuenteIos(window);
