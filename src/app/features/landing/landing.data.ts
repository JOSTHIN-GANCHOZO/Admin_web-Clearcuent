export interface BeneficioLanding {
  readonly etiqueta: string;
  readonly titulo: string;
  readonly detalle: string;
  readonly destacado: boolean;
}

export interface PublicoObjetivoItem {
  readonly rubro: string;
  readonly descripcion: string;
  readonly usoClave: string;
}

export interface PlataformaDetalle {
  readonly nombre: string;
  readonly etiqueta: string;
  readonly resumen: string;
  readonly destacado: boolean;
  readonly cta: string;
  readonly funciones: readonly string[];
}

export interface PlanComercial {
  readonly id: 'gratis' | 'pro';
  readonly nombre: string;
  readonly badge: string;
  readonly publico: string;
  readonly precioMensual: string;
  readonly precioAnual: string;
  readonly destacado: boolean;
  readonly cta: string;
  readonly caracteristicas: readonly string[];
}

export interface PilarSeguridad {
  readonly titulo: string;
  readonly detalle: string;
}

export interface ComparativaFila {
  readonly funcion: string;
  readonly gratis: string;
  readonly pro: string;
}

export interface ComparativaCategoria {
  readonly categoria: string;
  readonly filas: readonly ComparativaFila[];
}

export const HERO_TEXTO = {
  eyebrow: 'App Móvil Offline + Portal Web',
  parte1: ['Tus', 'ventas', 'y'],
  parte2: ['cobros', 'bajo', 'control'],
  parte3: ['incluso', 'sin', 'internet'],
  subtitulo:
    'Organiza tus clientes, registra ventas al contado o en cuotas y controla cuánto te deben desde tu celular o computadora.',
  confianza: [
    'Acceso gratuito por ahora',
    'Funciona sin conexión',
    'Control de cuotas y abonos',
  ],
} as const;

export const PUBLICO_OBJETIVO: readonly PublicoObjetivoItem[] = [
  {
    rubro: 'Tiendas de barrio',
    descripcion: 'Lleva las cuentas fiadas del día sin perder apuntes en cuadernos.',
    usoClave: 'Ventas rápidas y abonos diarios',
  },
  {
    rubro: 'Ferreterías y repuestos',
    descripcion: 'Controla ventas por cuotas con pago inicial y fechas claras de cobro.',
    usoClave: 'Calendario de 1 a 12 cuotas',
  },
  {
    rubro: 'Vendedores por catálogo',
    descripcion: 'Registra pedidos y cobros en ruta aunque te quedes sin señal móvil.',
    usoClave: 'Operación móvil sin conexión',
  },
] as const;

export const PROBLEMAS_SOLUCIONES: readonly string[] = [
  'Evita libretas rotas o tachones: cada venta, cuota y abono queda registrado en orden.',
  'Conoce el saldo real al instante: el sistema calcula cuánto pagaron y qué cuotas vencen.',
  'Trabaja sin depender del internet: registra ventas y abonos offline y sincroniza al reconectar.',
] as const;

export const BENEFICIOS_REALES: readonly BeneficioLanding[] = [
  {
    etiqueta: 'Offline-first',
    titulo: 'Funciona sin internet',
    detalle:
      'En el celular puedes registrar clientes, ventas, abonos y egresos o anular movimientos sin conexión y sincronizar luego.',
    destacado: true,
  },
  {
    etiqueta: 'Cuotas sin intereses',
    titulo: 'Créditos de 1 a 12 cuotas',
    detalle:
      'Divide el saldo después del pago inicial en cuotas semanales, quincenales o mensuales con fechas claras.',
    destacado: false,
  },
  {
    etiqueta: 'Cobro manual',
    titulo: 'Recordatorios por WhatsApp',
    detalle:
      'Prepara mensajes de cobro y estados de cuenta con tus números de cuenta configurados para enviarlos manualmente.',
    destacado: false,
  },
  {
    etiqueta: 'Móvil + Web',
    titulo: 'Celular en ruta y Portal Web',
    detalle:
      'Vende desde tu teléfono y consulta el resumen, catálogo, clientes, ventas y egresos desde la computadora.',
    destacado: false,
  },
  {
    etiqueta: 'Control de crédito',
    titulo: 'Semáforo y límite por cliente',
    detalle:
      'Identifica pagos puntuales o atrasos, define límites opcionales de crédito y pausa recordatorios por cliente.',
    destacado: false,
  },
  {
    etiqueta: 'Comprobantes PDF',
    titulo: 'Recibos y control de egresos',
    detalle:
      'Genera comprobantes digitales de abonos en PDF para compartir y registra gastos del negocio.',
    destacado: false,
  },
] as const;

export const PLATAFORMAS_REALES: readonly PlataformaDetalle[] = [
  {
    nombre: 'App Móvil (Android)',
    etiqueta: 'Offline-first',
    resumen: 'Pensada para vender y cobrar en el mostrador o en la calle, incluso sin señal.',
    destacado: true,
    cta: 'Crear cuenta gratis',
    funciones: [
      'Registra clientes, ventas al contado o a crédito (1 a 12 cuotas) y abonos sin internet.',
      'Recalcula saldos y estados de cuota (pendiente, parcial, pagada, vencida).',
      'Genera comprobantes en PDF (provisionales offline y definitivos al sincronizar).',
      'Abre WhatsApp manualmente con recordatorios listos y tus cuentas de cobro.',
      'Recibe avisos locales de cuotas próximas y registra egresos del día.',
    ],
  },
  {
    nombre: 'Portal Web',
    etiqueta: 'En la nube',
    resumen: 'Ideal para revisar tu negocio desde la computadora con mayor comodidad.',
    destacado: false,
    cta: 'Crear cuenta gratis',
    funciones: [
      'Consulta el resumen de tu negocio, ventas recientes y cuotas por vencer.',
      'Administra tu catálogo de productos con código, costo, precio y stock opcional.',
      'Registra y consulta clientes, ventas y egresos sincronizados con tu celular.',
      'Configura hasta 5 cuentas de cobro, zona horaria y plantillas de recordatorio.',
      'Envía sugerencias de mejora directamente desde tu cuenta.',
    ],
  },
] as const;

export const PASOS_REALES = [
  {
    numero: 1 as const,
    titulo: 'Crea tu cuenta',
    detalle:
      'Regístrate con Google o con tu correo electrónico y agrega el nombre de tu negocio.',
    ejemplo: 'Verificación rápida por código de 6 dígitos.',
  },
  {
    numero: 2 as const,
    titulo: 'Registra clientes y ventas',
    detalle:
      'Agrega tus clientes, elige productos del catálogo y define si la venta es al contado o en cuotas.',
    ejemplo: 'Ejemplo ilustrativo: $120,00 en 4 cuotas quincenales de $30,00.',
  },
  {
    numero: 3 as const,
    titulo: 'Cobra y sincroniza todo',
    detalle:
      'Registra abonos con o sin internet, comparte comprobantes PDF y revisa tu resumen en el portal web.',
    ejemplo: 'Un dispositivo móvil activo a la vez y acceso web sincronizado.',
  },
] as const;

export const PLANES_PREVIA: readonly PlanComercial[] = [
  {
    id: 'gratis',
    nombre: 'ClearCuent Gratis',
    badge: 'Plan base',
    publico: 'Ideal para empezar a organizar tu negocio.',
    precioMensual: '$0',
    precioAnual: '$0',
    destacado: false,
    cta: 'Empezar gratis',
    caracteristicas: [
      'Hasta 30 clientes y hasta 30 productos.',
      'Ventas al contado, a crédito (hasta 12 cuotas) y abonos ilimitados.',
      'Registro de gastos, inversiones y comprobantes PDF.',
      'Recordatorios manuales por WhatsApp y 1 cuenta de cobro.',
      'Funcionamiento sin internet y sincronización automática.',
      'Acceso desde la aplicación móvil.',
    ],
  },
  {
    id: 'pro',
    nombre: 'ClearCuent Pro',
    badge: 'Recomendado · Vista previa',
    publico: 'Para negocios que necesitan mayor capacidad y control.',
    precioMensual: '$3,99',
    precioAnual: '$39,90',
    destacado: true,
    cta: 'Probar gratis por ahora',
    caracteristicas: [
      'Clientes y productos ilimitados (todo lo incluido en Gratis).',
      'Control de inventario, actualización de stock y stock mínimo.',
      'Indicador de puntualidad y límites de crédito por cliente.',
      'Recordatorios personalizables y pausa por cliente.',
      'Hasta 5 cuentas de cobro y fotografías de pagos.',
      'Resumen diario en la app y acceso completo al Portal Web.',
    ],
  },
] as const;

export const COMPARATIVA_PLANES: readonly ComparativaCategoria[] = [
  {
    categoria: 'Cuenta y seguridad (igual en ambos planes)',
    filas: [
      { funcion: 'Registro con correo, Google y verificación', gratis: 'Incluido', pro: 'Incluido' },
      { funcion: 'Recuperación de contraseña y bloqueo por intentos', gratis: 'Incluido', pro: 'Incluido' },
      { funcion: 'Perfil, modo claro/oscuro y eliminación de cuenta', gratis: 'Incluido', pro: 'Incluido' },
      { funcion: 'Dispositivos móviles activos simultáneos', gratis: '1 dispositivo', pro: '1 dispositivo' },
    ],
  },
  {
    categoria: 'Almacenamiento y sincronización',
    filas: [
      { funcion: 'Funcionamiento sin internet y almacenamiento local cifrado', gratis: 'Incluido', pro: 'Incluido' },
      { funcion: 'Sincronización y acceso al historial completo', gratis: 'Incluido', pro: 'Incluido' },
      { funcion: 'Plazo máximo sin sincronizar para nuevos registros', gratis: '7 días', pro: '7 días' },
    ],
  },
  {
    categoria: 'Clientes, catálogo e inventario',
    filas: [
      { funcion: 'Clientes activos y productos registrados', gratis: 'Hasta 30 c/u', pro: 'Ilimitados' },
      { funcion: 'Código, precio de venta y costo de productos', gratis: 'Incluido', pro: 'Incluido' },
      { funcion: 'Control de stock, stock mínimo y fotos desde web', gratis: '—', pro: 'Incluido' },
      { funcion: 'Indicador de puntualidad, límite de crédito y pausa', gratis: '—', pro: 'Incluido' },
    ],
  },
  {
    categoria: 'Ventas, abonos y cobranzas',
    filas: [
      { funcion: 'Ventas contado/crédito (hasta 12 cuotas) y abonos', gratis: 'Ilimitados', pro: 'Ilimitados' },
      { funcion: 'Comprobantes PDF y gastos/inversiones', gratis: 'Incluido', pro: 'Incluido' },
      { funcion: 'Adjuntar fotografías de pagos', gratis: '—', pro: 'Incluido' },
      { funcion: 'Cuentas de cobro configurables', gratis: '1 cuenta', pro: 'Hasta 5 cuentas' },
      { funcion: 'Plantillas personalizadas y resumen diario en la app', gratis: '—', pro: 'Incluido' },
    ],
  },
  {
    categoria: 'Acceso web y soporte',
    filas: [
      { funcion: 'Aplicación móvil Android', gratis: 'Incluido', pro: 'Incluido' },
      { funcion: 'Portal Web completo desde computadora', gratis: '—', pro: 'Incluido' },
      { funcion: 'Solicitudes de mejora desde la app', gratis: 'Incluido', pro: 'Incluido' },
    ],
  },
] as const;

export const PILARES_SEGURIDAD: readonly PilarSeguridad[] = [
  {
    titulo: 'Acceso protegido',
    detalle:
      'Contraseñas robustas (mínimo 10 caracteres), bloqueo temporal tras 5 intentos fallidos y opción de acceso con Google.',
  },
  {
    titulo: 'Datos aislados por cuenta',
    detalle:
      'Cada comercio accede únicamente a su propia información de clientes, ventas, abonos y egresos.',
  },
  {
    titulo: 'Un solo dispositivo móvil activo',
    detalle:
      'Protege tu sesión móvil permitiendo un dispositivo activo a la vez y recuperación segura por correo en 15 minutos.',
  },
  {
    titulo: 'Control total de tu cuenta',
    detalle:
      'Puedes solicitar la eliminación completa de tu cuenta y sus registros directamente desde tu perfil.',
  },
] as const;

export const FAQS_REALES = [
  {
    pregunta: '¿Qué es ClearCuent y para quién está diseñada?',
    respuesta:
      'Es una aplicación móvil offline-first con Portal Web complementario pensada para comerciantes independientes, tiendas de barrio, vendedores por catálogo y pequeños negocios que venden al contado o a crédito.',
  },
  {
    pregunta: '¿Cuánto cuesta usar ClearCuent?',
    respuesta:
      'Actualmente el acceso es gratuito mientras se aprueban los planes comerciales definitivos. En la sección de Precios puedes ver la propuesta preliminar entre ClearCuent Gratis ($0) y ClearCuent Pro ($3,99/mes o $39,90/año).',
  },
  {
    pregunta: '¿Puedo usarla sin internet y qué operaciones requieren conexión?',
    respuesta:
      'Sí. En la app móvil puedes registrar clientes, ventas, abonos y egresos o anular registros sin internet. Editar clientes, productos, egresos y configurar cuentas de cobro o recordatorios sí requiere conexión.',
  },
  {
    pregunta: '¿Qué pasa si paso varios días sin sincronizar o cambio de celular?',
    respuesta:
      'La app muestra un aviso al día 5 sin sincronizar y bloquea nuevos registros al día 7 hasta que te conectes. Si cambias de celular, puedes iniciar sesión en el nuevo equipo (se permite un dispositivo móvil activo a la vez) y recuperar tus datos sincronizados.',
  },
  {
    pregunta: '¿Cómo recupero mi contraseña o elimino mi cuenta?',
    respuesta:
      'Desde la pantalla de acceso puedes solicitar un código de recuperación válido por 15 minutos. Si deseas cerrar tu cuenta definitivamente, puedes eliminarla junto con todos tus registros desde la configuración de tu cuenta.',
  },
  {
    pregunta: '¿ClearCuent hace facturación electrónica o cobros en línea?',
    respuesta:
      'No. ClearCuent genera comprobantes informativos sin validez tributaria y organiza tus cobros en efectivo o transferencia registrados manualmente; no procesa pagos en línea ni emite facturas electrónicas.',
  },
] as const;
