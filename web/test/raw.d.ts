// Vite (y Vitest) dan el contenido de un archivo como texto al importarlo con «?raw».
declare module '*?raw' {
  const contenido: string;
  export default contenido;
}
