/* Configuración del tema de Tailwind (CDN). Debe cargarse justo después del script de Tailwind. */
tailwind.config = {
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
      colors: {
        provintec: {
          dark: '#0F172A',
          slate: '#1E293B',
          amber: '#F59E0B',
          amberHover: '#D97706',
          light: '#F8FAFC',
        }
      }
    }
  }
};
