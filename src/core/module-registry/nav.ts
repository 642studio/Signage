export type NavItem = {
  href: string;
  label: string;
  phase: 1 | 2 | 3 | 4;
};

export type NavSection = {
  title: string;
  items: NavItem[];
};

/**
 * Navegación del MÓDULO 01 (Dashboard), agrupada por área para que el sidebar no sea
 * una lista plana de 13 links. `phase` referencia la fase del roadmap en la que el
 * módulo se vuelve funcional; los items de fases futuras se muestran deshabilitados.
 */
export const navSections: NavSection[] = [
  {
    title: "General",
    items: [
      { href: "/", label: "Home", phase: 1 },
      { href: "/clients", label: "Clientes", phase: 1 },
    ],
  },
  {
    title: "Pantallas",
    items: [
      { href: "/screens", label: "Pantallas", phase: 1 },
      { href: "/groups", label: "Grupos", phase: 1 },
    ],
  },
  {
    title: "Contenido",
    items: [
      { href: "/media", label: "Multimedia", phase: 1 },
      { href: "/playlists", label: "Playlists", phase: 1 },
      { href: "/scheduler", label: "Scheduler", phase: 1 },
    ],
  },
  {
    title: "Publicidad",
    items: [
      { href: "/ads/quote", label: "Cotizador", phase: 1 },
      { href: "/ads/campaigns", label: "Campañas", phase: 1 },
      { href: "/ads/inventory", label: "Ocupación", phase: 1 },
    ],
  },
  {
    title: "Próximamente",
    items: [
      { href: "/layouts", label: "Layouts", phase: 2 },
      { href: "/analytics", label: "Analytics", phase: 2 },
    ],
  },
];

/** Se pinta pegado abajo del sidebar, separado del resto de la navegación. */
export const settingsNavItem: NavItem = { href: "/settings", label: "Configuración", phase: 1 };
