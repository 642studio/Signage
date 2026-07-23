export type NavItem = {
  href: string;
  label: string;
  phase: 1 | 2 | 3 | 4;
};

/**
 * Navegación del MÓDULO 01 (Dashboard) del roadmap de Veridis Signage.
 * `phase` referencia la fase del roadmap en la que el módulo se vuelve
 * funcional; los items de fases futuras se muestran deshabilitados.
 */
export const navItems: NavItem[] = [
  { href: "/", label: "Home", phase: 1 },
  { href: "/screens", label: "Pantallas", phase: 1 },
  { href: "/groups", label: "Grupos", phase: 1 },
  { href: "/clients", label: "Clientes", phase: 1 },
  { href: "/media", label: "Biblioteca Multimedia", phase: 1 },
  { href: "/playlists", label: "Playlists", phase: 1 },
  { href: "/scheduler", label: "Scheduler", phase: 1 },
  { href: "/ads/quote", label: "Cotizador", phase: 1 },
  { href: "/ads/campaigns", label: "Campañas", phase: 1 },
  { href: "/ads/inventory", label: "Ocupación", phase: 1 },
  { href: "/layouts", label: "Layouts", phase: 2 },
  { href: "/analytics", label: "Analytics", phase: 2 },
  { href: "/settings", label: "Configuración", phase: 1 },
];
